import { app } from "./app.js";
import { env } from "./config/env.js";
import { ensureIndexes } from "./database/mongo.js";
import { ensureFirstAdmin } from "./services/auth.service.js";

try {
  await ensureIndexes();
  await ensureFirstAdmin();
  app.listen(env.port, () => {
    console.log(`License API listening on http://127.0.0.1:${env.port}`);
  });
} catch (error) {
  console.error("Failed to start License API", error);
  process.exitCode = 1;
}
