import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { apiRequest, resolveApiAsset } from "../services/api";
import styles from "./Updates.module.css";
export default function UpdateDetail(){
 const {slug}=useParams(); const [item,setItem]=useState(null); const [related,setRelated]=useState([]); const [error,setError]=useState("");
 useEffect(()=>{let active=true;setItem(null);setRelated([]);setError("");apiRequest(`/updates/${encodeURIComponent(slug)}`,{anonymous:true}).then(r=>{if(active){setItem(r.update);setRelated(r.related||[]);}}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[slug]);
 useEffect(()=>{
  if(!item)return;
  document.title=`${item.title} | RÉDWÍNE`;
  const description=String(item.description||"").slice(0,155);
  const setMeta=(selector,attribute,value)=>{let node=document.head.querySelector(selector);if(!node){node=document.createElement("meta");node.setAttribute(attribute,selector.includes("property=")?selector.match(/property="([^"]+)/)[1]:selector.match(/name="([^"]+)/)[1]);document.head.appendChild(node);}node.content=value;};
  setMeta('meta[name="description"]',"name",description);
  setMeta('meta[property="og:title"]',"property",item.title);
  setMeta('meta[property="og:description"]',"property",description);
  setMeta('meta[property="og:type"]',"property","article");
  let canonical=document.head.querySelector('link[rel="canonical"]');if(!canonical){canonical=document.createElement("link");canonical.rel="canonical";document.head.appendChild(canonical);}canonical.href=window.location.href;
  return()=>{document.title="RÉDWÍNE";};
 },[item]);
 if(error)return <main className={styles.detail}><p>{error}</p><Link to="/updates">← Back to updates</Link></main>;
 if(!item)return <main className={styles.detail}>Loading update…</main>;
 return <main className={styles.detail}><Link to="/updates" className={styles.back}><ArrowLeft size={16}/> All updates</Link>{item.coverImage&&<img src={resolveApiAsset(item.coverImage)} alt="" className={styles.detailCover}/>}<span className={styles.kicker}>{item.category} · {new Date(item.publishedAt||item.createdAt).toLocaleDateString(undefined,{dateStyle:"long"})}</span><h1>{item.title}</h1><p className={styles.description}>{item.description}</p>{item.links?.map((link,i)=><a key={i} href={link.url} target="_blank" rel="noreferrer" className={styles.external}>{link.label||"Open link"} <ArrowUpRight size={16}/></a>)}{related.length>0&&<section style={{marginTop:44}}><h2>Related updates</h2><ul>{related.map((entry)=><li key={entry._id}><Link to={`/updates/${entry.slug}`}>{entry.title}</Link></li>)}</ul></section>}</main>;
}
