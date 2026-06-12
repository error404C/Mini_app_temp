---
name: Bot crash fixes
description: Two production crashes found and fixed in the Telegram bot
---

## Photo path crash
**Rule:** In production, esbuild bundles to `artifacts/api-server/dist/index.mjs`, so `__dirname` = `<cwd>/artifacts/api-server/dist`. Photo must be resolved with `resolve(__dirname, "../start-photo.jpg")` (one level up), NOT `../../`.
**Why:** `../../` goes up two levels to `artifacts/start-photo.jpg` which doesn't exist in production, causing ENOENT crash.
**How to apply:** Always use `existsSync` before `createReadStream`. Attach `.on("error", ...)` listener to stream to prevent unhandled error event crash.

## 409 Conflict on restart
**Rule:** When both dev and prod run the same bot token simultaneously, Telegram returns 409. Fix: implement retry loop with backoff in `startBot()` — wait 5–30s and retry on 409.
**Why:** Dev workflow and prod VM both long-poll the same BOT_TOKEN.
**How to apply:** Never throw on 409 in startBot. Use progressive backoff retry.

## Global safety net
**Rule:** Always register `process.on("uncaughtException")` and `process.on("unhandledRejection")` in the bot entry point.
**Why:** Stream errors, Telegram API errors, and DB errors can surface as unhandled rejections and kill the process.
