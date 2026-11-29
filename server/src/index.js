import { env } from "./config/env.js";
import { connectDatabase } from "./config/db.js";
import { createApp } from "./app.js";

const app = createApp();

connectDatabase()
  .then(() => {
    app.listen(env.port, () => {
      console.log(`Server running at ${env.appUrl}`);
    });
  })
  .catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });
