import { Server } from "socket.io";
import mongoose from "mongoose";
import { firebaseAdmin } from "../config/firebaseAdmin.js";
import User from "../models/User.js";
import CommunityChannel from "../models/CommunityChannel.js";
import CommunityMessage from "../models/CommunityMessage.js";

const onlineByUser = new Map();
const onlineProfiles = new Map();
const recentSends = new Map();
const MAX_MESSAGE_LENGTH = 4000;
const SEND_WINDOW_MS = 10_000;
const SEND_LIMIT = 8;

function allowSend(userId) {
  const now = Date.now();
  const recent = (recentSends.get(userId) || []).filter((time) => now - time < SEND_WINDOW_MS);
  if (recent.length >= SEND_LIMIT) {
    recentSends.set(userId, recent);
    return false;
  }
  recent.push(now);
  recentSends.set(userId, recent);
  return true;
}

export function attachCommunitySocket(httpServer, app) {
  const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173")
    .split(",").map((origin) => origin.trim()).filter(Boolean);
  const io = new Server(httpServer, {
    cors: { origin: allowedOrigins, methods: ["GET", "POST"], credentials: true },
    maxHttpBufferSize: 1e6,
    pingInterval: 25000,
    pingTimeout: 20000
  });
  app?.set("io", io);

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (typeof token !== "string" || !token) return next(new Error("Authentication required"));
      const decoded = await firebaseAdmin.auth().verifyIdToken(token, true);
      const user = await User.findOne({ firebaseUid: decoded.uid })
        .select("_id displayName photoURL memberStatus");
      if (!user || user.memberStatus === "suspended") return next(new Error("Community access unavailable"));
      socket.user = {
        id: String(user._id), uid: decoded.uid,
        displayName: user.displayName, photoURL: user.photoURL
      };
      next();
    } catch {
      next(new Error("Invalid or expired authentication token"));
    }
  });

  io.on("connection", (socket) => {
    const userId = socket.user.id;
    const count = onlineByUser.get(userId) || 0;
    onlineByUser.set(userId, count + 1);
    if (count === 0) {
      const profile = { userId, displayName: socket.user.displayName || "RÉDWÍNE member", photoURL: socket.user.photoURL || "" };
      onlineProfiles.set(userId, profile);
      io.emit("presence:online", profile);
    }
    socket.emit("presence:snapshot", { userIds: [...onlineByUser.keys()], users: [...onlineProfiles.values()] });

    socket.on("channel:join", async (payload, acknowledge = () => {}) => {
      try {
        const active = await User.exists({ _id: socket.user.id, memberStatus: "active" });
        if (!active) { socket.disconnect(true); return acknowledge({ ok: false, message: "Community access is unavailable." }); }
        const channelId = String(payload?.channelId || "");
        if (!mongoose.isValidObjectId(channelId)) return acknowledge({ ok: false, message: "Invalid channel." });
        const channel = await CommunityChannel.findOne({ _id: channelId, isActive: true }).select("_id");
        if (!channel) return acknowledge({ ok: false, message: "Channel unavailable." });
        for (const room of socket.rooms) {
          if (room.startsWith("channel:")) socket.leave(room);
        }
        socket.join(`channel:${channelId}`);
        acknowledge({ ok: true, channelId });
      } catch {
        acknowledge({ ok: false, message: "Unable to join channel." });
      }
    });

    socket.on("channel:leave", (payload) => {
      if (payload?.channelId) socket.leave(`channel:${String(payload.channelId)}`);
    });

    socket.on("message:send", async (payload, acknowledge = () => {}) => {
      try {
        const active = await User.exists({ _id: socket.user.id, memberStatus: "active" });
        if (!active) { socket.disconnect(true); return acknowledge({ ok: false, message: "Community access is unavailable." }); }
        const channelId = String(payload?.channelId || "");
        const content = typeof payload?.content === "string" ? payload.content.trim() : "";
        const clientRequestId = typeof payload?.clientRequestId === "string" && /^[a-zA-Z0-9_-]{12,80}$/.test(payload.clientRequestId) ? payload.clientRequestId : null;
        if (!mongoose.isValidObjectId(channelId)) return acknowledge({ ok: false, message: "Invalid channel." });
        if (!content || content.length > MAX_MESSAGE_LENGTH) {
          return acknowledge({ ok: false, message: "Messages must contain 1–4000 characters." });
        }
        if (!socket.rooms.has(`channel:${channelId}`)) {
          return acknowledge({ ok: false, message: "Join this channel before sending messages." });
        }
        if (!allowSend(userId)) return acknowledge({ ok: false, message: "You're sending messages too quickly." });
        const channel = await CommunityChannel.findOne({ _id: channelId, isActive: true }).select("_id");
        if (!channel) return acknowledge({ ok: false, message: "Channel unavailable." });
        let replyTo = null;
        if (payload.replyTo) {
          if (!mongoose.isValidObjectId(payload.replyTo)) return acknowledge({ ok: false, message: "Invalid reply reference." });
          const parent = await CommunityMessage.findOne({
            _id: payload.replyTo, channel: channelId, deletedAt: null
          }).select("_id");
          if (!parent) return acknowledge({ ok: false, message: "The message you're replying to is unavailable." });
          replyTo = parent._id;
        }
        let message;
        let wasCreated = false;
        if (clientRequestId) {
          message = await CommunityMessage.findOne({ author: socket.user.id, channel: channelId, clientRequestId });
          if (!message) {
            try {
              message = await CommunityMessage.create({ channel: channelId, author: socket.user.id, content, replyTo, clientRequestId });
              wasCreated = true;
            } catch (error) {
              if (error.code !== 11000) throw error;
              message = await CommunityMessage.findOne({ author: socket.user.id, channel: channelId, clientRequestId });
            }
          }
        } else {
          message = await CommunityMessage.create({ channel: channelId, author: socket.user.id, content, replyTo });
          wasCreated = true;
        }
        if (!message) throw new Error("Message could not be recovered.");
        await message.populate([
          { path: "author", select: "displayName photoURL" },
          { path: "replyTo", select: "content author createdAt deletedAt", populate: { path: "author", select: "displayName photoURL" } }
        ]);
        const result = message.toObject();
        if (wasCreated && String(message.channel) === channelId) io.to(`channel:${channelId}`).emit("message:new", result);
        acknowledge({ ok: true, message: result });
      } catch (error) {
        console.error("Socket message send failed:", error.message);
        acknowledge({ ok: false, message: "Message could not be sent. Please try again." });
      }
    });

    socket.on("disconnect", async () => {
      const remaining = Math.max((onlineByUser.get(userId) || 1) - 1, 0);
      if (remaining === 0) {
        onlineByUser.delete(userId);
        onlineProfiles.delete(userId);
        recentSends.delete(userId);
        io.emit("presence:offline", { userId });
        await User.updateOne({ _id: userId }, { $set: { lastSeenAt: new Date() } });
      } else onlineByUser.set(userId, remaining);
    });
  });

  return io;
}
