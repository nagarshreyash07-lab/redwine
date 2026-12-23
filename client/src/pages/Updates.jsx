import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, CalendarDays, Newspaper, WifiOff } from "lucide-react";
import { apiRequest, resolveApiAsset } from "../services/api";
import styles from "./Updates.module.css";

const labels = { announcement:"Announcement", event:"Event", buildathon:"Buildathon", project:"Project", technology:"Technology", development:"RÉDWÍNE" };
export default function Updates() {
  const [updates,setUpdates] = useState([]);
  const [events,setEvents] = useState([]);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");
  useEffect(() => {
    Promise.all([apiRequest("/updates",{anonymous:true}),apiRequest("/events",{anonymous:true})])
      .then(([u,e])=>{setUpdates(u.updates||[]);setEvents(e.events||[]);})
      .catch((e)=>setError(e.message))
      .finally(()=>setLoading(false));
  },[]);
  return <main className={styles.page}>
    <header className={styles.hero}><span>RÉDWÍNE / JOURNAL</span><h1>Updates<span>.</span></h1><p>Announcements, ideas, projects and milestones from across the RÉDWÍNE community.</p></header>
    {error && <div className={styles.notice}><WifiOff size={18}/><div><strong>Updates are temporarily unavailable.</strong><p>{error} Please try again when the RÉDWÍNE server is online.</p></div></div>}
    {events.length>0 && <section className={styles.section}><div className={styles.sectionHead}><div><span>WHAT'S NEXT</span><h2>Events</h2></div></div><div className={styles.events}>{events.map(event=><article key={event._id} className={styles.event}>{event.coverImage ? <img src={resolveApiAsset(event.coverImage)} alt="" className={styles.eventCover}/> : <CalendarDays/>}<div><small>{new Date(event.startDate).toLocaleDateString(undefined,{dateStyle:"long"})}{event.startTime ? ` · ${event.startTime}` : ""}{event.endTime ? `–${event.endTime}` : ""} · {event.timeZone || "UTC"} · {event.location} · {event.status}</small><h3>{event.title}</h3><p>{event.description}</p></div>{event.registrationLink && <a href={event.registrationLink} target="_blank" rel="noreferrer">Register <ArrowUpRight size={15}/></a>}</article>)}</div></section>}
    <section className={styles.section}><div className={styles.sectionHead}><div><span>FROM THE WORKSPACE</span><h2>Latest updates</h2></div><small>{updates.length} published</small></div>
      {loading ? <p className={styles.empty}>Loading RÉDWÍNE updates…</p> : updates.length===0 ? <p className={styles.empty}>No updates have been published yet. Check back soon.</p> :
      <div className={styles.grid}>{updates.map(item=><article className={styles.card} key={item._id}>
        {item.coverImage ? <img className={styles.cover} src={resolveApiAsset(item.coverImage)} alt="" loading="lazy"/> : <div className={styles.coverFallback}><Newspaper size={30}/><span>RÉDWÍNE</span></div>}
        <div className={styles.cardBody}><div className={styles.meta}><span>{labels[item.type]||item.category}</span><time>{new Date(item.publishedAt||item.createdAt).toLocaleDateString(undefined,{dateStyle:"medium"})}</time></div><h3>{item.title}</h3><p>{item.description}</p><Link to={`/updates/${item.slug}`}>Read update <ArrowUpRight size={15}/></Link></div>
      </article>)}</div>}
    </section>
  </main>;
}
