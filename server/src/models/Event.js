import mongoose from "mongoose";

const eventSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, required: true, trim: true, maxlength: 10000 },
  coverImage: { type: String, default: "", trim: true, maxlength: 500 },
  startDate: { type: Date, required: true, index: true },
  endDate: { type: Date, default: null },
  startTime: { type: String, default: "", match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  timeZone: { type: String, default: "UTC", trim: true, maxlength: 80 },
  endTime: { type: String, default: "", match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  location: { type: String, default: "Online", trim: true, maxlength: 160 },
  registrationLink: { type: String, default: "", trim: true, maxlength: 500 },
  status: { type: String, enum: ["upcoming", "live", "completed", "cancelled"], default: "upcoming", index: true },
  published: { type: Boolean, default: false, index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true });
export default mongoose.model("Event", eventSchema);
