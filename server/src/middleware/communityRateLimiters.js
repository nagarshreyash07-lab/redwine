import rateLimit from "express-rate-limit";
const base = { standardHeaders: "draft-7", legacyHeaders: false };
export const communityReadLimiter = rateLimit({
  ...base, windowMs: 60_000, limit: 120,
  message: { message: "Too many community requests. Please try again shortly." }
});
export const communityWriteLimiter = rateLimit({
  ...base, windowMs: 60_000, limit: 20,
  message: { message: "You're sending requests too quickly. Please slow down." }
});
