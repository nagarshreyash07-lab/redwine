import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { apiRequest, apiUpload, resolveApiAsset } from "../../services/api";
import styles from "../../pages/Admin.module.css";

const toForm = (item, fields) =>
  Object.fromEntries(fields.map((f) => {
    let v = item?.[f.name];
    if (f.name === "link" && item?.links?.length) v = item.links[0].url;
    if (f.type === "tags") v = (v || []).join(", ");
    else if (f.type === "date") v = v ? new Date(v).toISOString().slice(0, 10) : "";
    else if (f.type === "checkbox") v = v ?? f.default ?? false;
    else v = v ?? f.default ?? "";
    return [f.name, v];
  }));

const toPayload = (values, fields) =>
  Object.fromEntries(fields.map((f) => {
    const v = values[f.name];
    if (f.type === "tags") return [f.name, v.split(",").map((t) => t.trim()).filter(Boolean)];
    if (f.type === "number") return [f.name, Number(v) || 0];
    return [f.name, v];
  }));

export default function ResourceManager({ title, endpoint, fields }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null); // null | { item } (item undefined = new)
  const [values, setValues] = useState({});
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("updatedAt");
  const [direction, setDirection] = useState("desc");
  const [visibility, setVisibility] = useState("all");
  const [page, setPage] = useState(1);
  const [pageInfo, setPageInfo] = useState({ total: 0, pages: 1 });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await apiRequest(`${endpoint}?page=${page}&limit=20&search=${encodeURIComponent(search)}&sortBy=${sortBy}&direction=${direction}&visibility=${visibility}`);
      setItems(result.items || []);
      setPageInfo({ total: result.total || 0, pages: Math.max(1, result.pages || 1) });
      setError("");
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [endpoint, page, search, sortBy, direction, visibility]);
  useEffect(() => { load(); }, [load]);

  const open = (item) => { setValues(toForm(item, fields)); setEditing({ item }); setError(""); };

  async function uploadCover(file, fieldName) {
    if (!file) return;
    try {
      setSaving(true);
      const result = await apiUpload("/admin/uploads", file);
      setValues((old) => ({ ...old, [fieldName]: result.file.url }));
      setError("");
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const existing = editing.item;
      await apiRequest(existing ? `${endpoint}/${existing._id}` : endpoint, {
        method: existing ? "PATCH" : "POST", body: JSON.stringify(toPayload(values, fields))
      });
      setEditing(null); await load();
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  async function remove(item) {
    if (!window.confirm(`Delete "${item.title}"? This can't be undone.`)) return;
    try { await apiRequest(`${endpoint}/${item._id}`, { method: "DELETE" }); await load(); }
    catch (err) { setError(err.message); }
  }

  const singular = title.replace(/s$/, "");

  return (
    <>
      <div className={styles.bar}>
        <h2 className={styles.h2}>{title}</h2>
        <button className={styles.primary} onClick={() => open(undefined)}><Plus size={16} /> New {singular.toLowerCase()}</button>
      </div>
      <div style={{display:"flex",gap:10,flexWrap:"wrap",alignItems:"center",margin:"0 0 18px"}}>
        <label style={{display:"flex",alignItems:"center",gap:8,flex:"1 1 220px",border:"1px solid var(--line)",borderRadius:10,padding:"9px 12px"}}><Search size={15}/><input aria-label={`Search ${title}`} value={search} placeholder={`Search ${title.toLowerCase()}…`} onChange={(e)=>{setSearch(e.target.value);setPage(1);}} style={{width:"100%",border:0,outline:0,background:"transparent",color:"inherit"}}/></label>
        <select aria-label="Filter publication status" value={visibility} onChange={(e)=>{setVisibility(e.target.value);setPage(1);}} style={{padding:"9px 12px",borderRadius:9,background:"transparent",color:"inherit",border:"1px solid var(--line)"}}><option value="all">All statuses</option><option value="published">Published</option><option value="draft">Drafts</option>{endpoint==="/admin/updates"&&<option value="archived">Archived</option>}</select>
        <select aria-label="Sort records" value={sortBy} onChange={(e)=>{setSortBy(e.target.value);setPage(1);}} style={{padding:"9px 12px",borderRadius:9,background:"transparent",color:"inherit",border:"1px solid var(--line)"}}><option value="updatedAt">Recently updated</option><option value="title">Title</option><option value="createdAt">Created date</option><option value="publishedAt">Publication date</option><option value="startDate">Event date</option></select>
        <select aria-label="Sort direction" value={direction} onChange={(e)=>{setDirection(e.target.value);setPage(1);}} style={{padding:"9px 12px",borderRadius:9,background:"transparent",color:"inherit",border:"1px solid var(--line)"}}><option value="desc">Descending</option><option value="asc">Ascending</option></select>
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {loading ? <p className={styles.hint}>Loading…</p> : items.length === 0 ? (
        <p className={styles.empty}>No {title.toLowerCase()} yet. Create your first one — until then the website shows sample content.</p>
      ) : (
        <ul className={styles.list}>
          {items.map((item) => (
            <li key={item._id}>
              <div>
                <strong>{item.title}</strong>
                <span>{item.category}{item.published === false && " · Draft"}</span>
              </div>
              <div className={styles.rowActions}>
                <button onClick={() => open(item)} aria-label={`Edit ${item.title}`}><Pencil size={16} /></button>
                <button onClick={() => remove(item)} aria-label={`Delete ${item.title}`}><Trash2 size={16} /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className={styles.bar} style={{marginTop:18}}><span className={styles.hint}>{pageInfo.total} records · Page {page} of {pageInfo.pages}</span><div className={styles.rowActions}><button disabled={page<=1||loading} onClick={()=>setPage((v)=>v-1)} aria-label="Previous page"><ChevronLeft size={16}/></button><button disabled={page>=pageInfo.pages||loading} onClick={()=>setPage((v)=>v+1)} aria-label="Next page"><ChevronRight size={16}/></button></div></div>

      {editing && (
        <div className={styles.overlay} onMouseDown={(e) => e.target === e.currentTarget && setEditing(null)}>
          <form className={styles.drawer} onSubmit={save}>
            <div className={styles.drawerHead}>
              <h3>{editing.item ? `Edit ${singular.toLowerCase()}` : `New ${singular.toLowerCase()}`}</h3>
              <button type="button" onClick={() => setEditing(null)} aria-label="Close"><X size={18} /></button>
            </div>
            <div className={styles.drawerBody}>
              {fields.map((f) => (
                <label key={f.name} className={f.type === "checkbox" ? styles.check : styles.field}>
                  <span>{f.label}</span>
                  {f.type === "image" ? (
                    <div style={{display:"grid",gap:9}}>
                      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => uploadCover(e.target.files?.[0], f.name)} />
                      <input type="text" value={values[f.name]} placeholder="/uploads/cover.webp or https://..." onChange={(e) => setValues({ ...values, [f.name]: e.target.value })} />
                      {values[f.name] && <img src={resolveApiAsset(values[f.name])} alt="Cover preview" style={{width:"100%",maxHeight:150,objectFit:"cover",borderRadius:9}} />}
                    </div>
                  ) : f.type === "textarea" ? (
                    <textarea rows={4} value={values[f.name]} required={f.required} maxLength={f.max} onChange={(e) => setValues({ ...values, [f.name]: e.target.value })} />
                  ) : f.type === "checkbox" ? (
                    <input type="checkbox" checked={!!values[f.name]} onChange={(e) => setValues({ ...values, [f.name]: e.target.checked })} />
                  ) : (
                    <input type={f.type === "tags" ? "text" : f.type || "text"} value={values[f.name]} required={f.required} placeholder={f.placeholder}
                      onChange={(e) => setValues({ ...values, [f.name]: e.target.value })} />
                  )}
                </label>
              ))}
              {error && <p className={styles.error}>{error}</p>}
            </div>
            <div className={styles.drawerFoot}>
              <button type="button" className={styles.ghost} onClick={() => setEditing(null)}>Cancel</button>
              <button className={styles.primary} disabled={saving}>{saving ? "Saving…" : "Save"}</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
