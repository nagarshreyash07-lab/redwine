import "dotenv/config";
import express from "express";
import { createServer } from "node:http";
import { attachCommunitySocket } from "./sockets/communitySocket.js";
import cors from "cors";
import helmet from "helmet";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import routes from "./routes/index.js";
import { apiLimiter } from "./middleware/rateLimiters.js";
import { notFound, errorHandler } from "./middleware/errorHandler.js";
import { uploadRoot } from "./config/storage.js";

const app = express();
const httpServer = createServer(app);
const port = Number(process.env.PORT || 5000);
const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173").split(",").map((value) => value.trim()).filter(Boolean);
if (process.env.NODE_ENV === "production" && allowedOrigins.some((origin) => !/^https:\/\//i.test(origin))) {
  throw new Error("Production CLIENT_ORIGIN entries must use HTTPS.");
}
if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);

app.disable("x-powered-by");
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" }, contentSecurityPolicy: false }));
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Origin is not allowed by CORS."));
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "Idempotency-Key"],
  maxAge: 600
}));
app.use(express.json({ limit: "100kb", strict: true }));
// This directory contains only public image assets uploaded by administrators. Never place private files here.
app.use("/uploads", express.static(uploadRoot, { dotfiles: "deny", index: false, fallthrough: false, maxAge: "1d", immutable: true, setHeaders(res) { res.setHeader("X-Content-Type-Options", "nosniff"); res.setHeader("Content-Disposition", "inline"); } }));
app.use("/api", apiLimiter, routes);
app.use("/api", notFound);
app.use(errorHandler);

let io;
let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.info(`Received ${signal}; shutting down RÉDWÍNE gracefully.`);
  const forceExit = setTimeout(() => process.exit(1), 15000).unref();
  try {
    if (io) await new Promise((resolve) => io.close(resolve));
    else if (httpServer.listening) await new Promise((resolve) => httpServer.close(resolve));
    await mongoose.disconnect();
    clearTimeout(forceExit);
    process.exit(0);
  } catch (error) {
    console.error("Shutdown encountered an error:", error.message);
    process.exit(1);
  }
}
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

connectDB().then(() => {
  io = attachCommunitySocket(httpServer, app);
  httpServer.listen(port, "127.0.0.1", () => console.info(`RÉDWÍNE API + Socket.IO listening on port ${port}`));
}).catch((error) => {
  console.error("Server startup failed:", error.message);
  process.exit(1);
});
