import path from "node:path";
import AiTestSequencer from "../../scripts/ai-test-sequencer.mjs";
import { readFileSync } from "node:fs";
import { configDefaults, defineConfig } from "vitest/config";

const { bundled, aliases } = JSON.parse(
  readFileSync(process.env.NETGRID_AI_TEST_MANIFEST, "utf8"),
);
export default defineConfig({
  test: {
    sequence: { sequencer: AiTestSequencer },
    projects: [
      {
        test: {
          name: "source",
          exclude: [...configDefaults.exclude, ...bundled],
        },
      },
      {
        test: { name: "bundled", include: bundled },
        plugins: [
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
        ],
      },
    ],
  },
});
