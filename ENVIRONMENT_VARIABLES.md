# RÉDWÍNE environment variables

Never commit real `.env` files. The examples below contain placeholders only.

## Backend — `server/.env`

| Variable | Required | Purpose |
|---|---|---|
| `PORT` | No | Express and Socket.IO port; default `5000`. |
| `NODE_ENV` | Recommended | Set `production` on the Windows host. |
| `CLIENT_ORIGIN` | Yes | Exact comma-separated browser origins allowed by HTTP and Socket.IO CORS. Use HTTPS origins in production. |
| `MONGODB_URI` | Yes | MongoDB connection URI. Bind MongoDB to `127.0.0.1`; use a least-privilege database user. |
| `ADMIN_EMAILS` | Recommended | Comma-separated verified Firebase email allowlist for admin access. |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | One auth option | Service-account JSON as one line, backend only. |
| `FIREBASE_PROJECT_ID` | Alternative auth option | Firebase project ID for separate service-account environment values. |
| `FIREBASE_CLIENT_EMAIL` | Alternative auth option | Service-account client email. |
| `FIREBASE_PRIVATE_KEY` | Alternative auth option | Service-account private key; preserve escaped newlines as `\\n`. |
| `GOOGLE_APPLICATION_CREDENTIALS` | Alternative auth option | Absolute path to service-account JSON outside the repository. |
| `UPLOAD_DIR` | No | Public image upload directory; default `./storage/uploads`. |
| `MAX_UPLOAD_MB` | No | Image upload limit; clamped to 1–10 MB, default 5 MB. |

Use only one Firebase Admin credential method. The backend credential must match the Firebase project used by the client.

## Frontend — `client/.env`

Vite exposes `VITE_*` values in the browser bundle. Firebase web configuration values are public project configuration, not service-account secrets. Never put private keys or service-account JSON in a `VITE_*` variable.

| Variable | Required | Purpose |
|---|---|---|
| `VITE_FIREBASE_API_KEY` | Yes | Firebase web app API key. |
| `VITE_FIREBASE_AUTH_DOMAIN` | Yes | Firebase Auth domain. |
| `VITE_FIREBASE_PROJECT_ID` | Yes | Firebase project ID. |
| `VITE_FIREBASE_STORAGE_BUCKET` | If configured | Firebase web app storage bucket setting. |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Yes | Firebase web app sender ID. |
| `VITE_FIREBASE_APP_ID` | Yes | Firebase web app ID. |
| `VITE_API_URL` | Yes for deployed frontend | API base URL ending in `/api`, e.g. `https://YOUR-TUNNEL.trycloudflare.com/api`. |

## Origin matching

If the frontend runs at `https://redwine.example`, the backend `CLIENT_ORIGIN` entry must be exactly `https://redwine.example` (no path and no trailing slash). Add a separate origin only when intentionally supporting it. Restart the backend after changing backend variables. Redeploy Vercel after changing any `VITE_*` variable.
