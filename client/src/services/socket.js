import { io } from "socket.io-client";
import { auth } from "../firebase/firebase.config";

const configured = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const SOCKET_URL = configured.replace(/\/api\/?$/, "");

export async function createCommunitySocket() {
  const user = auth.currentUser;
  if (!user) throw new Error("Sign in to access the community.");
  return io(SOCKET_URL, {
    transports: ["websocket", "polling"],
    auth: (callback) => {
      const current = auth.currentUser;
      if (!current) return callback({});
      current.getIdToken().then((freshToken) => callback({ token: freshToken })).catch(() => callback({}));
    },
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
    timeout: 10000
  });
}
