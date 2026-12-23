# RÉDWÍNE Community — API and behavior reference

This document describes the current community implementation in this source tree. It supersedes earlier Phase 2 notes that described only the initial Socket.IO foundation.

## Authentication and membership

- REST requests use `Authorization: Bearer <Firebase ID token>`.
- Socket.IO connections provide the Firebase ID token through the Socket.IO `auth` callback payload `{ token }`.
- The backend verifies Firebase ID tokens and checks revocation.
- Community REST routes require an existing active MongoDB member profile.
- Socket channel joins and sends re-check that the member is active.
- Firebase Authentication remains responsible for passwords and identity. MongoDB stores profile/community data only.

## REST endpoints

All paths below are relative to `/api`.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/community/channels` | Active member | List active channels. |
| GET | `/community/channels/:channelId/messages?limit=30` | Active member | Recent message history. |
| GET | `/community/channels/:channelId/messages?limit=30&before=<messageId>` | Active member | Older message page. |
| POST | `/community/channels/:channelId/messages` | Active member | Send message (REST fallback); optional `Idempotency-Key`. |
| PATCH | `/community/messages/:id` | Author only | Edit own message. |
| DELETE | `/community/messages/:id` | Author only | Soft-delete own message. |
| PUT | `/community/messages/:id/reactions` | Active member | Toggle one reaction. |
| GET | `/community/admin/channels` | Admin | List active and inactive channels. |
| GET | `/community/admin/messages?page=1&limit=20&search=` | Admin | Search and paginate moderation messages. |
| GET | `/community/admin/stats` | Admin | Community statistics. |
| POST | `/community/admin/channels` | Admin | Create channel. |
| PATCH | `/community/admin/channels/:id` | Admin | Update channel description/category/order/active state. |
| DELETE | `/community/admin/messages/:id` | Admin | Moderate/remove any message. |

Supported reaction types: `like`, `love`, `laugh`, `celebrate`, `insightful`.

## Socket.IO events

Connect to the same backend origin used by `VITE_API_URL` (remove the trailing `/api` for the Socket.IO origin). The client refreshes its Firebase ID token when reconnecting.

Client → server:

- `channel:join` with `{ channelId }`; acknowledgement `{ ok: true, channelId }` or `{ ok: false, message }`.
- `channel:leave` with `{ channelId }`.
- `message:send` with `{ channelId, content, replyTo?, clientRequestId }`; acknowledgement includes the persisted message or an error.

Server → client:

- `presence:snapshot` with `userIds` and `users` containing user ID, display name and profile image URL.
- `presence:online` and `presence:offline`.
- `message:new`, `message:updated`, and `message:deleted`.

Message sends with a valid `clientRequestId` are idempotent per author and channel. A unique partial MongoDB index backs this behavior. Startup creates declared model indexes without dropping existing indexes.

## Data and permissions

- Messages persist in MongoDB and are paginated newest-first at the database layer, then returned in chronological order for the client.
- A member can edit or self-delete only messages they authored. Admin moderation is a separate route and creates an audit record.
- Deletion is soft deletion; content and reactions are cleared while the record remains for reply/history references.
- Channel creation, update and deactivation/reactivation are audited.
- Presence is process-local and last-seen is persisted when the final socket for a member disconnects.
- Socket send throttling and HTTP rate limiters are process-local. The documented single-instance Windows host is the supported topology; multi-instance hosting needs shared stores and a Socket.IO adapter.
