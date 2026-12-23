import User from "../models/User.js";
import mongoose from "mongoose";
import ModerationLog from "../models/ModerationLog.js";
import { isAdminAuth } from "../middleware/requireAdmin.js";
import { firebaseAdmin } from "../config/firebaseAdmin.js";

export async function syncCurrentUser(req, res) {
  const user = await User.findOneAndUpdate(
    { firebaseUid: req.auth.uid },
    {
      $set: {
        email: req.auth.email,
        emailVerified: req.auth.emailVerified,
        signInProvider: req.auth.signInProvider,
        ...(req.auth.name ? { displayName: req.auth.name } : {}),
        ...(req.auth.picture ? { photoURL: req.auth.picture } : {}),
        ...(req.auth.authTime ? { lastSignInAt: req.auth.authTime } : {})
      }
    },
    { new: true, upsert: true, runValidators: true }
  ).select("-__v");

  res.json({ user, isAdmin: isAdminAuth(req.auth) });
}

export async function listUsers(req, res) {
  const page = Number.parseInt(req.query.page, 10) || 1;
  const limit = Number.parseInt(req.query.limit, 10) || 20;
  const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";

  if (!Number.isInteger(page) || page < 1 || ![10, 20, 50].includes(limit)) {
    return res.status(400).json({ message: "Invalid user directory pagination" });
  }

  const filter = search
    ? { $or: [
      { email: { $regex: escapeRegex(search), $options: "i" } },
      { displayName: { $regex: escapeRegex(search), $options: "i" } }
    ] }
    : {};
  if (["active", "suspended"].includes(req.query.status)) filter.memberStatus = req.query.status;
  const sortBy = ["lastSignInAt", "createdAt", "displayName"].includes(req.query.sortBy) ? req.query.sortBy : "lastSignInAt";
  const sort = { [sortBy]: req.query.direction === "asc" ? 1 : -1, _id: 1 };
  const [total, users] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .select("email displayName photoURL emailVerified signInProvider lastSignInAt createdAt memberStatus")
      .lean()
  ]);

  res.json({ users, page, limit, total, pages: Math.ceil(total / limit) });
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}


export async function updateMemberStatus(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid member identifier." });
  const status = req.body?.status;
  if (!["active", "suspended"].includes(status)) return res.status(400).json({ message: "Status must be active or suspended." });
  const target = await User.findById(req.params.id);
  if (!target) return res.status(404).json({ message: "Member not found." });
  if (target.firebaseUid === req.auth.uid) return res.status(400).json({ message: "You cannot change your own administrator account status." });
  try {
    const firebaseUser = await firebaseAdmin.auth().getUser(target.firebaseUid);
    const targetIsAdmin = isAdminAuth({ email: firebaseUser.email || target.email, emailVerified: Boolean(firebaseUser.emailVerified), admin: firebaseUser.customClaims?.admin === true });
    if (targetIsAdmin) return res.status(403).json({ message: "Administrator accounts cannot be suspended through member management." });
  } catch (error) {
    console.error("Unable to verify target account role:", error.message);
    return res.status(503).json({ message: "Unable to verify this member's administrator status. Try again later." });
  }
  target.memberStatus = status;
  target.suspendedAt = status === "suspended" ? new Date() : null;
  await target.save();
  await ModerationLog.create({
    actor: req.member._id, targetUser: target._id,
    action: status === "suspended" ? "member_suspended" : "member_reactivated",
    reason: String(req.body.reason || "").trim().slice(0, 500)
  });
  if (status === "suspended") {
    const io = req.app.get("io");
    const sockets = await io?.fetchSockets();
    for (const socket of sockets || []) if (socket.user?.id === String(target._id)) socket.disconnect(true);
  }
  res.json({ user: { _id: target._id, memberStatus: target.memberStatus } });
}


export async function listAdminActivity(req, res) {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 30));
  const [items, total] = await Promise.all([
    ModerationLog.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
      .populate("actor", "displayName email").populate("targetUser", "displayName email").lean(),
    ModerationLog.countDocuments()
  ]);
  res.json({ items, page, limit, total, pages: Math.ceil(total / limit) });
}
