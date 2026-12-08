import EmbeddedPostgres from "embedded-postgres";
import path from "node:path";
import fs from "node:fs";

async function main() {
  const dataDir = path.resolve(process.cwd(), ".pgdata");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const pg = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: "wf08_admin",
    password: "wf08_secure_password",
    port: 5432,
    persistent: true,
    onLog: (msg) => {
      if (process.env.DEBUG_PG === "true") {
        console.log("[pg]", msg);
      }
    },
  });

  const isInit = fs.existsSync(path.join(dataDir, "PG_VERSION"));
  if (!isInit) {
    console.log("Initializing local PostgreSQL cluster in .pgdata ...");
    await pg.initialise();
  }

  console.log("Starting local PostgreSQL on port 5432...");
  await pg.start();

  try {
    await pg.createDatabase("wf08_recruitment");
    console.log("Created database wf08_recruitment.");
  } catch {
    // Database already exists on persistent cluster
  }

  console.log("Local PostgreSQL is ready at postgresql://wf08_admin:wf08_secure_password@localhost:5432/wf08_recruitment");

  // Keep daemon alive until SIGINT/SIGTERM
  const keepAlive = setInterval(() => {}, 60_000);

  const shutdown = async () => {
    clearInterval(keepAlive);
    console.log("Stopping local PostgreSQL...");
    await pg.stop();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("Failed to start local PostgreSQL:", err);
  process.exit(1);
});
