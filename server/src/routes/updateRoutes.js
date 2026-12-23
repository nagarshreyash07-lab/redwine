import { Router } from "express";
import { verifyFirebaseToken } from "../middleware/verifyFirebaseToken.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { requireActiveMember } from "../middleware/requireActiveMember.js";
import { listUpdates, getUpdate, adminListUpdates, createUpdate, editUpdate, removeUpdate, listPublicEvents, adminListEvents, createEvent, editEvent, removeEvent } from "../controllers/updateController.js";

const router = Router();
router.get("/updates", listUpdates);
router.get("/updates/:slug", getUpdate);
router.get("/events", listPublicEvents);
const admin = Router();
admin.use(verifyFirebaseToken, requireAdmin, requireActiveMember);
admin.route("/updates").get(adminListUpdates).post(createUpdate);
admin.route("/updates/:id").patch(editUpdate).delete(removeUpdate);
admin.route("/events").get(adminListEvents).post(createEvent);
admin.route("/events/:id").patch(editEvent).delete(removeEvent);
router.use("/admin", admin);
export default router;
