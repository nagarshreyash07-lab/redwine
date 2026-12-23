import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, RefreshCw, ShieldCheck } from "lucide-react";
import { apiRequest } from "../../services/api";
import styles from "../../pages/Admin.module.css";

const labels = {
  message_removed: "Message removed", member_suspended: "Member suspended", member_reactivated: "Member reactivated",
  channel_created: "Channel created", channel_updated: "Channel updated", channel_deactivated: "Channel deactivated",
  update_created: "Update created", update_updated: "Update edited", update_published: "Update published",
  update_unpublished: "Update unpublished", update_archived: "Update archived", update_deleted: "Update deleted",
  event_created: "Event created", event_updated: "Event edited", event_deleted: "Event deleted",
  project_created: "Project created", project_updated: "Project edited", project_deleted: "Project deleted",
  insight_created: "Insight created", insight_updated: "Insight edited", insight_deleted: "Insight deleted",
  contact_read: "Contact marked read", contact_deleted: "Contact deleted", analytics_cleared: "Analytics cleared"
};
export default function ActivityLog() {
  const [page, setPage] = useState(1), [data, setData] = useState(null), [loading, setLoading] = useState(true), [error, setError] = useState("");
  async function load() {
    setLoading(true); setError("");
    try { setData(await apiRequest(`/admin/activity?page=${page}&limit=30`)); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [page]);
  const pages = Math.max(1, data?.pages || 1);
  return <section>
    <div className={styles.bar}><h2 className={styles.h2}>Administrative activity</h2><button className={styles.ghost} onClick={load}><RefreshCw size={15}/> Refresh</button></div>
    <p className={styles.hint}>Recorded moderation, member-access and content-management actions.</p>
    {error && <p className={styles.error} role="alert">{error}</p>}
    {loading ? <p className={styles.hint}>Loading activity…</p> : !data?.items?.length ? <p className={styles.empty}>No administrative activity has been recorded yet.</p> : <ul className={styles.list}>
      {data.items.map((item) => <li key={item._id}><div><strong>{labels[item.action] || item.action}</strong><span>{item.metadata?.title || item.metadata?.name || item.reason || "Administrative action"}</span><small>{item.actor?.displayName || item.actor?.email || "Administrator"} · {new Date(item.createdAt).toLocaleString()}</small></div></li>)}
    </ul>}
    <div className={styles.bar}><span className={styles.hint}>Page {page} of {pages} · {data?.total || 0} records</span><div className={styles.rowActions}><button disabled={page <= 1 || loading} onClick={() => setPage((v) => v - 1)} aria-label="Previous page"><ChevronLeft size={17}/></button><button disabled={page >= pages || loading} onClick={() => setPage((v) => v + 1)} aria-label="Next page"><ChevronRight size={17}/></button></div></div>
    <p className={styles.hint}><ShieldCheck size={14}/> Activity records are available to administrators only.</p>
  </section>;
}
