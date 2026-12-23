import mongoose from "mongoose";

const moderationLogSchema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  targetUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  targetMessage: { type: mongoose.Schema.Types.ObjectId, ref: "CommunityMessage", default: null },
  action: { type: String, enum: ["message_removed", "member_suspended", "member_reactivated", "channel_created", "channel_updated", "channel_deactivated", "update_created", "update_updated", "update_published", "update_unpublished", "update_archived", "update_deleted", "event_created", "event_updated", "event_deleted", "project_created", "project_updated", "project_deleted", "insight_created", "insight_updated", "insight_deleted", "contact_read", "contact_deleted", "analytics_cleared"], required: true },
  reason: { type: String, default: "", trim: true, maxlength: 500 },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true });
moderationLogSchema.index({ createdAt: -1 });
export default mongoose.model("ModerationLog", moderationLogSchema);
