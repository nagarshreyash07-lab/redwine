import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { uploadRoot } from "../config/storage.js";

export function detectImageType(buffer) {
  const jpeg = buffer.length >= 4 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff && buffer[buffer.length - 2] === 0xff && buffer[buffer.length - 1] === 0xd9;
  if (jpeg) return "image/jpeg";
  const pngSignature = buffer.length >= 24 && buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  if (pngSignature && buffer.toString("ascii", 12, 16) === "IHDR" && buffer.readUInt32BE(16) > 0 && buffer.readUInt32BE(20) > 0) return "image/png";
  const webpSignature = buffer.length >= 30 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  if (webpSignature && buffer.readUInt32LE(4) + 8 <= buffer.length) return "image/webp";
  return null;
}

export async function uploadImage(req, res) {
  if (!req.file?.buffer) return res.status(400).json({ message: "Choose an image to upload." });
  const actualType = detectImageType(req.file.buffer);
  if (!actualType || actualType !== req.file.mimetype) {
    return res.status(400).json({ message: "The file signature does not match a supported image type." });
  }
  const extension = ({ "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" })[actualType];
  const filename = `${randomUUID()}${extension}`;
  const destination = path.join(uploadRoot, filename);
  await fs.writeFile(destination, req.file.buffer, { flag: "wx", mode: 0o640 });
  res.status(201).json({ file: { url: `/uploads/${filename}`, originalName: String(req.file.originalname || "image").slice(0, 160), size: req.file.size, mimeType: actualType } });
}
