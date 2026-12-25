# CollabSpace

**One workspace. Endless collaboration.** A TypeScript monorepo for channel chat, shared rich text, a canvas and single-file pair programming.

![CollabSpace landing page](docs/landing.png)

## Architecture

```mermaid
flowchart TD
 Browser --> Edge[Nginx]
 Edge --> Web[Next.js]
 Edge --> A[Express + Socket.IO A]
 Edge --> B[Express + Socket.IO B]
 Edge -->|/sync| Y[Hocuspocus on A]
 A <--> Redis
 B <--> Redis
 A --> DB[(PostgreSQL)]
 B --> DB
 Y --> DB
 A --> J[Optional Judge0]
 B --> J
```

The App Router serves a client shell in apps/web/src/app. Hash routes preserve invitations and resource links on refresh. apps/server/src holds Express, Socket.IO and Hocuspocus. prisma contains the schema and ordered SQL migrations. tests holds integration scripts.

### Interview notes

- **Why WebSockets?** One open connection supports both directions without repeated polling. A Socket.IO room is a server-side set of sockets. Joining requires a verified session and membership. Chat uses an acknowledged send and an ID-keyed message list. History is the recovery mechanism after reconnect.
- **Identity vs authority.** bcrypt hashes passwords. A signed HttpOnly cookie proves the session subject and epoch. PostgreSQL decides what that identity may do in a particular workspace. Changing a password or signing out increments the epoch. Origin and custom header checks protect mutations. Invitations have random 256-bit secrets. Only SHA-256 digests are kept.
- **Why PostgreSQL and Prisma?** Uniqueness constraints settle races such as two simultaneous invitation accepts. Foreign keys express lifetime, transactions keep related changes together, migrations reproduce the schema and Prisma generates typed queries. Member joins User to Space. Resource belongs to Space and discriminates channels, documents, boards and code. Visit tracks user access. Event records changes, Alert targets recipients.
- **Chat ordering.** A retry carries the original nonce. A unique sender, channel and nonce combination prevents double insertion. The server commits before emitting. Fetching IDs below the oldest loaded ID in descending order avoids offset drift as new messages arrive.
- **CRDTs.** Broadcasting entire text after each keystroke would let a delayed save overwrite another edit. Yjs operations have stable identities, allowing replicas to merge concurrent changes and ignore duplicates. Reconnect exchanges missing updates. Awareness is temporary and carries selections and cursor labels. TipTap binds an XML fragment. Restoring a JSON snapshot creates a new shared edit. The binary Yjs update remains authoritative. The host debounces storage for 600 ms with a 3 s maximum delay. A crash can lose recent edits. Offline edits require the tab to stay open.
- **Whiteboard.** Konva is MIT licensed. This project supplies its own drawing tools and object transforms. Each shape uses one Y.Map key. Two users can change different shapes independently. Simultaneous changes to the same shape resolve at object granularity. Pen strokes update just the current object. The awareness layer stays out of PNG exports. [Konva](https://konvajs.org/) avoids the production key required by [tldraw](https://tldraw.dev/community/license).
- **Code isolation.** Only an external sandbox may run submissions. The API checks membership, rate limits and length, requests disabled networking and bounded resources, then polls by token. Each result has an immutable source snapshot, language and increasing request ID. Room events trigger a fresh authorized read. A slow older request cannot displace a newer run. Stopping a poll would not stop the sandbox process, so there is no cancellation button.

## Runner decision

Checked December 2026. No runner is provisioned and nothing in setup buys a plan.

| Service | Access and quotas | Limits and deployment |
| --- | --- | --- |
| [Piston](https://github.com/engineer-man/piston#public-api) | Public access requires individual approval for qualifying educational use. No general free allowance assumed. | Documents a 3 s run default and unlimited memory by default. Runtimes must be installed. Self-host separately with appropriate Linux isolation. |
| [Judge0 CE](https://ce.judge0.com/) | Chosen. Use a separate secured CE instance or authorized cloud account. [Hosted pricing](https://judge0.com/) lists Pro at €27/month for 2,000 submissions/day, with overages. No stable free API quota verified. | Server config and installed languages vary. The app requests 3 CPU seconds, 8 wall seconds, 256 MiB memory, 1 MiB file limit and no network. It stops waiting after 25 s. |

Set JUDGE_URL to the CE API base. For a dedicated host JUDGE_KEY supplies X-Auth-Token. For RapidAPI also set JUDGE_HOST to the API hostname. Use HTTPS. Verify /languages and /config_info with the provider before enabling. JavaScript, TypeScript, Python 3, Java and C++ are resolved against the live installation. Use Main in Java. The code and stdin leave your infrastructure when a hosted runner is used. No public endpoint, credential or fallback execution is assumed.

## Run locally on macOS

Use Node 22.19 or newer, npm, OpenSSL and Docker Desktop. On an 8 GB laptop, start with the native development commands and keep just Postgres in Docker.

### Option A • Entire stack with Compose

From the unpacked project directory, create a new local configuration once. Keep an existing .env if already configured. The following generates a fresh local-only session secret.

```sh
test -f .env || sed "s/^JWT_SECRET=.*/JWT_SECRET=$(openssl rand -hex 40)/;s/localhost:3000/localhost:8080/" .env.example > .env
docker compose up --build
```

Open http://localhost:8080 in two separate browser profiles. Use exactly the origin in .env. Create two accounts, create a workspace in one, choose Members → Invite member and open the link in the second profile. Use the sidebar to open general, create a document, board or code room. Share places resource cards into chat. Search with Command-K. Stop with docker compose down. The pgdata volume survives normal shutdown.

### Option B • Native development

Use ORIGIN=http://localhost:3000 for this mode. In a clean checkout run

```sh
test -f .env || sed "s/^JWT_SECRET=.*/JWT_SECRET=$(openssl rand -hex 40)/" .env.example > .env
npm ci
docker compose up -d --wait db
npx prisma generate
npx prisma migrate deploy
npm run dev:api
```

In a second terminal at the project root run

```sh
NEXT_PUBLIC_API=http://localhost:4000 npm run dev:web
```

Open http://localhost:3000. Use localhost consistently so cookies follow both ports. The API uses port 4000. Leaving REDIS_URL empty enables the single-server adapter. The build command npm run build generates Prisma, copies local Monaco assets, compiles the API and runs the optimized Next build. Use npm start for the compiled API and npm run start -w web for Next. For split-port builds set NEXT_PUBLIC_API at build time. For the default same-origin proxy leave it unset.

## Configuration

| Key | Meaning |
| --- | --- |
| DATABASE_URL | Prisma Postgres DSN. Compose derives its internal DSN from POSTGRES_PASSWORD. |
| POSTGRES_PASSWORD | Local example only. Generate a new random URL-safe password for a new production volume. Keep DSN in sync. |
| JWT_SECRET | Required random session signing key shared by replicas. Minimum 32 characters. |
| ORIGIN | Single browser origin without trailing slash. HTTPS enables Secure cookies. |
| PORT | Express listener, normally 4000. |
| REDIS_URL | Redis connection for multi-server mode. Compose sets the internal address. |
| SYNC_DISABLED | Set true on replicas other than the designated sync host. |
| NEXT_PUBLIC_API | Optional browser-visible API origin. Never put secrets there. |
| JUDGE_URL, JUDGE_HOST, JUDGE_KEY | Optional server-only runner configuration described above. |
| CHROME | Local Chromium executable path for Playwright. |

## API and events

All paths below start at /api. Send credentials, application/json, the approved Origin and X-CS set to 1 on mutations. Responses are JSON. Errors expose a short error string.

| Area | Endpoints |
| --- | --- |
| Sessions | POST register, login, logout. GET/PATCH me. GET recent, health. |
| Teams | POST spaces, join. GET/PATCH/DELETE spaces/:sid. POST members/:uid under a space with role or REMOVE. |
| Per space | POST invites and resources. DELETE invites/:id. GET presence, search?q=…, alerts. POST alerts marks read. |
| Per resource | PATCH/DELETE resources/:id. POST visit. GET messages?before=ID. POST messages/:mid with body, remove or emoji. GET/POST versions and run. |

Socket.IO joins with sid and optional rid. send and share accept rid, nonce and body plus optional reply and shared references. They return ok or error. message pushes committed rows, history invalidates changed rows, typing is ephemeral, refresh updates workspace metadata and alerts, result requests an authorized result fetch. Presence queries collect connected sockets across the adapter and display unique users. Separate tabs remain separate connections. Hocuspocus on /sync verifies cookies, resource type and permissions, independently of chat. Viewers can send awareness but document updates are blocked server-side.

## Scaling and deployment

Redis Pub/Sub forwards socket events between instances. It has no history. PostgreSQL retains messages and all collaborative state. Nginx distributes API requests and WebSocket upgrades across two instances. WebSocket-only transport avoids session affinity for polling. All /sync connections are pinned to api1 because two independent Yjs hosts could overwrite each other's binary saves. To scale further, shard by document ID with a single writer per shard or use coordinated Yjs persistence. The current sync process is a single point of failure.

No deployment is performed by these instructions. For a release, provision a Docker-capable host with persistent disk or managed PostgreSQL, Redis, two long-running API processes, Next and a TLS-terminating reverse proxy. Route the same hostname to the edge service. Expose only HTTPS to users. Set the exact public HTTPS origin and strong secrets before starting. Set up database backups and private networking, enforce external rate limits, and enable WSS upgrades and long idle timeouts. Run prisma migrate deploy once per release before rolling application instances. Verify /api/health, registration, both WebSocket paths, and a two-account save/reopen smoke test behind TLS. Hosting, storage and runner charges depend on provider. No host or subscription is selected.

## Reproduce tests

Use an isolated database ending in _test. Stop ordinary development API processes. Use the same dedicated environment for the API and test clients. With Option B configured and its db container running, create a new database once.

```sh
docker compose exec db createdb -U collab collab_test
export DATABASE_URL=postgresql://collab:localonly@localhost:5432/collab_test
npx prisma migrate deploy
npm run dev:api
```

In another shell start the Option B frontend. In a third shell run

```sh
export DATABASE_URL=postgresql://collab:localonly@localhost:5432/collab_test
npm test
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" npm run test:browser
```

The suite creates unique accounts and leaves the data in place. It never resets a database. For the two-server demo, run two compiled API processes with the same test database, JWT secret, origin and a dedicated REDIS_URL. Use PORT=4000 for the first and PORT=4001 SYNC_DISABLED=true for the second. Run the following from the test shell.

```sh
SECOND=http://127.0.0.1:4001 LOAD=1 npm test
```

This connects the receiving socket directly to the second process. The last step times ten concurrent clients making ten authenticated history reads each. See VERIFICATION.md for observed results.

![Two-user whiteboard test](docs/board.png)

## Scope and remaining work

- This is a portfolio build. Validate Docker, TLS termination, backups, network isolation and a real runner before public use. Sign-out invalidates every session. The simple process-local rate limits multiply across replicas and can group users behind one proxy. Add a shared gateway limit with trusted client IPs.
- All members have access to every channel. Owners and admins manage channels. Creators and managers rename and delete other resources. Editors can update content and clear a board with confirmation. The default general channel can also be deleted. Invite links work for multiple new members until revoked or expired. Owners cannot transfer ownership.
- Use generated initials. Attachments, email delivery, payments, external push and a full terminal are intentionally absent. Mentions match display names, which may collide. Inbox events cover mentions, replies and shares. Invitations are link-based. The activity view lists recent workspace events. Search covers names and message bodies, not full document content.
- The latest 40 chat messages load first, with older pages available above. Search opens the channel. Membership, workspace and resource lists target small teams. Presence refreshes every few seconds. Full history search, durable offline queues across browser restarts, fine-grained conflict resolution for board objects and richer moderation are future work.
- Keep editor state below the 8 MiB WebSocket frame ceiling. Version snapshots are manual, have a 200,000-character limit and show the latest 20. Database-backed Yjs persistence is separate from snapshots. The sync indicator means the peer synchronized with the server, not a disk durability guarantee.
- Monaco needs a modern browser. A physical keyboard is preferable for code. Active selections and drawing labels are ephemeral awareness data. Display names, awareness and collaborative content should not be treated as identity proof. Add further hostile-client validation, telemetry, storage quotas, recovery testing and an independent security review before onboarding untrusted public teams.

![Shared code, document and whiteboard in the test chat](docs/chat.png)
