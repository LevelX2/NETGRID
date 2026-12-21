import { spawnSync } from "node:child_process";
import { developmentPaths } from "./netgrid-work.mjs";
import { tempEnvironment } from "./lib/job-environment.mjs";

const pnpm = process.env.npm_execpath;
if (!pnpm) throw new Error("Run the workspace build with pnpm build.");

const paths = developmentPaths();
const result = spawnSync(
  process.execPath,
  [pnpm, "-r", "--if-present", "build", ...process.argv.slice(2)],
  {
    stdio: "inherit",
    env: paths
      ? {
          ...process.env,
          ...tempEnvironment(paths.temp),
          NODE_COMPILE_CACHE: paths.compile,
        }
      : process.env,
  },
);
if (result.error) throw result.error;
if (result.signal) throw new Error("Build interrupted by " + result.signal);
process.exitCode = result.status;
