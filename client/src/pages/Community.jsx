import { useCallback, useEffect, useRef, useState } from "react";
import { Hash, Send, Reply, Pencil, Trash2, Wifi, WifiOff, MessageCircle, RefreshCw } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";
import useCommunitySocket from "../hooks/useCommunitySocket";
import styles from "./Community.module.css";

const reactions = ["like", "love", "laugh", "celebrate", "insightful"];
const reactionGlyph = { like: "👍", love: "❤️", laugh: "😂", celebrate: "🎉", insightful: "💡" };
const when = (date) => new Date(date).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });

export default function Community() {
  const { user, profile } = useAuth();
  const [channels, setChannels] = useState([]);
  const [channelId, setChannelId] = useState("");
  const [messages, setMessages] = useState([]);
  const [nextBefore, setNextBefore] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [draft, setDraft] = useState("");
  const [reply, setReply] = useState(null);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const listRef = useRef(null);
  const { socket, status, online, joined, joinError } = useCommunitySocket(channelId);
  const currentChannel = channels.find((c) => c._id === channelId);

  const loadChannels = useCallback(async () => {
    try {
      const result = await apiRequest("/community/channels");
      setChannels(result.channels || []);
      setChannelId((old) => old || result.channels?.[0]?._id || "");
      setError("");
    } catch (e) { setError(e.message); }
  }, []);

  const loadMessages = useCallback(async (id) => {
    if (!id) return;
    try {
      setMessages([]);
      setHasMore(false);
      setNextBefore(null);
      const result = await apiRequest(`/community/channels/${id}/messages?limit=50`);
      setMessages(result.messages || []);
      setNextBefore(result.nextBefore || null);
      setHasMore(Boolean(result.hasMore));
      setError("");
      requestAnimationFrame(() => { if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight; });
    } catch (e) { setError(e.message); }
  }, []);

  useEffect(() => { loadChannels(); }, [loadChannels]);
  useEffect(() => { loadMessages(channelId); }, [channelId, loadMessages]);

  useEffect(() => {
    if (!socket) return;
    const add = (message) => {
      if (String(message.channel?._id || message.channel) !== channelId) return;
      setMessages((old) => old.some((m) => m._id === message._id) ? old : [...old, message]);
    };
    const update = (message) => setMessages((old) => old.map((m) => m._id === message._id ? message : m));
    const remove = (event) => setMessages((old) => old.map((m) => m._id === event._id ? { ...m, content: event.content, deletedAt: event.deletedAt, reactions: [] } : m));
    socket.on("message:new", add);
    socket.on("message:updated", update);
    socket.on("message:deleted", remove);
    return () => {
      socket.off("message:new", add);
      socket.off("message:updated", update);
      socket.off("message:deleted", remove);
    };
  }, [socket, channelId]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages.length]);

  async function loadOlder() {
    if (!channelId || !nextBefore || loadingOlder) return;
    setLoadingOlder(true);
    const oldHeight = listRef.current?.scrollHeight || 0;
    try {
      const result = await apiRequest(`/community/channels/${channelId}/messages?limit=50&before=${nextBefore}`);
      setMessages((old) => [...(result.messages || []), ...old]);
      setNextBefore(result.nextBefore || null);
      setHasMore(Boolean(result.hasMore));
      requestAnimationFrame(() => { if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight - oldHeight; });
    } catch (e) { setError(e.message); }
    finally { setLoadingOlder(false); }
  }

  async function send(e) {
    e?.preventDefault();
    const content = draft.trim();
    if (!content || !channelId || busy || !joined) return;
    setBusy(true); setError("");
    try {
      if (editing) {
        const result = await apiRequest(`/community/messages/${editing._id}`, { method: "PATCH", body: JSON.stringify({ content }) });
        setMessages((old) => old.map((m) => m._id === editing._id ? result.message : m));
        setEditing(null);
        setDraft("");
      } else if (socket?.connected) {
        const clientRequestId = globalThis.crypto?.randomUUID?.().replaceAll("-", "_") || `msg_${Date.now()}_${Math.random().toString(36).slice(2, 14)}`;
        await new Promise((resolve, reject) => {
          const timeout = window.setTimeout(() => reject(new Error("The server did not acknowledge the message. Check the connection before retrying.")), 12000);
          socket.emit("message:send", { channelId, content, replyTo: reply?._id || null, clientRequestId }, (result) => {
            window.clearTimeout(timeout);
            if (!result?.ok) return reject(new Error(result?.message || "Message could not be sent."));
            setMessages((old) => old.some((m) => m._id === result.message._id) ? old : [...old, result.message]);
            setDraft("");
            setReply(null);
            resolve();
          });
        });
      } else {
        setError("Live connection is unavailable. Reconnect before sending a message.");
      }
    } catch (e2) { setError(e2.message); }
    finally { setBusy(false); }
  }

  async function react(message, type) {
    try {
      const result = await apiRequest(`/community/messages/${message._id}/reactions`, { method: "PUT", body: JSON.stringify({ type }) });
      setMessages((old) => old.map((m) => m._id === message._id ? result.message : m));
    } catch (e) { setError(e.message); }
  }

  async function remove(message) {
    if (!window.confirm("Delete this message?")) return;
    try {
      await apiRequest(`/community/messages/${message._id}`, { method: "DELETE" });
      setMessages((old) => old.map((m) => m._id === message._id ? { ...m, content: "This message was removed.", deletedAt: new Date(), reactions: [] } : m));
    } catch (e) { setError(e.message); }
  }

  function beginEdit(message) { setEditing(message); setReply(null); setDraft(message.content); }
  function beginReply(message) { setReply(message); setEditing(null); }
  const memberCount = online.length;
  const initials = (name = "R") => name.trim().slice(0, 1).toUpperCase();

  return (
    <section className={styles.page}>
      <div className={styles.heading}>
        <div><span className={styles.eyebrow}>RÉDWÍNE / MEMBERS</span><h1>Community<span>.</span></h1><p>A space to exchange ideas, build together and move technology forward.</p></div>
        <div className={`${styles.connection} ${status === "connected" ? styles.connected : ""}`}>
          {status === "connected" ? <Wifi size={15}/> : <WifiOff size={15}/>}
          {status === "connected" ? "Live connection" : "Server unavailable"}
        </div>
      </div>

      <div className={styles.workspace}>
        <aside className={styles.channels}>
          <div className={styles.sideTitle}>CHANNELS <span>{channels.length}</span></div>
          {channels.map((channel) => (
            <button key={channel._id} onClick={() => { setChannelId(channel._id); setReply(null); setEditing(null); }} className={channelId === channel._id ? styles.selected : ""}>
              <Hash size={16}/><span><strong>{channel.name}</strong><small>{channel.description || channel.category}</small></span>
            </button>
          ))}
          {!channels.length && <p className={styles.muted}>No channels are available yet. Please check back soon.</p>}
          <div className={styles.memberSummary} title={online.map((member) => member.displayName).join(", ")}><span className={styles.pulse}/><strong>{memberCount}</strong> members online</div>
        </aside>

        <div className={styles.chat}>
          <header className={styles.chatHead}>
            <div><span className={styles.hash}><Hash size={18}/></span><div><strong>{currentChannel?.name || "Community"}</strong><small>{currentChannel?.description || "Choose a channel to join the discussion."}</small></div></div>
            <button onClick={() => loadMessages(channelId)} title="Refresh messages"><RefreshCw size={16}/></button>
          </header>

          {(error || joinError) && <div className={styles.alert} role="alert">{error || joinError} <button onClick={() => { setError(""); }}>Dismiss</button></div>}
          <div className={styles.messages} ref={listRef} aria-live="polite">
            {hasMore && <button className={styles.loadOlder} onClick={loadOlder} disabled={loadingOlder}>{loadingOlder ? "Loading earlier messages…" : "Load earlier messages"}</button>}
            {!user && <p className={styles.empty}>Sign in to participate in the RÉDWÍNE community.</p>}
            {user && !messages.length && <div className={styles.empty}><MessageCircle size={28}/><strong>Start the conversation</strong><span>Be the first to share an idea in this channel.</span></div>}
            {messages.map((message) => {
              const author = message.author || {};
              const own = String(author._id) === String(profile?._id);
              const isDeleted = Boolean(message.deletedAt);
              return <article className={styles.message} key={message._id}>
                <div className={styles.avatar}>{author.photoURL ? <img src={author.photoURL} alt=""/> : initials(author.displayName)}</div>
                <div className={styles.messageBody}>
                  <div className={styles.meta}><strong>{author.displayName || "RÉDWÍNE member"}</strong><time>{when(message.createdAt)}</time>{message.editedAt && <small>edited</small>}</div>
                  {message.replyTo && <div className={styles.replyQuote}>↳ Replying to {message.replyTo.author?.displayName || "member"}: {message.replyTo.content}</div>}
                  <p className={isDeleted ? styles.deleted : ""}>{message.content}</p>
                  {!isDeleted && <div className={styles.tools}>
                    <button onClick={() => beginReply(message)}><Reply size={14}/> Reply</button>
                    {own && <button onClick={() => beginEdit(message)}><Pencil size={13}/> Edit</button>}
                    {own && <button onClick={() => remove(message)}><Trash2 size={13}/> Delete</button>}
                    <div className={styles.reactions}>{reactions.map((type) => {
                      const count = message.reactions?.filter((r) => r.type === type).length || 0;
                      const mine = message.reactions?.some((r) => r.type === type && (String(r.user?._id || r.user) === String(profile?._id)));
                      return <button key={type} className={mine ? styles.reacted : ""} onClick={() => react(message, type)} title={type}>{reactionGlyph[type]}{count || ""}</button>;
                    })}</div>
                  </div>}
                </div>
              </article>;
            })}
          </div>

          <form className={styles.composer} onSubmit={send}>
            {(reply || editing) && <div className={styles.composerContext}>{editing ? "Editing your message" : `Replying to ${reply.author?.displayName || "member"}`}<button type="button" onClick={() => { setReply(null); setEditing(null); setDraft(""); }}>Cancel</button></div>}
            <textarea value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={status !== "connected" ? "Connect to the community server to send a message" : !joined ? "Joining channel…" : `Message #${currentChannel?.name || "community"}`} maxLength={4000} disabled={!channelId || status !== "connected" || !joined || busy} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
            <div><small>{draft.length}/4000 · Enter to send, Shift+Enter for a new line</small><button disabled={!draft.trim() || busy || status !== "connected" || !joined}><Send size={16}/>{busy ? "Sending" : "Send"}</button></div>
          </form>
        </div>
      </div>
    </section>
  );
}
