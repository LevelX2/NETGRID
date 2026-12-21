// Preload only in the isolated selfplay:server process, before loading tsx.
import { createServer } from "node:net";
import { isMainThread } from "node:worker_threads";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { createJobDirectory } from "./netgrid-work.mjs";
import { configureSelfplay } from "./lib/job-environment.mjs";

if (isMainThread) {
  if (
    path.resolve(process.argv[1] ?? "") !==
      fileURLToPath(new URL("../apps/server/src/index.ts", import.meta.url)) ||
    process.argv.length !== 2
  )
    throw Error("NETGRID_SELFPLAY_ENTRY_INVALID");
  const host = "127.0.0.1";
  const socket = createServer();
  const port = await new Promise((resolve, reject) => {
    socket.once("error", reject);
    socket.listen(0, host, () => {
      const { port } = socket.address();
      socket.close(() => resolve(port));
    });
  });
  if (port === 3100 || port === 8787)
    throw Error("NETGRID_SELFPLAY_RESERVED_PORT");
  const root = createJobDirectory("Selfplay");
  configureSelfplay(process.env, root, port);
  console.log(
    JSON.stringify({
      selfplayRoot: root,
      url: process.env.NETGRID_SERVER_BASE_URL,
      database: process.env.NETGRID_SQLITE_STORAGE_PATH,
      pid: process.pid,
    }),
  );
}
