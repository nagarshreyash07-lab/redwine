# RÉDWÍNE — Windows local backend hosting and recovery

## Target architecture

- Frontend: React/Vite on Vercel.
- Backend: Node.js + Express + Socket.IO on the Windows PC.
- Database: MongoDB Community Server on the same PC, bound to loopback only.
- Public API transport: Cloudflare Tunnel to the Express port only.
- Images: local server directory `server/storage/uploads` (public cover/media only).
- Source: GitHub.

**Never expose MongoDB port 27017 to the internet.** Do not create a Cloudflare public hostname, router port-forward, or firewall inbound rule for MongoDB.

## 1. Install prerequisites

Install current Node.js LTS, Git for Windows, MongoDB Community Server, MongoDB Shell (`mongosh`), and Cloudflare `cloudflared`. Keep the same Node.js major version for local development and production.

## 2. Install dependencies

From PowerShell in the repository root:

```powershell
npm install
npm install --prefix server
npm install --prefix client
```

The client lockfile in this archive needs regeneration because the source manifest includes `socket.io-client` but the supplied lockfile does not. Run the above `npm install` command with registry access before using `npm ci` in future deployments. Do not commit real `.env` files.

## 3. Configure MongoDB as a local authenticated service

Use the MongoDB Community Server Windows installer and install it as the `MongoDB` service. Locate `mongod.cfg` (commonly under `C:\Program Files\MongoDB\Server\<version>\bin\mongod.cfg`). Ensure the network binding is local only and enable authorization:

```yaml
net:
  port: 27017
  bindIp: 127.0.0.1
security:
  authorization: enabled
```

Restart the service from an elevated PowerShell:

```powershell
Set-Service -Name MongoDB -StartupType Automatic
Restart-Service -Name MongoDB
Get-Service -Name MongoDB
```

Create an application database user using `mongosh` while connected as the initial database administrator. Use a unique strong password and grant only `readWrite` on the `redwine` database. Example (run in `mongosh` as an authorized admin):

```javascript
use admin
db.createUser({
  user: "redwine_app",
  pwd: passwordPrompt(),
  roles: [{ role: "readWrite", db: "redwine" }]
})
```

Use a URL-encoded password in the backend URI. Keep the password only in `server/.env`:

```env
MONGODB_URI=mongodb://redwine_app:URL_ENCODED_PASSWORD@127.0.0.1:27017/redwine?authSource=admin
```

Confirm MongoDB listens only on `127.0.0.1:27017`. Never use `0.0.0.0` for a public-facing MongoDB listener.

## 4. Configure backend environment

Copy `server/.env.example` to `server/.env` and configure:

```env
PORT=5000
NODE_ENV=production
CLIENT_ORIGIN=https://YOUR-PROJECT.vercel.app
MONGODB_URI=mongodb://redwine_app:URL_ENCODED_PASSWORD@127.0.0.1:27017/redwine?authSource=admin
ADMIN_EMAILS=verified-admin@example.com
FIREBASE_SERVICE_ACCOUNT_JSON=
UPLOAD_DIR=./storage/uploads
MAX_UPLOAD_MB=5
```

Firebase Admin credentials must belong to the same Firebase project as the frontend. Use either `GOOGLE_APPLICATION_CREDENTIALS` pointing to a private service-account file outside the repository, `FIREBASE_SERVICE_ACCOUNT_JSON`, or the separate `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` environment values. Never commit service-account JSON or private keys.

The `ADMIN_EMAILS` allowlist is evaluated server-side and only accepts verified Firebase email addresses. A Firebase custom claim `{ admin: true }` is also supported. Do not make a user admin by trusting a client-side field.

## 5. Start the backend

```powershell
cd path\to\redwine-main\server
npm run start
```

Check `http://127.0.0.1:5000/api/health`. The API and Socket.IO share this process and port. Use `npm run dev` only for development.

The supplied `start-redwine-backend.bat` starts this backend from the project directory.

## 6. Start Cloudflare Tunnel

For a temporary free Quick Tunnel:

```powershell
cloudflared tunnel --url http://127.0.0.1:5000
```

Copy the generated HTTPS `trycloudflare.com` URL. Expose only port 5000. Never tunnel port 27017.

Quick Tunnel URLs are temporary and can change whenever the tunnel restarts. When this happens, update `VITE_API_URL` in Vercel and redeploy the frontend. A named Cloudflare Tunnel with a stable hostname normally requires a domain configured in Cloudflare; a domain may have a purchase cost, so it is not guaranteed to fit a zero-budget plan.

The supplied `start-redwine-tunnel.bat` starts a Quick Tunnel. Keep its terminal open and check the printed hostname after every restart.

## 7. Configure Vercel

In Vercel → Project → Settings → Environment Variables, add:

- `VITE_API_URL=https://YOUR-CURRENT-TUNNEL.trycloudflare.com/api`
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`

Add the deployed Vercel origin to Firebase Authentication → Authorized domains. Set backend `CLIENT_ORIGIN` to the exact Vercel origin, without a trailing slash. Restart the backend after changing backend environment values. Redeploy Vercel after changing `VITE_*` values because Vite embeds them at build time.

## 8. Windows startup and recovery

For a basic setup, use the two supplied batch files after signing in to Windows. For automatic recovery, create two Windows Task Scheduler tasks:

1. Backend task: trigger at system startup or user logon; action runs `start-redwine-backend.bat` from the project directory.
2. Tunnel task: trigger after the backend task; action runs `start-redwine-tunnel.bat` from the project directory.

Set restart-on-failure and a reasonable restart interval. Run under a dedicated Windows account with only the file and service permissions it needs. Do not store credentials in task arguments. Validate that the service account can access the project and upload directory.

A Quick Tunnel hostname can change after restart. Task Scheduler cannot automatically update Vercel's environment variable; the hostname must be checked and Vercel redeployed after a change.

## 9. Backups and restoration

Back up both MongoDB and uploaded images. A database dump does not include local image files.

Example backup (replace placeholders and use a protected PowerShell session):

```powershell
$backup = "D:\RÉDWÍNE-Backups\mongo\$(Get-Date -Format yyyyMMdd-HHmmss)"
New-Item -ItemType Directory -Force -Path $backup | Out-Null
mongodump --uri="mongodb://redwine_app:URL_ENCODED_PASSWORD@127.0.0.1:27017/redwine?authSource=admin" --out="$backup"
Copy-Item -Recurse -Force ".\server\storage\uploads" "D:\RÉDWÍNE-Backups\uploads-$(Get-Date -Format yyyyMMdd-HHmmss)"
```

Restore to the intended database only after stopping writes and confirming the target:

```powershell
mongorestore --drop --uri="mongodb://redwine_app:URL_ENCODED_PASSWORD@127.0.0.1:27017/redwine?authSource=admin" "D:\RÉDWÍNE-Backups\mongo\BACKUP_FOLDER\redwine"
```

Restore the matching upload backup to `server\storage\uploads`. Test restoration periodically on a separate database or machine; an untested backup is not a verified recovery plan. Keep at least one encrypted/offline copy and define a retention policy.

## 10. Operational limitations of a Windows PC server

This architecture is zero-cost in hosting fees, not equivalent to a managed production server:

- PC shutdown, sleep, Windows updates, crashes, or power cuts take the API and community offline.
- Consumer broadband may have variable upload speed, packet loss, ISP filtering, or changing public IP/network conditions.
- A router, ISP, DNS, or Cloudflare outage can interrupt access.
- Quick Tunnel URLs can change and require Vercel configuration updates/redeployment.
- The PC must remain powered, awake, patched, and connected for continuous availability.
- Backups, disk capacity, endpoint protection, physical access, and recovery are your responsibility.
- The current in-memory presence and rate-limit state are per-process; they do not coordinate multiple backend instances.
- No multi-region failover, managed database replication, or uptime SLA is provided.

For a public launch, treat this as a small single-instance deployment and monitor it. Do not promise high availability.

## 11. Troubleshooting

- API unavailable: check `Get-Service MongoDB`, backend terminal output, local `/api/health`, and Windows firewall rules.
- MongoDB authentication error: verify app username, URL-encoded password, `authSource=admin`, and database role.
- Firebase 401: verify service-account project and frontend Firebase project match; check system clock and token validity.
- CORS error: compare the browser origin exactly with `CLIENT_ORIGIN`; restart backend after changes.
- Socket offline: check tunnel health and that Vercel `VITE_API_URL` points to the current tunnel origin ending in `/api`.
- Images missing: verify the upload directory, backup/restore path, and that the backend process can read it.
- Tunnel hostname changed: update Vercel `VITE_API_URL` and redeploy.
