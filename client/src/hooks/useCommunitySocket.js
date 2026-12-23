import { useEffect, useState } from "react";
import { createCommunitySocket } from "../services/socket";

export default function useCommunitySocket(channelId) {
  const [socket, setSocket] = useState(null);
  const [status, setStatus] = useState("connecting");
  const [online, setOnline] = useState([]);
  const [joinedChannelId, setJoinedChannelId] = useState("");
  const [joinError, setJoinError] = useState("");

  useEffect(() => {
    let active = true;
    let client;
    createCommunitySocket().then((created) => {
      if (!active) { created.disconnect(); return; }
      client = created;
      setSocket(created);
      created.on("connect", () => { setStatus("connected"); setJoinedChannelId(""); });
      created.on("disconnect", () => { setStatus("offline"); setJoinedChannelId(""); });
      created.on("connect_error", () => { setStatus("offline"); setJoinedChannelId(""); });
      created.on("presence:snapshot", ({ users = [], userIds = [] }) => setOnline(users.length ? users : userIds.map((userId) => ({ userId, displayName: "RÉDWÍNE member", photoURL: "" }))));
      created.on("presence:online", (member) => setOnline((old) => old.some((item) => item.userId === member.userId) ? old : [...old, member]));
      created.on("presence:offline", ({ userId }) => setOnline((old) => old.filter((member) => member.userId !== userId)));
    }).catch(() => { if (active) setStatus("offline"); });
    return () => { active = false; client?.disconnect(); setSocket(null); };
  }, []);

  useEffect(() => {
    if (!socket || !channelId || !socket.connected || status !== "connected") {
      setJoinedChannelId("");
      return;
    }
    setJoinError("");
    socket.emit("channel:join", { channelId }, (result) => {
      if (result?.ok && result.channelId === channelId) setJoinedChannelId(channelId);
      else { setJoinedChannelId(""); setJoinError(result?.message || "Unable to join this channel."); }
    });
    return () => { socket.emit("channel:leave", { channelId }); setJoinedChannelId(""); };
  }, [socket, channelId, status]);

  return { socket, status, online, joined: joinedChannelId === channelId && Boolean(channelId), joinError };
}
