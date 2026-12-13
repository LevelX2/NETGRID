import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const runtime = path.dirname(fileURLToPath(import.meta.url));
const modules = path.join(runtime, "plan-first");
export const planFirstSources = [
  path.join(runtime, "plan-first-live-runtime.ts"),
  ...readdirSync(modules, { recursive: true, encoding: "utf8" })
    .filter(
      (name) =>
        name.endsWith(".ts") && !/\.(test|test-support)\.ts$/.test(name),
    )
    .sort()
    .map((name) => path.join(modules, name)),
].map((file) => ({ file, source: readFileSync(file, "utf8") }));
