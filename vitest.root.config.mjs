import { globSync } from "node:fs";
import path from "node:path";
import { configDefaults, defineConfig } from "vitest/config";
import { needsOwnWorker } from "./scripts/lib/root-test-files.mjs";
import { reusedTestWorkers } from "./scripts/lib/test-workers.mjs";
import RootTestSequencer from "./scripts/root-test-sequencer.mjs";

const root = import.meta.dirname;
// Only the CI runner is reserved for this suite. Local runs stay isolated.
const reuseWorkers = process.env.CI === "true";
const include = ["tests/**/*.{test,spec}.?(c|m)[jt]s?(x)"];
const exclude = [...configDefaults.exclude, "tests/e2e/**"];
const cache = new Map();
const isolated = reuseWorkers
  ? globSync("tests/**/*.{test,spec}.{ts,tsx,mts,cts,js,jsx,mjs,cjs}", {
      cwd: root,
      exclude: (name) => name === "e2e",
    })
      .map((file) => file.replaceAll("\\", "/"))
      .filter(
        (file) =>
          file.includes("/random-play/") ||
          needsOwnWorker(path.join(root, file), cache),
      )
  : [];

export default defineConfig({
  test: {
    maxWorkers: reuseWorkers ? reusedTestWorkers() : 1,
    sequence: reuseWorkers ? { sequencer: RootTestSequencer } : {},
    projects: reuseWorkers
      ? [
          {
            test: {
              name: "isolated",
              include: isolated,
              exclude,
              testTimeout: 20_000,
            },
          },
          {
            test: {
              name: "shared",
              include,
              exclude: [...exclude, ...isolated],
              isolate: false,
              // Parallel workers slow each other down on shared cores.
              testTimeout: 20_000,
              setupFiles: [
                "packages/ai/src/test-fixtures/shared-worker-setup.test-support.ts",
              ],
            },
          },
        ]
      : [{ test: { name: "root", include, exclude } }],
  },
});
