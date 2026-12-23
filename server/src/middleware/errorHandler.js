export function notFound(_req, res) {
  res.status(404).json({ message: "Route not found" });
}

export function errorHandler(err, _req, res, _next) {
  if (err.message === "Origin is not allowed by CORS.") return res.status(403).json({ message: "This origin is not allowed." });
  if (err.status === 404 && err.code === "ENOENT") return res.status(404).json({ message: "File not found." });
  if (err.type === "entity.parse.failed") return res.status(400).json({ message: "Malformed JSON body" });
  if (err.type === "entity.too.large" || err.code === "LIMIT_FILE_SIZE") return res.status(413).json({ message: "Uploaded file or request body is too large." });
  if (err.code === "LIMIT_UNEXPECTED_FILE" || err.code === "INVALID_IMAGE_TYPE" || err.message?.includes("Only JPEG")) return res.status(400).json({ message: err.message || "Unexpected upload field." });
  if (err.code === "ENOENT" && err.status === 404) return res.status(404).json({ message: "File not found." });
  if (err.name === "ValidationError") {
    return res.status(400).json({ message: Object.values(err.errors).map((e) => e.message).join(", ") });
  }
  if (err.name === "CastError") return res.status(400).json({ message: "Invalid identifier" });
  if (err.code === 11000) return res.status(409).json({ message: "A record with that value already exists" });
  console.error(err);
  res.status(500).json({ message: "Internal server error" });
}
