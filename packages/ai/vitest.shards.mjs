import { AiTimingReporter } from "../../scripts/ai-timing-reporter.mjs";
import path from "node:path";
import AiTestSequencer from "../../scripts/ai-test-sequencer.mjs";
import { readFileSync } from "node:fs";
import { configDefaults, defineConfig } from "vitest/config";
import { splitSharedAiTests } from "../../scripts/lib/ai-shared-tests.mjs";

const { bundled, aliases, reuseWorkers } = JSON.parse(
  readFileSync(process.env.NETGRID_AI_TEST_MANIFEST, "utf8"),
);
const { isolated, shared } = splitSharedAiTests(bundled, reuseWorkers);
const plugins = [
  {
    name: "netgrid-ai-test-imports",
    enforce: "pre",
    resolveId(id, importer) {
      if (id.startsWith("@netgrid/")) return aliases[id];
      if (!importer || !id.startsWith(".")) return;
      const base = path
        .resolve(path.dirname(importer), id)
        .replaceAll("\\", "/")
        .replace(/\.[jt]s$/, "");
      return aliases[base + ".ts"] ?? aliases[base + "/index.ts"];
    },
  },
];
export default defineConfig({
  test: {
    ...(process.env.NETGRID_AI_TIMING_DIR
      ? { reporters: ["default", new AiTimingReporter()] }
      : {}),
    sequence: { sequencer: AiTestSequencer },
    projects: [
      {
        test: {
          name: "source",
          exclude: [...configDefaults.exclude, ...bundled],
        },
      },
      { test: { name: "bundled", include: isolated }, plugins },
      ...(shared.length > 0
        ? [
            {
              test: {
                name: "shared",
                include: shared,
                isolate: false,
                setupFiles: [
                  "src/test-fixtures/shared-worker-setup.test-support.ts",
                ],
              },
              plugins,
            },
          ]
        : []),
    ],
  },
});
