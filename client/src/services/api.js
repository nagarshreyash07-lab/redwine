
import { auth } from "../firebase/firebase.config";

const API_URL = import.meta.env.VITE_API_URL || "/api";

export async function apiRequest(path, options = {}) {
  const { anonymous = false, ...requestOptions } = options;

  const user = anonymous ? null : auth.currentUser;
  const token = user ? await user.getIdToken() : null;

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...requestOptions,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...requestOptions.headers,
      },
    });
  } catch {
    throw new Error("The RÉDWÍNE server is currently unreachable. Please try again when the community server is online.");
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong");
  }

  return data;
}

export const sendContact = (payload) =>
  apiRequest("/contact", {
    method: "POST",
    body: JSON.stringify(payload),
  });


export async function apiUpload(path, file) {
  const user = auth.currentUser;
  const token = user ? await user.getIdToken() : null;
  const body = new FormData();
  body.append("image", file);
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body
    });
  } catch {
    throw new Error("The RÉDWÍNE server is unreachable. Check your PC server and tunnel connection.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Upload failed.");
  return data;
}

export function resolveApiAsset(value) {
  if (!value || /^https?:\/\//i.test(value)) return value || "";
  const origin = API_URL.replace(/\/api\/?$/, "");
  return `${origin}${value.startsWith("/") ? value : `/${value}`}`;
}
