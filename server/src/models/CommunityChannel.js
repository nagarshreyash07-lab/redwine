import mongoose from "mongoose";

const communityChannelSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, lowercase: true, maxlength:  40 },
  description: { type: String, default: "", trim: true, maxlength: 300 },
  category: { type: String, default: "General", trim: true, maxlength: 60 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  isActive: { type: Boolean, default: true, index: true },
  order: { type: Number, default: 0 }
}, { timestamps: true });
communityChannelSchema.index({ name: 1 }, { unique: true });
export default mongoose.model("CommunityChannel", communityChannelSchema);
