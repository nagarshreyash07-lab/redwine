import mongoose from "mongoose";
import { slugify } from "../utils/helpers.js";

const updateSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 160 },
  slug: { type: String, unique: true, index: true, trim: true },
  description: { type: String, required: true, trim: true, maxlength: 12000 },
  coverImage: { type: String, default: "", trim: true, maxlength: 500 },
  category: { type: String, required: true, trim: true, maxlength: 60 },
  type: { type: String, enum: ["announcement", "event", "buildathon", "project", "technology", "development", "notice"], default: "announcement", index: true },
  links: [{ label: { type: String, trim: true, maxlength: 80 }, url: { type: String, trim: true, maxlength: 500 } }],
  published: { type: Boolean, default: false, index: true },
  archived: { type: Boolean, default: false, index: true },
  archivedAt: { type: Date, default: null },
  publishedAt: { type: Date, default: null },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true });
updateSchema.pre("validate", function () { if (!this.slug && this.title) this.slug = slugify(this.title); });
updateSchema.index({ published: 1, archived: 1, publishedAt: -1 });
export default mongoose.model("Update", updateSchema);
