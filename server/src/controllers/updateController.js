import mongoose from "mongoose";
import Update from "../models/Update.js";
import Event from "../models/Event.js";
import ModerationLog from "../models/ModerationLog.js";
import { slugify } from "../utils/helpers.js";

const validUrl = (value) => { try { const u = new URL(value); return ["http:", "https:"].includes(u.protocol); } catch { return false; } };
const isId = (value) => mongoose.isValidObjectId(value);
const publicUpdateFilter = { published: true, $or: [{ archived: false }, { archived: { $exists: false } }] };

async function uniqueUpdateSlug(title, excludeId = null) {
  const base = slugify(title).slice(0, 130) || "update";
  let slug = base, suffix = 2;
  while (await Update.exists({ slug, ...(excludeId ? { _id: { $ne: excludeId } } : {}) })) slug = `${base.slice(0, 120)}-${suffix++}`;
  return slug;
}
async function logAction(req, action, target, metadata = {}) {
  await ModerationLog.create({ actor: req.member._id, action, metadata: { targetId: String(target._id), title: target.title, ...metadata } });
}

export async function listUpdates(req, res) {
  const filter = { ...publicUpdateFilter };
  if (typeof req.query.category === "string") filter.category = req.query.category.trim().slice(0, 60);
  if (typeof req.query.type === "string") filter.type = req.query.type.trim().slice(0, 30);
  const updates = await Update.find(filter).sort({ publishedAt: -1, createdAt: -1 }).limit(60).select("-createdBy -__v").lean();
  res.json({ updates });
}
export async function getUpdate(req, res) {
  const update = await Update.findOne({ slug: req.params.slug, ...publicUpdateFilter }).select("-createdBy -__v").lean();
  if (!update) return res.status(404).json({ message: "Update not found." });
  const related = await Update.find({ _id: { $ne: update._id }, ...publicUpdateFilter, category: update.category }).sort({ publishedAt: -1 }).limit(3).select("title slug category publishedAt coverImage").lean();
  res.json({ update, related });
}
export async function adminListUpdates(req, res) {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 30));
  const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";
  const filter = search ? { $or: [{ title: { $regex: escapeRegex(search), $options: "i" } }, { category: { $regex: escapeRegex(search), $options: "i" } }] } : {};
  if (["published", "draft"].includes(req.query.visibility)) filter.published = req.query.visibility === "published";
  if (req.query.visibility === "archived") filter.archived = true;
  const sortBy = ["title", "publishedAt", "createdAt", "updatedAt"].includes(req.query.sortBy) ? req.query.sortBy : "updatedAt";
  const sort = { [sortBy]: req.query.direction === "asc" ? 1 : -1 };
  const [items, total] = await Promise.all([Update.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).lean(), Update.countDocuments(filter)]);
  res.json({ items, page, limit, total, pages: Math.ceil(total / limit) });
}
export async function createUpdate(req, res) {
  const data = validateUpdate(req.body);
  if (data.error) return res.status(400).json({ message: data.error });
  const item = await Update.create({ ...data.value, slug: await uniqueUpdateSlug(data.value.title), createdBy: req.member._id, publishedAt: data.value.published ? (data.value.publishedAt || new Date()) : null });
  await logAction(req, "update_created", item);
  if (item.published) await logAction(req, "update_published", item);
  res.status(201).json({ item });
}
export async function editUpdate(req, res) {
  if (!isId(req.params.id)) return res.status(400).json({ message: "Invalid update identifier." });
  const item = await Update.findById(req.params.id);
  if (!item) return res.status(404).json({ message: "Update not found." });
  const data = validateUpdate(req.body);
  if (data.error) return res.status(400).json({ message: data.error });
  const wasPublished = item.published;
  const wasArchived = item.archived;
  const oldTitle = item.title;
  Object.assign(item, data.value);
  if (oldTitle !== item.title) item.slug = await uniqueUpdateSlug(item.title, item._id);
  if (item.published && !item.publishedAt) item.publishedAt = new Date();
  if (!item.published) item.publishedAt = null;
  if (!item.archived) item.archivedAt = null;
  await item.save();
  await logAction(req, "update_updated", item);
  if (!wasPublished && item.published) await logAction(req, "update_published", item);
  if (wasPublished && !item.published) await logAction(req, "update_unpublished", item);
  if (!wasArchived && item.archived) await logAction(req, "update_archived", item);
  res.json({ item });
}
export async function removeUpdate(req, res) {
  if (!isId(req.params.id)) return res.status(400).json({ message: "Invalid update identifier." });
  const item = await Update.findByIdAndDelete(req.params.id);
  if (!item) return res.status(404).json({ message: "Update not found." });
  await logAction(req, "update_deleted", item);
  res.json({ success: true });
}
function validateUpdate(body = {}) {
  const title = String(body.title || "").trim(), description = String(body.description || "").trim(), category = String(body.category || "").trim();
  const type = String(body.type || "announcement"), allowed = ["announcement", "event", "buildathon", "project", "technology", "development", "notice"];
  if (!title || title.length > 160 || !description || description.length > 12000 || !category || category.length > 60 || !allowed.includes(type)) return { error: "Check the title, description, category and update type." };
  const links = Array.isArray(body.links) ? body.links.slice(0, 10).map((x) => ({ label: String(x.label || "Open link").trim().slice(0, 80), url: String(x.url || "").trim() })) : (body.link ? [{ label: "Open link", url: String(body.link).trim() }] : []);
  if (links.some((x) => !validUrl(x.url))) return { error: "All relevant links must use valid HTTP or HTTPS URLs." };
  const coverImage = String(body.coverImage || "").trim();
  if (coverImage && !(coverImage.startsWith("/uploads/") || validUrl(coverImage))) return { error: "Cover image must be a local upload path or an HTTP(S) URL." };
  const published = body.published === true || body.published === "true";
  const archived = body.archived === true || body.archived === "true";
  const publishedAt = body.publishedAt ? new Date(body.publishedAt) : null;
  if (publishedAt && Number.isNaN(publishedAt.getTime())) return { error: "Invalid publication date." };
  return { value: { title, description, category, type, links, coverImage, published: published && !archived, archived, archivedAt: archived ? new Date() : null, publishedAt } };
}

export async function listPublicEvents(_req, res) {
  const now = new Date();
  const events = await Event.find({ published: true }).sort({ startDate: 1 }).limit(100).select("-createdBy -__v").lean();
  const items = events.map((event) => {
    let status = event.status;
    if (status !== "cancelled") {
      if (event.startDate > now) status = "upcoming";
      else if (event.endDate && event.endDate < now) status = "completed";
      else if (event.endDate || event.status === "live") status = "live";
      else status = "completed";
    }
    return { ...event, status };
  });
  res.json({ events: items });
}
export async function adminListEvents(req, res) {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 30));
  const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";
  const filter = search ? { $or: [{ title: { $regex: escapeRegex(search), $options: "i" } }, { location: { $regex: escapeRegex(search), $options: "i" } }] } : {};
  if (["published", "draft"].includes(req.query.visibility)) filter.published = req.query.visibility === "published";
  const sortBy = ["title", "startDate", "createdAt", "updatedAt"].includes(req.query.sortBy) ? req.query.sortBy : "startDate";
  const sort = { [sortBy]: req.query.direction === "asc" ? 1 : -1 };
  const [items, total] = await Promise.all([Event.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).lean(), Event.countDocuments(filter)]);
  res.json({ items, page, limit, total, pages: Math.ceil(total / limit) });
}
export async function createEvent(req, res) {
  const result = validateEvent(req.body);
  if (result.error) return res.status(400).json({ message: result.error });
  const item = await Event.create({ ...result.value, createdBy: req.member._id });
  await logAction(req, "event_created", item);
  res.status(201).json({ item });
}
export async function editEvent(req, res) {
  if (!isId(req.params.id)) return res.status(400).json({ message: "Invalid event identifier." });
  const item = await Event.findById(req.params.id);
  if (!item) return res.status(404).json({ message: "Event not found." });
  const result = validateEvent(req.body);
  if (result.error) return res.status(400).json({ message: result.error });
  Object.assign(item, result.value); await item.save();
  await logAction(req, "event_updated", item);
  res.json({ item });
}
export async function removeEvent(req, res) {
  if (!isId(req.params.id)) return res.status(400).json({ message: "Invalid event identifier." });
  const item = await Event.findByIdAndDelete(req.params.id);
  if (!item) return res.status(404).json({ message: "Event not found." });
  await logAction(req, "event_deleted", item);
  res.json({ success: true });
}
function validateEvent(body = {}) {
  const title = String(body.title || "").trim(), description = String(body.description || "").trim();
  const startDate = new Date(body.startDate), endDate = body.endDate ? new Date(body.endDate) : null;
  const status = String(body.status || "upcoming");
  if (!title || title.length > 160 || !description || description.length > 10000 || !body.startDate || Number.isNaN(startDate.getTime()) || (endDate && (Number.isNaN(endDate.getTime()) || endDate < startDate)) || !["upcoming", "live", "completed", "cancelled"].includes(status)) return { error: "Check the event title, description, dates and status." };
  const registrationLink = String(body.registrationLink || "").trim();
  if (registrationLink && !validUrl(registrationLink)) return { error: "Registration link must be HTTP or HTTPS." };
  const coverImage = String(body.coverImage || "").trim();
  if (coverImage && !(coverImage.startsWith("/uploads/") || validUrl(coverImage))) return { error: "Cover image must be a local upload path or an HTTP(S) URL." };
  const startTime = String(body.startTime || "").trim(), endTime = String(body.endTime || "").trim();
  if ((startTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) || (endTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime))) return { error: "Event times must use HH:MM (24-hour) format." };
  const timeZone = String(body.timeZone || "UTC").trim();
  try { new Intl.DateTimeFormat("en", { timeZone }).format(new Date()); } catch { return { error: "Enter a valid IANA time zone, such as UTC or Asia/Kolkata." }; }
  return { value: { title, description, startDate, endDate, startTime, endTime, timeZone, status, registrationLink, coverImage, location: String(body.location || "Online").trim().slice(0, 160), published: body.published === true || body.published === "true" } };
}
function escapeRegex(value) { return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
