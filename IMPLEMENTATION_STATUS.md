# RÉDWÍNE — Production readiness audit and upgrade record

Audit date: 2026-12-23  
Source: supplied `redwine-community-upgrade-phases3-6.zip`  
Approach: incremental upgrade of the existing React/Vite + Express/Mongoose + Firebase + Socket.IO application. The existing site, route structure, CSS Modules, authentication provider, and content/admin components have been retained.

## 1. Source audit

The archive contained 150 entries, including the existing React client, Express server, MongoDB models/controllers, Firebase authentication, community messaging, content management, Windows hosting notes, and package lockfiles.

### Existing functionality found

- Public RÉDWÍNE landing site, projects, insights, contact form, consent-based analytics.
- Firebase email/password and Google sign-in; server-side Firebase ID-token verification.
- MongoDB member profile synchronization and server-enforced admin allowlist/custom claim.
- Socket.IO community presence and message events.
- Community REST APIs for channels, history, message create/edit/delete, reactions, and moderation.
- Updates and events CRUD endpoints and admin UI.
- Admin areas for analytics, overview, people, projects, insights, messages, updates, events, and community.
- Local image uploads and Windows backend/tunnel scripts.

### Material issues found during inspection

- The client and server lockfiles did not match their package manifests (`socket.io-client` was missing from the client lock; `multer` was missing from the server lock).
- Upload validation initially trusted the browser-provided MIME declaration until after writing the file.
- The Socket.IO join flow did not wait for a channel-join acknowledgement in the UI.
- Socket message submission did not have a retry/idempotency key.
- Socket token verification did not check token revocation, and active membership was not rechecked during channel operations.
- Public event filtering could hide events whose start date had already passed, including live events.
- Updates had no archive state, and title changes did not regenerate slugs.
- Update administration had no explicit slug collision resolution and no related-content response.
- Content and member/channel actions were not consistently recorded in an admin activity feed.
- Existing hosting notes did not fully cover MongoDB access control, recovery, or operational failure modes.
- No automated tests were included in the supplied archive.

## 2. Changes made

### Community and sockets

- Firebase ID tokens are verified with revocation checking for Socket.IO handshakes.
- Socket channel joins and message sends re-check active member status.
- Client waits for channel-join acknowledgement before enabling the composer.
- Client refreshes Firebase ID tokens when Socket.IO reconnects.
- Added a bounded client request ID to Socket.IO message sends and a unique MongoDB index scoped to author/channel for idempotent retry handling.
- Kept the existing MongoDB persistence, reply, reaction, edit/delete, pagination, moderation, and presence implementation.
- Added a deterministic message index supporting channel history ordering.

### Updates and events

- Added update archive state and archive timestamp.
- Public update queries exclude archived content while remaining compatible with records created before the archive field existed.
- Update title changes generate a new slug; existing collisions are checked and receive numeric suffixes.
- Added related updates to the update detail API response.
- Added paginated/searchable update admin API results.
- Added event start/end time fields and validation using 24-hour `HH:MM` format.
- Public event results now include published past, live, upcoming, and completed items, with status derived from event dates where applicable.
- Added admin activity records for update/event CRUD and publication/archive transitions.

### Security and operations

- Replaced the stale Multer dependency with a bounded single-image multipart middleware using Node built-ins. The upload controller checks file signatures and requires the detected signature to match the declared JPEG/PNG/WebP MIME type before writing to disk.
- Upload names remain server-generated UUIDs. Uploads remain admin-only and are treated as public cover/media assets; private files must never be stored in this directory.
- Tightened HTTP CORS origin checks, disabled Express signature headers, limited JSON request size, and added security response headers for public media.
- Added graceful server shutdown handling for Socket.IO, HTTP, and MongoDB.
- Added an admin activity log page and paginated endpoint.
- Corrected the client environment example formatting.

## 3. Automated tests actually run

Command: `cd server && node --test`

- 6 tests passed.
- 0 failed.
- Tests cover slug normalization, whitelist field selection, image signature detection, valid multipart parsing, and rejection of an unexpected upload field.

Command: `find server/src server/test -name '*.js' ... node --check`

- Backend source and test JavaScript syntax checks passed after the changes.

Command: TypeScript parser-only pass over all client `.js`/`.jsx` source with `--noResolve`.

- 0 syntax diagnostics. This does not verify imports or run the Vite build.

## 4. Tests not run / not claimed as passed

Dependency installation could not complete because this environment could not resolve `registry.npmjs.org` (`EAI_AGAIN`). The supplied lockfiles also have pre-existing manifest and dependency-tree inconsistencies: client lock is missing `socket.io-client`, and server lock is missing the Socket.IO package tree. As a result, the following remain **NOT TESTED**:

- `npm ci` / complete dependency installation in client and server. An offline dry-run failed because the npm registry package metadata was not cached; an online attempt failed with `EAI_AGAIN`.
- Vite production build and browser runtime. `npm run build --prefix client` was attempted and failed because Vite was not installed (`vite: not found`).
- Express server startup with installed dependencies. `npm run start --prefix server` was attempted and failed because `dotenv` was not installed (`ERR_MODULE_NOT_FOUND`).
- Live MongoDB connection, index creation, persistence, and restore.
- Firebase ID-token and revocation checks against a real Firebase project.
- Admin and ordinary-user end-to-end authorization using real accounts.
- Live multi-account Socket.IO messaging, reconnection, presence, moderation, and duplicate retry behavior.
- Upload integration through the real Express route and browser.
- Vercel deployment, Cloudflare Tunnel, Windows service startup/recovery, and public HTTPS/CORS behavior.
- Mobile browser visual and interaction testing.

Both package lockfiles need regeneration with `npm install --prefix client` and `npm install --prefix server` in an environment with npm registry access. Do not use `npm ci` until both lockfiles are refreshed. The server package no longer declares Multer, so that original mismatch is removed from the manifest; however, its lockfile still lacks the Socket.IO package tree.

## 5. Production status

This archive is an upgraded source-code increment, not a deployed or fully integration-tested production release. Some code-level fixes and unit tests are complete, but external credentials, local MongoDB, Windows service configuration, Cloudflare Tunnel, Vercel environment variables, and live browser testing remain necessary before launch.
