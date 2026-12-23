# RÉDWÍNE — React + Express + MongoDB + Firebase

RÉDWÍNE is an existing technology and project-building website with a Firebase-authenticated member area, community messaging, public updates/events, and an admin workspace.

## Stack

- React 19, Vite, React Router
- CSS Modules (no Tailwind)
- Express 5, Node.js, Socket.IO
- MongoDB Community Server, Mongoose
- Firebase Authentication and Firebase Admin SDK
- Local public image storage for admin-uploaded cover/media assets

## Project layout

```text
client/                 React/Vite application
  src/pages/            Public, community, update and admin pages
  src/components/       Site, UI and admin components
  src/context/          Firebase auth/profile context
  src/services/         API and Socket.IO clients
server/                 Express/Socket.IO backend
  src/config/           Firebase, MongoDB, upload configuration
  src/controllers/      API business logic
  src/middleware/       Authentication, roles, rate limits, errors
  src/models/           Mongoose schemas
  src/routes/           API routes
  src/sockets/          Socket.IO community handlers
  test/                 Node built-in unit tests
```

## Local development

1. Install Node.js LTS and MongoDB Community Server.
2. Start MongoDB locally (loopback only).
3. Install dependencies:

```powershell
npm install
npm install --prefix server
npm install --prefix client
```

4. Copy `client/.env.example` to `client/.env` and fill in the Firebase web app values.
5. Copy `server/.env.example` to `server/.env` and fill in MongoDB and Firebase Admin values.
6. Start both applications from the repository root:

```powershell
npm run dev
```

Client: `http://localhost:5173`  
API: `http://localhost:5000/api/health`

The server can also be started with `npm run start --prefix server`.

### Package lock note

The client package manifest includes `socket.io-client`, but the client lockfile in the uploaded archive did not contain that dependency. The server lockfile also lacks the Socket.IO package tree. Run `npm install --prefix client` and `npm install --prefix server` with npm registry access to regenerate both lockfiles before using `npm ci`. The authoring environment could not reach `registry.npmjs.org`, so lockfile regeneration could not be completed here. The server package no longer requires Multer; its upload middleware uses Node built-ins.

## Firebase setup

- Enable Email/Password and Google providers if both are required by your sign-in page.
- Add localhost and the deployed Vercel hostname to Firebase Authentication authorized domains.
- Configure Firebase Admin credentials on the backend only.
- Never store Firebase passwords in MongoDB. Firebase Authentication remains the password and identity provider.
- Admin authorization is enforced on the server through a verified-email allowlist or Firebase custom claim.

## Core API surface

- Public: health, projects, insights, contact, analytics consent/events, updates, events.
- Signed in: member profile sync and community channel/message endpoints.
- Admin: stats, analytics, users and member status, project/insight management, contact inbox, uploads, updates/events, community moderation, and activity log.
- Socket.IO: Firebase-authenticated channel join, persistent message send, message events, presence.

See `AUDIT_REPORT.md` and `IMPLEMENTATION_STATUS.md` for the source audit and verified/unverified testing record. The `COMMUNITY_PHASE2.md` file documents the current community API and event contract.

## Tests

Run backend unit tests:

```powershell
npm test --prefix server
```

Run backend syntax checks:

```powershell
Get-ChildItem server\src,server\test -Recurse -Filter *.js | ForEach-Object { node --check $_.FullName }
```

The included automated tests cover helper functions and the bounded upload parser/signature recognition. They do not replace live MongoDB, Firebase, Socket.IO, browser, or deployment integration tests.

## Windows hosting and deployment

Follow `WINDOWS_LOCAL_HOSTING.md` for MongoDB service setup, local-only database binding, backend environment, Cloudflare Tunnel, Vercel, Task Scheduler, backup, restore, and troubleshooting.

## Security notes

- Never expose MongoDB port 27017.
- Never commit `.env`, service-account files, tokens, private keys, or user-uploaded data.
- `server/storage/uploads` is for public cover/media only; do not put private documents there.
- Use HTTPS for the deployed frontend and tunnel.
- Configure `CLIENT_ORIGIN` with exact allowed origins.
- Back up MongoDB and `server/storage/uploads` separately.
- A Windows PC + Quick Tunnel has no uptime guarantee and may require manual Vercel updates after tunnel restarts.
