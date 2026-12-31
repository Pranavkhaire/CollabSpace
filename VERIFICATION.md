# Local verification • 25 December 2026

The app ran against a fresh collab_test PostgreSQL 19 cluster, with two Node 24.24 API processes on 4000 and 4001, Redis 7.4.2, Next on 3000 and headless Chromium. No public infrastructure was provisioned. The embedded database binaries and Redis build were test-environment tools only. The Compose file instead targets PostgreSQL 16 and Node 22.

## Phase log

1. Foundation — installed npm workspaces, started local PostgreSQL, generated 001_base, and ran node tests/check.mjs. Registration, duplicate rejection, login, expired cookie, workspace creation, invitations and tenant checks passed. An Express route parameter type error was fixed with server-side validation.
2. Chat — applied 002_chat. The extended check.mjs passed authenticated joins, unauthorized denial, viewer rejection, live second-user receipt, persistence, nonce deduplication, cursor history and ownership checks.
3. Documents — applied 003_docs. Two independent clients converged. A browser assertion originally included remote cursor names. The corrected comparison excludes awareness labels. Actual TipTap content matched before and after refresh.
4. Whiteboard — extended the shared resource model. Two browser contexts placed a rectangle and ellipse, and each produced a PNG with a bounding width spanning both shapes. The export check reads PNG dimensions, not a pixel-by-pixel comparison.
5. Code rooms — applied 004_code. Two Monaco editors synchronized a language change to Python and simultaneous text. An initial relative worker URL was corrected to use the absolute frontend origin. The execution tests verify refusal for viewers, nonmembers and an unconfigured runner. No Judge0 endpoint or key was available. Execution, compiler diagnostics, timeouts and shared live output remain unverified.
6. Integration — the Redis test connects one authenticated sender to port 4000 and a recipient to 4001. Authenticated REST reads use 4000. The Yjs clients connect to the single sync host on 4000. Each Yjs namespace was tested with concurrent changes, an offline edit and a concurrent online change, reconnection, reopening, denied nonmember access and attempted viewer writes. These protocol tests use test text inside the shared document. Separate UI tests exercise actual editors.

## Commands and results

Each schema delta used prisma format, prisma migrate diff (from empty or the prior datamodel to prisma/schema.prisma with --script), prisma migrate deploy and prisma generate. All four migrations applied in order without a reset.

The initial combined build overlapped server edits and reported two stale type errors. The completed source was checked with the following individual stages.

```sh
npm run assets
npx prisma generate
npx tsc -p apps/server
npx tsc -p apps/web
NEXT_PUBLIC_API=http://localhost:4000 npx next build apps/web --webpack
npx next start apps/web
SECOND=http://127.0.0.1:4001 LOAD=1 node tests/check.mjs
node tests/browser.mjs
```

This container restricted OS network interface enumeration. Next ran with an environment-only loopback interface shim, not included in the app. All HTTP, database, Redis and WebSocket traffic was real. The installed system Chromium launcher lacked a binary, so the tests used a separate Chromium executable via CHROME. Anonymous /me probes return expected 401 responses. Access-denied messages occur in negative authorization tests.

The optimized build compiled, completed TypeScript checks and generated all three static pages. Next still requires the application backend. The server compiled and the REST, Socket.IO and Yjs checks passed.

| Local history test | 100 reads at concurrency 10 | p95 |
| --- | ---: | ---: |
| First two-instance run | 1,917 ms | 571 ms |
| Repeat | 676 ms | 113 ms |
| During production browser testing and formatting | 15,683 ms | 3,304 ms |

These short runs share CPU with other processes, use a small message history and do not predict production capacity. No claim of a scaling speedup is made.

## Release checks still required

Docker was unavailable. The Compose YAML parsed, but the images, Nginx, PostgreSQL 16, TLS, live hosting and separate physical devices were not exercised. Real execution requires the provider described in README. Additional manual QA should cover accessibility, mobile editing, large documents, destructive actions, role transitions, snapshot restoration, shutdown under load and long-lived connections.

## Final production browser run

All five browser checkpoints passed against the optimized frontend. Both accounts registered, joined one workspace and exchanged a message. Document text matched after refresh. Both users drew and exported the board. Two Monaco editors converged and shared Python selection, with no worker URL error in this run. The member shared a snippet, the owner shared the document and board, and all three appeared in the member's chat. Both TypeScript projects also passed independent checks after formatting.

### UI refresh
Web production build, TypeScript and git diff --check passed. A React static render of each of the four preview states showed the expected content and one selected control. Browser layout and interaction checks remain pending because the local Chromium launcher lacks its executable. The build used a temporary network-interface stub for the restricted runner.

### Motion and dashboard layout
The production build and TypeScript passed with the same runner workaround. Static React checks passed for four preview modes and both dashboard layouts with a sample workspace. Browser animation timing, layout and live interaction remain unverified because the Chromium binary is missing.
