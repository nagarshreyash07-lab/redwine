import mongoose from "mongoose";

const reactionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  type: { type: String, enum: ["like", "love", "laugh", "celebrate", "insightful"], required: true }
}, { _id: false });

const communityMessageSchema = new mongoose.Schema({
  channel: { type: mongoose.Schema.Types.ObjectId, ref: "CommunityChannel", required: true, index: true },
  author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  content: { type: String, required: true, trim: true, maxlength: 4000 },
  replyTo: { type: mongoose.Schema.Types.ObjectId, ref: "CommunityMessage", default: null },
  clientRequestId: { type: String, default: null, maxlength: 80 },
  reactions: { type: [reactionSchema], default: [] },
  editedAt: { type: Date, default: null },
  deletedAt: { type: Date, default: null }
}, { timestamps: true });
communityMessageSchema.index({ channel: 1, createdAt: -1, _id: -1 });
communityMessageSchema.index({ author: 1, channel: 1, clientRequestId: 1 }, { unique: true, partialFilterExpression: { clientRequestId: { $type: "string" } } });
export default mongoose.model("CommunityMessage", communityMessageSchema);
