import { useCallback, useEffect, useState } from "react";
import { Plus, RefreshCw, Trash2, Hash, Search, ChevronLeft, ChevronRight } from "lucide-react";
import { apiRequest } from "../../services/api";
import styles from "../../pages/Admin.module.css";

export default function CommunityManager() {
  const [channels,setChannels]=useState([]);
  const [messages,setMessages]=useState([]);
  const [stats,setStats]=useState(null);
  const [name,setName]=useState("");
  const [description,setDescription]=useState("");
  const [category,setCategory]=useState("General");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [search,setSearch]=useState("");
  const [page,setPage]=useState(1);
  const [pages,setPages]=useState(1);
  const load=useCallback(async()=>{
    try{
      const [c,m,s]=await Promise.all([apiRequest("/community/admin/channels"),apiRequest(`/community/admin/messages?page=${page}&limit=20&search=${encodeURIComponent(search)}`),apiRequest("/community/admin/stats")]);
      setChannels(c.channels||[]);setMessages(m.messages||[]);setPages(Math.max(1,m.pages||1));setStats(s.stats);setError("");
    }catch(e){setError(e.message);}
  },[page,search]);
  useEffect(()=>{load();},[load]);
  async function addChannel(e){
    e.preventDefault();setBusy(true);
    try{await apiRequest("/community/admin/channels",{method:"POST",body:JSON.stringify({name,description,category})});setName("");setDescription("");await load();}
    catch(e){setError(e.message);}finally{setBusy(false);}
  }
  async function toggleChannel(channel){
    const next=!channel.isActive;
    if(!window.confirm(`${next?"Reactivate":"Deactivate"} #${channel.name}?`))return;
    try{await apiRequest(`/community/admin/channels/${channel._id}`,{method:"PATCH",body:JSON.stringify({isActive:next})});await load();}
    catch(e){setError(e.message);}
  }
  async function remove(message){
    const reason=window.prompt("Moderation reason (optional):")||"";
    if(!window.confirm("Remove this community message?"))return;
    try{await apiRequest(`/community/admin/messages/${message._id}`,{method:"DELETE",body:JSON.stringify({reason})});await load();}
    catch(e){setError(e.message);}
  }
  return <section>
    <div className={styles.bar}><h2 className={styles.h2}>Community management</h2><button className={styles.ghost} onClick={load}><RefreshCw size={15}/> Refresh</button></div>
    {error&&<p className={styles.error}>{error}</p>}
    {stats&&<div className={styles.stats}>
      <div className={styles.stat}><strong>{stats.members}</strong><span>Registered members</span></div>
      <div className={styles.stat}><strong>{stats.activeMembers}</strong><span>Active members</span></div>
      <div className={styles.stat}><strong>{stats.channels}</strong><span>Active channels</span></div>
      <div className={styles.stat}><strong>{stats.publishedMessages}</strong><span>Visible messages</span></div>
    </div>}
    <form onSubmit={addChannel} style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:12,padding:20,border:"1px solid var(--line)",borderRadius:14,marginBottom:28}}>
      <h3 style={{gridColumn:"1/-1",margin:0}}>Create channel</h3>
      <label className={styles.field}><span>Channel name (lowercase, hyphens)</span><input value={name} onChange={e=>setName(e.target.value)} required maxLength={40} placeholder="project-showcase"/></label>
      <label className={styles.field}><span>Category</span><input value={category} onChange={e=>setCategory(e.target.value)} maxLength={60}/></label>
      <label className={styles.field} style={{gridColumn:"1/-1"}}><span>Description</span><input value={description} onChange={e=>setDescription(e.target.value)} maxLength={300}/></label>
      <div><button className={styles.primary} disabled={busy}><Plus size={15}/> Create channel</button></div>
    </form>
    <h3>Channels</h3>
    <ul className={styles.list}>{channels.map(c=><li key={c._id}><div><strong><Hash size={13}/> {c.name} {!c.isActive&&"· Inactive"}</strong><span>{c.category} · {c.description}</span></div><div className={styles.rowActions}><button onClick={()=>toggleChannel(c)} title={c.isActive?"Deactivate channel":"Reactivate channel"}>{c.isActive?<Trash2 size={15}/>:"Reactivate"}</button></div></li>)}</ul>
    <h3 style={{marginTop:32}}>Community messages</h3>
    <label style={{display:"flex",alignItems:"center",gap:8,border:"1px solid var(--line)",borderRadius:10,padding:"9px 12px",maxWidth:420,margin:"12px 0"}}><Search size={15}/><input aria-label="Search messages" value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}} placeholder="Search message text…" style={{background:"transparent",border:0,outline:0,color:"inherit",width:"100%"}}/></label>
    {!messages.length?<p className={styles.empty}>No messages to moderate.</p>:<ul className={styles.messages}>{messages.map(m=><li key={m._id}><div className={styles.msgHead}><div><strong>{m.author?.displayName||"Member"}</strong><span> · #{m.channel?.name||"channel"}</span><time>{new Date(m.createdAt).toLocaleString()}</time></div>{!m.deletedAt&&<button className={styles.ghost} onClick={()=>remove(m)}><Trash2 size={14}/> Remove</button>}</div><p>{m.deletedAt?"Message removed.":m.content}</p></li>)}</ul>}
    <div className={styles.bar}><span className={styles.hint}>Page {page} of {pages}</span><div className={styles.rowActions}><button disabled={page<=1} onClick={()=>setPage(v=>v-1)} aria-label="Previous message page"><ChevronLeft size={16}/></button><button disabled={page>=pages} onClick={()=>setPage(v=>v+1)} aria-label="Next message page"><ChevronRight size={16}/></button></div></div>
  </section>;
}
