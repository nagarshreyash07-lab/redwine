import mongoose from "mongoose";
import { pick } from "../utils/helpers.js";
import ModerationLog from "../models/ModerationLog.js";

/**
 * Admin CRUD for a model. `fields` is the whitelist of writable keys.
 */
export function createCrud(Model, { fields, sort, activityPrefix }) {
  const validId = (req, res) => {
    if (mongoose.isValidObjectId(req.params.id)) return true;
    res.status(400).json({ message: "Invalid identifier" });
    return false;
  };

  return {
    list: async (req, res) => {
      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
      const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";
      const searchable = ["title", "category"].filter((key) => Model.schema.path(key));
      const filter = search ? { $or: searchable.map((key) => ({ [key]: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } })) } : {};
      if (["published", "draft"].includes(req.query.visibility) && Model.schema.path("published")) filter.published = req.query.visibility === "published";
      if (req.query.visibility === "archived" && Model.schema.path("archived")) filter.archived = true;
      const sortBy = ["title", "category", "createdAt", "updatedAt", "publishedAt", "year", "order"].find((key) => key === req.query.sortBy && Model.schema.path(key));
      const sortSpec = sortBy ? { [sortBy]: req.query.direction === "asc" ? 1 : -1 } : sort;
      const [items, total] = await Promise.all([
        Model.find(filter).sort(sortSpec).skip((page - 1) * limit).limit(limit).lean(),
        Model.countDocuments(filter)
      ]);
      res.json({ items, page, limit, total, pages: Math.ceil(total / limit) });
    },

    create: async (req, res) => {
      const item = await Model.create(pick(req.body, fields));
      if (activityPrefix && req.member?._id) await ModerationLog.create({ actor: req.member._id, action: `${activityPrefix}_created`, metadata: { targetId: String(item._id), title: item.title } });
      res.status(201).json({ item });
    },

    update: async (req, res) => {
      if (!validId(req, res)) return;
      const item = await Model.findByIdAndUpdate(
        req.params.id,
        { $set: pick(req.body, fields) },
        { new: true, runValidators: true }
      );
      if (!item) return res.status(404).json({ message: "Not found" });
      if (activityPrefix && req.member?._id) await ModerationLog.create({ actor: req.member._id, action: `${activityPrefix}_updated`, metadata: { targetId: String(item._id), title: item.title } });
      res.json({ item });
    },

    remove: async (req, res) => {
      if (!validId(req, res)) return;
      const item = await Model.findByIdAndDelete(req.params.id);
      if (!item) return res.status(404).json({ message: "Not found" });
      if (activityPrefix && req.member?._id) await ModerationLog.create({ actor: req.member._id, action: `${activityPrefix}_deleted`, metadata: { targetId: String(item._id), title: item.title } });
      res.json({ ok: true });
    }
  };
}
