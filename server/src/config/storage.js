import fs from "node:fs";
import path from "node:path";

export const uploadRoot = path.resolve(process.env.UPLOAD_DIR || "./storage/uploads");
fs.mkdirSync(uploadRoot, { recursive: true });
const configuredMaxMb = Number(process.env.MAX_UPLOAD_MB || 5);
const MAX_FILE_BYTES = (Number.isFinite(configuredMaxMb) ? Math.min(Math.max(configuredMaxMb, 1), 10) : 5) * 1024 * 1024;

// Minimal single-file multipart reader for this one-image endpoint. It enforces a
// bounded request size and never writes the untrusted bytes to disk before sniffing.
export const imageUpload = {
  single(fieldName) {
    return (req, res, next) => {
      const contentType = req.headers["content-type"] || "";
      const match = contentType.match(/^multipart\/form-data\s*;\s*boundary=(?:"([^"]+)"|([^;\s]+))/i);
      if (!match) return res.status(400).json({ message: "A multipart image upload is required." });
      const boundary = match[1] || match[2];
      if (!boundary || boundary.length > 200 || /[\r\n]/.test(boundary)) return res.status(400).json({ message: "Invalid multipart boundary." });
      const chunks = [];
      let size = 0;
      let finished = false;
      req.on("data", (chunk) => {
        if (finished) return;
        size += chunk.length;
        if (size > MAX_FILE_BYTES + 64 * 1024) {
          finished = true;
          res.status(413).json({ message: "Uploaded file is too large." });
          req.resume();
          return;
        }
        chunks.push(chunk);
      });
      req.on("error", next);
      req.on("end", () => {
        if (finished) return;
        try {
          const body = Buffer.concat(chunks);
          const firstLine = Buffer.from(`--${boundary}\r\n`);
          const headerEnd = body.indexOf(Buffer.from("\r\n\r\n"));
          const terminator = Buffer.from(`\r\n--${boundary}--`);
          const end = body.lastIndexOf(terminator);
          if (!body.subarray(0, firstLine.length).equals(firstLine) || headerEnd < 0 || end < headerEnd + 4 || end + terminator.length > body.length) {
            return res.status(400).json({ message: "Malformed image upload." });
          }
          const headers = body.subarray(firstLine.length, headerEnd).toString("latin1");
          const disposition = headers.match(/content-disposition:\s*form-data;\s*name="([^"]+)";\s*filename="([^"]*)"/i);
          const type = headers.match(/content-type:\s*([^\r\n]+)/i);
          if (!disposition || disposition[1] !== fieldName || !type) return res.status(400).json({ message: "Expected one image file in the image field." });
          if (/\r\n--[^\r\n]+\r\n/.test(body.subarray(headerEnd + 4, end).toString("latin1"))) return res.status(400).json({ message: "Only one file is supported per upload." });
          const buffer = body.subarray(headerEnd + 4, end);
          if (!buffer.length || buffer.length > MAX_FILE_BYTES) return res.status(413).json({ message: "Uploaded file is empty or too large." });
          const mimetype = type[1].trim().toLowerCase();
          if (!["image/jpeg", "image/png", "image/webp"].includes(mimetype)) return res.status(400).json({ message: "Only JPEG, PNG and WebP images are supported." });
          req.file = { buffer, originalname: path.basename(disposition[2]).slice(0, 160), mimetype, size: buffer.length };
          next();
        } catch (error) { next(error); }
      });
    };
  }
};
