Build in sequence and verify each slice before committing.
1. Identity, dashboard, membership, expiring invitations.
2. Durable channel messaging, typing, presence, replay.
3. Yjs rich text, snapshots, exports.
4. Licensed canvas and shared objects.
5. Single file code rooms and isolated provider.
6. Integration, Redis, accessibility, load tests and release notes.
Keep the web client and Express API in npm workspaces. Use PostgreSQL as durable storage. Check the current identity and role for every write including WebSocket updates. Never run user code on application hosts. Never commit secrets. Use isolated test databases and never reset existing data. Document observed test results and outstanding blockers. Deploy only on explicit request.
