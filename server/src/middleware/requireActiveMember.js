import User from "../models/User.js";

export async function requireActiveMember(req, res, next) {
  try {
    const user = await User.findOne({ firebaseUid: req.auth?.uid }).select("_id memberStatus").lean();
    if (!user) return res.status(403).json({ message: "Complete your member profile before continuing." });
    if (user.memberStatus === "suspended") return res.status(403).json({ message: "Your community access is currently suspended. Contact RÉDWÍNE administration." });
    req.member = user;
    next();
  } catch (error) { next(error); }
}
