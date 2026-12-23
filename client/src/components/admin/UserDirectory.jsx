import { useEffect, useState } from "react";
import { Search, UserRound, ChevronLeft, ChevronRight, ShieldCheck, MailCheck, MailX } from "lucide-react";
import { apiRequest } from "../../services/api";
import styles from "./UserDirectory.module.css";

const PAGE_SIZE = 20;

function formatDate(value) {
  if (!value) return "No sign-in recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "No sign-in recorded" : date.toLocaleString();
}

function providerLabel(provider) {
  if (provider === "google.com") return "Google";
  if (provider === "password") return "Email and password";
  return provider || "Not recorded";
}

export default function UserDirectory() {
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("lastSignInAt");
  const [direction, setDirection] = useState("desc");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updating, setUpdating] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPage(1);
      setSearch(query.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    apiRequest(`/admin/users?page=${page}&limit=${PAGE_SIZE}&search=${encodeURIComponent(search)}&status=${statusFilter}&sortBy=${sortBy}&direction=${direction}`)
      .then((result) => { if (active) setData(result); })
      .catch((requestError) => { if (active) setError(requestError.message || "Unable to load user accounts."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, search, statusFilter, sortBy, direction]);

  const total = data?.total ?? 0;
  const pages = Math.max(1, data?.pages || 1);
  const first = total ? (page - 1) * PAGE_SIZE + 1 : 0;
  const last = Math.min(page * PAGE_SIZE, total);

  return (
    <section className={styles.directory} aria-labelledby="users-heading">
      <header className={styles.heading}>
        <div>
          <p className={styles.eyebrow}>ACCOUNT DIRECTORY</p>
          <h1 id="users-heading">People</h1>
          <p className={styles.subtitle}>Accounts that have signed in to your website, ordered by most recent sign-in.</p>
        </div>
        <div className={styles.total}><strong>{total.toLocaleString()}</strong><span>accounts</span></div>
      </header>

      <div style={{display:"flex",gap:10,flexWrap:"wrap",alignItems:"center"}}>
        <label className={styles.search} style={{flex:1}}>
          <Search size={17} aria-hidden="true" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or email" aria-label="Search users by name or email" />
        </label>
        <select aria-label="Filter member status" value={statusFilter} onChange={(event)=>{setStatusFilter(event.target.value);setPage(1);}} style={{padding:"10px 12px",borderRadius:10,border:"1px solid var(--line)",background:"transparent",color:"inherit"}}><option value="all">All members</option><option value="active">Active</option><option value="suspended">Suspended</option></select>
        <select aria-label="Sort members" value={sortBy} onChange={(event)=>{setSortBy(event.target.value);setPage(1);}} style={{padding:"10px 12px",borderRadius:10,border:"1px solid var(--line)",background:"transparent",color:"inherit"}}><option value="lastSignInAt">Last sign-in</option><option value="createdAt">Registration date</option><option value="displayName">Name</option></select>
        <select aria-label="Member sort direction" value={direction} onChange={(event)=>{setDirection(event.target.value);setPage(1);}} style={{padding:"10px 12px",borderRadius:10,border:"1px solid var(--line)",background:"transparent",color:"inherit"}}><option value="desc">Descending</option><option value="asc">Ascending</option></select>
      </div>

      {error && <p className={styles.error} role="alert">{error}</p>}

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr><th>Account</th><th>Last sign-in</th><th>Method</th><th>Email status</th><th>Community access</th></tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="5" className={styles.empty}>Loading accounts…</td></tr>
            ) : data?.users.length ? data.users.map((account, index) => (
              <tr key={`${account.email || "account"}-${index}`}>
                <td>
                  <div className={styles.account}>
                    {account.photoURL ? (
                      <img src={account.photoURL} alt="" className={styles.avatar} referrerPolicy="no-referrer" />
                    ) : (
                      <span className={styles.avatarFallback} aria-hidden="true"><UserRound size={17} /></span>
                    )}
                    <span><strong>{account.displayName || "Unnamed account"}</strong><small>{account.email || "No email address"}</small></span>
                  </div>
                </td>
                <td><span className={styles.date}>{formatDate(account.lastSignInAt)}</span></td>
                <td><span className={styles.provider}>{providerLabel(account.signInProvider)}</span></td>
                <td>
                  <span className={`${styles.verification} ${account.emailVerified ? styles.verified : ""}`}>
                    {account.emailVerified ? <MailCheck size={15} /> : <MailX size={15} />}
                    {account.emailVerified ? "Verified" : "Unverified"}
                  </span>
                </td>
                <td><button type="button" disabled={updating === account._id} onClick={async () => {
                  const next = account.memberStatus === "suspended" ? "active" : "suspended";
                  if (next === "suspended" && !window.confirm(`Suspend ${account.displayName || account.email}? They will lose community access.`)) return;
                  setUpdating(account._id);
                  try {
                    await apiRequest(`/admin/users/${account._id}/status`, { method: "PATCH", body: JSON.stringify({ status: next, reason: "Administrator action" }) });
                    setData((old) => ({ ...old, users: old.users.map((u) => u._id === account._id ? { ...u, memberStatus: next } : u) }));
                  } catch (e) { setError(e.message); }
                  finally { setUpdating(""); }
                }} style={{border:"1px solid var(--line)",borderRadius:99,padding:"6px 10px",background:"transparent",color:account.memberStatus==="suspended"?"#9bd5ad":"#e6a1ad",fontSize:".72rem"}}>
                  {updating === account._id ? "Saving…" : account.memberStatus === "suspended" ? "Reactivate" : "Suspend"}
                </button></td>
              </tr>
            )) : (
              <tr><td colSpan="5" className={styles.empty}>{search ? "No accounts match your search." : "No signed-in accounts recorded yet."}</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <footer className={styles.footer}>
        <span>Showing {first}–{last} of {total} accounts</span>
        <div className={styles.pagination}>
          <button type="button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page <= 1 || loading} aria-label="Previous page"><ChevronLeft size={17} /></button>
          <span>Page {page} of {pages}</span>
          <button type="button" onClick={() => setPage((value) => Math.min(pages, value + 1))} disabled={page >= pages || loading} aria-label="Next page"><ChevronRight size={17} /></button>
        </div>
      </footer>
      <p className={styles.privacy}><ShieldCheck size={14} /> User details are visible only to authorized admins. This list shows accounts that have opened the site while signed in; it does not represent live online status.</p>
    </section>
  );
}
