# RÉDWÍNE production deployment checklist

## Source and dependencies

- [ ] Review and commit source changes through GitHub.
- [ ] Regenerate both `client/package-lock.json` and `server/package-lock.json` with registry access using `npm install`.
- [ ] Confirm package manifests and lockfiles match, then verify `npm ci` in a clean checkout.
- [ ] Run `npm test --prefix server`.
- [ ] Run the client production build and resolve all warnings/errors.
- [ ] Run dependency vulnerability checks and review any advisories before deployment.

## Firebase

- [ ] Configure the correct Firebase project and web app in Vercel.
- [ ] Enable the sign-in providers intended for the site.
- [ ] Add localhost (development) and deployed Vercel hostname to authorized domains.
- [ ] Configure Firebase Admin credentials only on the Windows backend.
- [ ] Verify Firebase Admin project matches the frontend project.
- [ ] Verify admin allowlist/custom claims using separate ordinary and administrator test accounts.

## MongoDB and Windows

- [ ] Install MongoDB Community Server as a Windows service.
- [ ] Set `bindIp` to `127.0.0.1` and enable MongoDB authorization.
- [ ] Create a least-privilege `redwine_app` database user.
- [ ] Set authenticated `MONGODB_URI` in `server/.env`.
- [ ] Confirm port 27017 is not exposed by Windows Firewall, router forwarding, or Cloudflare.
- [ ] Confirm upload directory permissions and available disk space.
- [ ] Configure Windows power settings to prevent sleep while hosting.
- [ ] Configure Task Scheduler recovery for backend and tunnel processes.

## Backend and tunnel

- [ ] Set `NODE_ENV=production`.
- [ ] Set exact HTTPS `CLIENT_ORIGIN` values.
- [ ] Set `PORT`, Firebase Admin credentials, upload settings, and MongoDB URI.
- [ ] Start backend and verify `/api/health` locally.
- [ ] Start Cloudflare Tunnel to `http://127.0.0.1:5000` only.
- [ ] Verify API and Socket.IO through the current HTTPS tunnel.
- [ ] Update Vercel `VITE_API_URL` with the current tunnel URL and redeploy.
- [ ] Confirm MongoDB port 27017 is not reachable publicly.

## Functional verification

- [ ] Register/login with Firebase using a normal member account.
- [ ] Verify `/users/me` profile synchronization.
- [ ] Verify normal users receive 403 on admin endpoints.
- [ ] Verify admin can create/update/publish/archive/delete updates and events.
- [ ] Verify slug collisions produce unique slugs.
- [ ] Verify event time/time-zone validation and upcoming/live/completed/cancelled states.
- [ ] Verify community channel create/deactivate/reactivate.
- [ ] Verify two independent accounts can exchange persisted messages.
- [ ] Verify reply, reaction, edit, delete, pagination, reconnect and presence.
- [ ] Verify a member cannot edit/delete another member's message.
- [ ] Verify admin moderation and member suspension/reactivation.
- [ ] Verify suspended users cannot use community REST or Socket.IO.
- [ ] Verify JPEG/PNG/WebP valid uploads, invalid signatures, MIME mismatch and size limit.
- [ ] Verify all public pages and admin pages on desktop and mobile.
- [ ] Verify offline states and server recovery after a restart.

## Backups and monitoring

- [ ] Schedule regular `mongodump` backups.
- [ ] Back up `server/storage/uploads` separately.
- [ ] Keep an encrypted/offline backup copy.
- [ ] Perform and document a restore drill.
- [ ] Monitor backend logs, Windows service status, disk space, internet connectivity and tunnel hostname.
- [ ] Document who is responsible for restarting the PC/server and updating Vercel after Quick Tunnel URL changes.

Do not mark this checklist complete based only on code review. Complete each live-service check in the target deployment environment.
