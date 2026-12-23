import { Router } from "express";
import { verifyFirebaseToken } from "../middleware/verifyFirebaseToken.js";
import { requireActiveMember } from "../middleware/requireActiveMember.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { communityReadLimiter, communityWriteLimiter } from "../middleware/communityRateLimiters.js";
import {
  listChannels, createChannel, updateChannel, listMessages, createMessage,
  editMessage, deleteOwnMessage, toggleReaction, moderateDeleteMessage, adminListMessages, adminCommunityStats, adminListChannels
} from "../controllers/communityController.js";

const router = Router();
router.use(verifyFirebaseToken, requireActiveMember);
router.get("/channels", communityReadLimiter, listChannels);
router.get("/channels/:channelId/messages", communityReadLimiter, listMessages);
router.post("/channels/:channelId/messages", communityWriteLimiter, createMessage);
router.patch("/messages/:id", communityWriteLimiter, editMessage);
router.delete("/messages/:id", communityWriteLimiter, deleteOwnMessage);
router.put("/messages/:id/reactions", communityWriteLimiter, toggleReaction);

const admin = Router();
admin.use(requireAdmin);
admin.get("/messages", communityReadLimiter, adminListMessages);
admin.get("/channels", communityReadLimiter, adminListChannels);
admin.get("/stats", communityReadLimiter, adminCommunityStats);
admin.post("/channels", communityWriteLimiter, createChannel);
admin.patch("/channels/:id", communityWriteLimiter, updateChannel);
admin.delete("/messages/:id", communityWriteLimiter, moderateDeleteMessage);
router.use("/admin", admin);

export default router;
