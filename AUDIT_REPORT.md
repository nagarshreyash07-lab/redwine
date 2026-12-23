# RÉDWÍNE — Existing project audit report

**Date:** 23 December 2026  
**Input archive:** `redwine-community-upgrade-phases3-6.zip`  
**Scope:** Existing Phases 3–6 implementation; source-level audit and incremental changes.

## Executive assessment

The supplied archive is an existing application with substantial implementation already present. It is not a blank project. The original React/Vite client, CSS Modules, Express API, MongoDB/Mongoose models, Firebase Authentication, Socket.IO integration, content management, and admin UI were retained.

The archive was not demonstrably production-ready at intake. Some core features existed, but several important controls were incomplete, some admin workflows were limited, and the dependency lockfiles were inconsistent. This upgrade improves code-level behavior and adds a small automated test suite. It is **not certified production-ready** because live integrations and a full frontend build could not be run in the authoring environment.

## Intake and architecture

The ZIP was opened and enumerated: 150 archive entries, approximately 513 KB uncompressed. The project includes:

- `client/`: React 19/Vite app, CSS Modules, Firebase client, routes, public pages, community UI and admin components.
- `server/`: Express 5 API, Firebase Admin, MongoDB/Mongoose models, Socket.IO handlers, upload handling, controllers and middleware.
- Root Windows batch scripts and deployment documentation.

Existing routes, site sections, authentication context, CSS Modules, project/insight management, analytics and contact workflows were preserved.

## Findings at intake

### Critical / high-priority

1. **Dependency lock mismatch:** `socket.io-client` was declared by the client but absent from its lockfile. The server lockfile declared Socket.IO at the root but did not contain the required dependency package tree. Multer was declared in the server manifest but absent from the server lockfile.
2. **Upload trust boundary:** The original upload flow trusted the browser MIME declaration for storage naming and checked signatures only after the file had been written. The static upload directory is public, so it must contain only intentionally public images.
3. **Socket authorization lifecycle:** Firebase token validation occurred on connection, but revocation checks and revalidation of active membership during channel operations were missing.
4. **Socket retry duplication:** Message sends had no request idempotency key.
5. **Admin activity visibility:** Several admin actions had no consistent activity feed.
6. **Event visibility:** Public event filtering excluded events whose start date had passed, which could hide live events.

### Medium-priority

- Socket channel join acknowledgement was not reflected in the client composer state.
- Update archive state and related-content response were missing.
- Update slug collision handling was implicit, and title edits could retain stale slugs.
- Admin update/event/project/insight lists were not consistently paginated/searchable/sortable.
- Community channel admin view did not expose reactivation.
- Windows documentation needed stronger MongoDB authentication, backup/restore, and operational caveats.
- No automated tests were present in the source archive.

## Changes implemented

### Community

- Added Firebase token revocation checking to HTTP and Socket.IO token verification.
- Re-check active member state for Socket.IO channel join and message send.
- Socket client refreshes ID tokens during reconnection.
- Client waits for channel join acknowledgement before enabling sends.
- Added per-user/per-channel idempotency keys for Socket.IO and REST message creation, backed by a unique MongoDB index.
- Presence events now carry member display names and profile image URLs as well as user IDs.
- Admin can list all channels and reactivate/deactivate them.
- Admin message moderation list supports search and pagination.

### Updates, events and admin

- Added archive state and archive timestamp for updates.
- Public update queries exclude archived updates and remain compatible with old records without an `archived` field.
- Added unique slug generation on update create and title edit, with suffix collision handling.
- Added related updates to detail API responses and display of related update links.
- Added admin update search, pagination and sorting.
- Added event start/end times and IANA timezone validation.
- Public event status is derived from event dates where applicable; published completed events are no longer hidden.
- Added paginated/searchable/sortable admin lists for events, projects and insights.
- Added admin activity logging for projects, insights, updates, events, contact inbox actions, analytics clearing, member changes, channel changes and message moderation.
- Added an activity log view in the admin workspace.
- Prevented member-management actions from suspending another Firebase administrator account.

### Security and hosting

- Replaced Multer with a bounded single-file multipart reader built on Node.js APIs, removing the undeclared lockfile dependency.
- Enforced actual JPEG/PNG/WebP file signature matching before disk write.
- Server-generated UUID filenames and bounded upload size retained.
- Added exact-origin CORS validation, HTTP security headers, bounded JSON body size and graceful shutdown.
- Backend listens on loopback (`127.0.0.1`) for the Windows + Cloudflare Tunnel topology.
- Added MongoDB connection lifecycle logs and pool/timeouts.
- Expanded Windows deployment, authenticated MongoDB, tunnel, backup/restore and recovery documentation.

## Verification performed

| Check | Result | Notes |
|---|---|---|
| ZIP access and file inventory | PASS | 150 entries inspected. |
| Backend JS syntax (`node --check`) | PASS | All backend source and test `.js` files. |
| Node built-in unit tests | PASS | 6 passed, 0 failed. |
| TypeScript JSX/JS parser pass | PASS | `tsc` with `--noResolve` produced no syntax diagnostics; this is not a Vite build. |
| Dependency install | FAILED / BLOCKED | Online npm registry lookup failed with `EAI_AGAIN`; offline install/dry-run also failed because packages were not cached. |
| Client lockfile regeneration | NOT TESTED | Registry unavailable; mismatch remains. |
| Vite production build | FAILED / BLOCKED | Attempted; `vite: not found` because dependencies could not be installed. |
| Express startup | FAILED / BLOCKED | Attempted; `dotenv` missing because dependencies could not be installed. |
| MongoDB/Firebase integration | NOT TESTED | No live credentials/services available. |
| Socket.IO multi-account test | NOT TESTED | Requires running backend, MongoDB and Firebase accounts. |
| Browser upload and admin CRUD | NOT TESTED | Requires installed client/backend and live services. |
| Windows service / Cloudflare / Vercel deployment | NOT TESTED | Requires the user's PC and accounts. |
| Mobile visual test | NOT TESTED | No browser runtime available. |

## Residual risks and limitations

- **Do not deploy until dependencies are installed and lockfiles regenerated.** The client lockfile is missing `socket.io-client`. The server lockfile dependency tree is incomplete for Socket.IO. `npm install` must be run with registry access in a clean working copy, then `npm ci` verified.
- The backend rate limiters and presence map are process-local. They are appropriate only for the documented single-instance Windows host; multi-instance operation needs shared stores/adapters.
- The public `/uploads` directory is intentionally public and must contain only cover/media images. It is not a private file vault.
- Local Windows hosting has no uptime SLA and depends on power, PC uptime, internet upload quality, Windows updates, disk health and Cloudflare Tunnel availability.
- Cloudflare Quick Tunnel hostname changes may require a Vercel environment update and redeployment.
- Automated tests cover pure helpers and multipart parsing/signature recognition, not live business flows.
- The activity log is a new audit stream; it cannot reconstruct actions that occurred before the upgrade.

## Release recommendation

Treat this as **code-upgraded / partially locally tested**, not fully production-ready. Complete the `PRODUCTION_CHECKLIST.md` in the actual Windows/Firebase/MongoDB/Vercel environment. Only after clean dependency installation, production build, live auth/permission tests, database persistence, Socket.IO multi-user tests, upload tests, restore drill, and deployment checks should the application be considered ready for public launch.
