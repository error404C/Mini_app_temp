import app from "./app";
import { logger } from "./lib/logger";
import { startBot } from "./bot";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
  // Only start the Telegram bot on the designated primary port (3001).
  // The secondary artifact server runs on 8080 and must not also poll the bot,
  // otherwise Telegram returns a 409 Conflict.
  if (port === 3001) {
    startBot();
  } else {
    logger.info({ port }, "Bot polling skipped on secondary server");
  }
});
