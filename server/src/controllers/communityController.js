import mongoose from "mongoose";
import CommunityChannel from "../models/CommunityChannel.js";
import CommunityMessage from "../models/CommunityMessage.js";
import ModerationLog from "../models/ModerationLog.js";
import User from "../models/User.js";

const REACTIONS = ["like", "love", "laugh", "celebrate", "insightful"];
const isId = (value) => mongoose.isValidObjectId(value);
const messagePopulate = [
  { path: "author", select: "displayName photoURL" },
  { path: "replyTo", select: "content author createdAt deletedAt", populate: { path: "author", select: "displayName photoURL" } }
];

function serializeMessage(doc) {
  const item = doc.toObject ? doc.toObject() : doc;
  if (item.deletedAt) item.content = "This message was removed.";
  return item;
}

export async function listChannels(_req, res) {
  const channels = await CommunityChannel.find({ isActive: true })
    .sort({ order: 1, name: 1 }).select("name description category order createdAt").lean();
  res.json({ channels });
}


export async function adminListChannels(_req, res) {
  const channels = await CommunityChannel.find().sort({ isActive: -1, order: 1, name: 1 }).lean();
  res.json({ channels });
}

export async function createChannel(req, res) {
  const name = String(req.body?.name || "").trim().toLowerCase();
  const description = String(req.body?.description || "").trim();
  const category = String(req.body?.category || "General").trim();
  if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(name)) {
    return res.status(400).json({ message: "Channel names must be 2–40 characters and use lowercase letters, numbers or hyphens." });
  }
  if (description.length > 300 || category.length > 60) return res.status(400).json({ message: "Channel description or category is too long." });
  const channel = await CommunityChannel.create({
    name, description, category, createdBy: req.member._id,
    order: Number.isFinite(Number(req.body.order)) ? Math.max(0, Math.min(10000, Number(req.body.order))) : 0
  });
  await ModerationLog.create({
    actor: req.member._id, action: "channel_created",
    reason: "Community channel created", metadata: { channelId: String(channel._id), name: channel.name }
  });
  res.status(201).json({ channel });
}

export async function updateChannel(req, res) {
  if (!isId(req.params.id)) return res.status(400).json({ message: "Invalid channel identifier." });
  const channel = await CommunityChannel.findById(req.params.id);
  if (!channel) return res.status(404).json({ message: "Channel not found." });
  const allowed = ["description", "category", "order", "isActive"];
  for (const key of allowed) {
    if (req.body?.[key] === undefined) continue;
    if (key === "description") {
      const value = String(req.body[key]).trim();
      if (value.length > 300) return res.status(400).json({ message: "Description is too long." });
      channel.description = value;
    } else if (key === "category") {
      const value = String(req.body[key]).trim();
      if (!value || value.length > 60) return res.status(400).json({ message: "Invalid category." });
      channel.category = value;
    } else if (key === "order") {
      const value = Number(req.body[key]);
      if (!Number.isInteger(value) || value < 0 || value > 10000) return res.status(400).json({ message: "Invalid channel order." });
      channel.order = value;
    } else if (key === "isActive") {
      if (typeof req.body[key] !== "boolean") return res.status(400).json({ message: "isActive must be boolean." });
      channel.isActive = req.body[key];
    }
  }
  await channel.save();
  await ModerationLog.create({
    actor: req.member._id, action: req.body.isActive === false ? "channel_deactivated" : "channel_updated",
    reason: "Channel settings updated", metadata: { channelId: String(channel._id), name: channel.name }
  });
  res.json({ channel });
}

export async function listMessages(req, res) {
  const { channelId } = req.params;
  if (!isId(channelId)) return res.status(400).json({ message: "Invalid channel identifier." });
  const channel = await CommunityChannel.findOne({ _id: channelId, isActive: true }).select("_id");
  if (!channel) return res.status(404).json({ message: "Channel not found." });
  const rawLimit = Number.parseInt(req.query.limit, 10);
  const limit = Number.isInteger(rawLimit) ? Math.min(Math.max(rawLimit, 1), 50) : 30;
  const filter = { channel: channel._id };
  if (req.query.before) {
    if (!isId(req.query.before)) return res.status(400).json({ message: "Invalid pagination cursor." });
    const cursor = await CommunityMessage.findOne({ _id: req.query.before, channel: channel._id }).select("createdAt");
    if (!cursor) return res.status(400).json({ message: "Invalid pagination cursor." });
    filter.$or = [
      { createdAt: { $lt: cursor.createdAt } },
      { createdAt: cursor.createdAt, _id: { $lt: cursor._id } }
    ];
  }
  const docs = await CommunityMessage.find(filter).sort({ createdAt: -1, _id: -1 }).limit(limit)
    .populate(messagePopulate).lean();
  const messages = docs.reverse().map(serializeMessage);
  res.json({ messages, hasMore: docs.length === limit, nextBefore: docs.length ? String(docs[docs.length - 1]._id) : null });
}

export async function createMessage(req, res) {
  const { channelId } = req.params;
  const content = typeof req.body?.content === "string" ? req.body.content.trim() : "";
  if (!isId(channelId)) return res.status(400).json({ message: "Invalid channel identifier." });
  if (!content || content.length > 4000) return res.status(400).json({ message: "Messages must contain 1–4000 characters." });
  const channel = await CommunityChannel.findOne({ _id: channelId, isActive: true }).select("_id");
  if (!channel) return res.status(404).json({ message: "Channel not found." });
  let replyTo = null;
  if (req.body.replyTo) {
    if (!isId(req.body.replyTo)) return res.status(400).json({ message: "Invalid reply reference." });
    const parent = await CommunityMessage.findOne({ _id: req.body.replyTo, channel: channel._id, deletedAt: null }).select("_id");
    if (!parent) return res.status(400).json({ message: "The message you're replying to is unavailable." });
    replyTo = parent._id;
  }
  const requestId = req.get("Idempotency-Key") || req.body?.clientRequestId;
  if (requestId && (typeof requestId !== "string" || !/^[a-zA-Z0-9_-]{12,80}$/.test(requestId))) return res.status(400).json({ message: "Invalid idempotency key." });
  let message = requestId ? await CommunityMessage.findOne({ author: req.member._id, channel: channel._id, clientRequestId: requestId }) : null;
  if (!message) {
    try { message = await CommunityMessage.create({ channel: channel._id, author: req.member._id, content, replyTo, ...(requestId ? { clientRequestId: requestId } : {}) }); }
    catch (error) {
      if (error.code !== 11000 || !requestId) throw error;
      message = await CommunityMessage.findOne({ author: req.member._id, channel: channel._id, clientRequestId: requestId });
    }
  }
  await message.populate(messagePopulate);
  const result = serializeMessage(message);
  const io = req.app.get("io");
  io?.to(`channel:${channelId}`).emit("message:new", result);
  res.status(201).json({ message: result });
}

export async function editMessage(req, res) {
  if (!isId(req.params.id)) return res.status(400).json({ message: "Invalid message identifier." });
  const content = typeof req.body?.content === "string" ? req.body.content.trim() : "";
  if (!content || content.length > 4000) return res.status(400).json({ message: "Messages must contain 1–4000 characters." });
  const message = await CommunityMessage.findOne({ _id: req.params.id, deletedAt: null });
  if (!message) return res.status(404).json({ message: "Message not found." });
  if (String(message.author) !== String(req.member._id)) return res.status(403).json({ message: "You can only edit your own messages." });
  message.content = content;
  message.editedAt = new Date();
  await message.save();
  await message.populate(messagePopulate);
  const result = serializeMessage(message);
  req.app.get("io")?.to(`channel:${message.channel}`).emit("message:updated", result);
  res.json({ message: result });
}

export async function deleteOwnMessage(req, res) {
  if (!isId(req.params.id)) return res.status(400).json({ message: "Invalid message identifier." });
  const message = await CommunityMessage.findOne({ _id: req.params.id, deletedAt: null });
  if (!message) return res.status(404).json({ message: "Message not found." });
  if (String(message.author) !== String(req.member._id)) return res.status(403).json({ message: "You can only delete your own messages." });
  message.deletedAt = new Date();
  message.content = "";
  message.reactions = [];
  await message.save();
  const result = serializeMessage(message);
  req.app.get("io")?.to(`channel:${message.channel}`).emit("message:deleted", { _id: String(message._id), channel: String(message.channel), deletedAt: message.deletedAt, content: "This message was removed." });
  res.json({ message: result });
}

export async function toggleReaction(req, res) {
  if (!isId(req.params.id)) return res.status(400).json({ message: "Invalid message identifier." });
  const type = String(req.body?.type || "");
  if (!REACTIONS.includes(type)) return res.status(400).json({ message: "Unsupported reaction." });
  const message = await CommunityMessage.findOne({ _id: req.params.id, deletedAt: null });
  if (!message) return res.status(404).json({ message: "Message not found." });
  const existing = message.reactions.find((r) => String(r.user) === String(req.member._id));
  if (existing?.type === type) message.reactions = message.reactions.filter((r) => String(r.user) !== String(req.member._id));
  else if (existing) existing.type = type;
  else message.reactions.push({ user: req.member._id, type });
  await message.save();
  await message.populate(messagePopulate);
  const result = serializeMessage(message);
  req.app.get("io")?.to(`channel:${message.channel}`).emit("message:updated", result);
  res.json({ message: result });
}

export async function moderateDeleteMessage(req, res) {
  if (!isId(req.params.id)) return res.status(400).json({ message: "Invalid message identifier." });
  const reason = String(req.body?.reason || "").trim().slice(0, 500);
  const message = await CommunityMessage.findOne({ _id: req.params.id, deletedAt: null });
  if (!message) return res.status(404).json({ message: "Message not found." });
  message.deletedAt = new Date();
  message.content = "";
  message.reactions = [];
  await message.save();
  await ModerationLog.create({
    actor: req.member._id, targetUser: message.author, targetMessage: message._id,
    action: "message_removed", reason
  });
  req.app.get("io")?.to(`channel:${message.channel}`).emit("message:deleted", {
    _id: String(message._id), channel: String(message.channel), deletedAt: message.deletedAt,
    content: "This message was removed by a moderator."
  });
  res.json({ message: { _id: message._id, deletedAt: message.deletedAt } });
}


export async function adminListMessages(req, res) {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 30));
  const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";
  const filter = {};
  if (search) filter.content = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
  const [messages, total] = await Promise.all([
    CommunityMessage.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
      .populate("author", "displayName email photoURL").populate("channel", "name")
      .select("channel author content createdAt editedAt deletedAt").lean(),
    CommunityMessage.countDocuments(filter)
  ]);
  res.json({ messages, page, limit, total, pages: Math.ceil(total / limit) });
}

export async function adminCommunityStats(_req, res) {
  const [members, activeMembers, channels, messages, publishedMessages] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ memberStatus: "active" }),
    CommunityChannel.countDocuments({ isActive: true }),
    CommunityMessage.countDocuments(),
    CommunityMessage.countDocuments({ deletedAt: null })
  ]);
  res.json({ stats: { members, activeMembers, channels, messages, publishedMessages } });
}
