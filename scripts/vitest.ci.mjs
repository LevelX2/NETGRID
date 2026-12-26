import { packageBundle } from "./lib/ci-package-bundle.mjs";
import { globSync } from "node:fs";
import path from "node:path";
import { configDefaults, defineConfig, mergeConfig } from "vitest/config";
import { BaseSequencer } from "vitest/node";
import { inspectTest } from "./lib/root-test-files.mjs";
import { reusedTestWorkers } from "./lib/test-workers.mjs";
import { distributeTests } from "./lib/test-shards.mjs";
import timings from "./ci-test-timings.json" with { type: "json" };

// pnpm --filter runs in the package directory. Preserve its normal test
// options, including the server temp directory, web JSX and engine timeout.
const root = process.cwd();
const suite = path.basename(root);
const configs = {
  engine: () => import("../packages/engine/vitest.config.ts"),
  server: () => import("../apps/server/vitest.config.mjs"),
  web: () => import("../apps/web/vitest.config.ts"),
};
const { shortFileMs, importMs, longFilesMs } = timings[suite];
const cache = new Map();
const source = [],
  isolated = [];
const files = globSync("**/*.{test,spec}.{ts,tsx,mts,cts,js,jsx,mjs,cjs}", {
  cwd: root,
  exclude: ["node_modules/**", "dist/**", ".next/**", "coverage/**"],
});
for (const relative of files) {
  const file = relative.replaceAll("\\", "/");
  const info = inspectTest(path.resolve(root, file), cache);
  // An optimized entry cannot prove initialization order of the original ESM.
  if (file === "src/public-entry-import.test.ts" || info.source) {
    source.push(file);
  } else if (
    longFilesMs[file] >= 10000 ||
    file.includes(".native.") ||
    file.includes("-card-images.test.") ||
    file.startsWith("app/api/") ||
    info.replaces ||
    info.processState
  )
    isolated.push(file);
}

class PackageSequencer extends BaseSequencer {
  entries(specs) {
    return specs
      .map((spec) => {
        const key = path.relative(root, spec.moduleId).replaceAll("\\", "/");
        const separate = spec.project.name !== "shared";
        // The per-file Vitest log excludes imports. A shared worker pays
        // the cold start once per group, not once for every spec.
        const durationMs =
          (longFilesMs[key] ?? shortFileMs) + importMs[spec.project.name];
        return { key, spec, separate, durationMs };
      })
      .sort((a, b) => b.durationMs - a.durationMs || (a.key < b.key ? -1 : 1));
  }

  async shard(specs) {
    const { index, count } = this.ctx.config.shard;
    const selected = distributeTests(this.entries(specs), count)[index - 1];
    if (!selected?.entries.length) throw Error("ci_package_shard_empty");
    return selected.entries.map((entry) => entry.spec);
  }

  async sort(specs) {
    // Do not interleave isolated tests with a warmed-up worker.
    return this.entries(specs)
      .sort((a, b) => Number(b.separate) - Number(a.separate))
      .map((entry) => entry.spec);
  }
}

export default defineConfig(async () => {
  const base = (await configs[suite]()).default;
  const plugin = packageBundle(root, suite, cache);
  return mergeConfig(base, {
    test: {
      maxWorkers: suite === "server" ? 1 : reusedTestWorkers(),
      sequence: { sequencer: PackageSequencer },
      projects: [
        mergeConfig(base, { test: { name: "source", include: source } }),
        mergeConfig(base, {
          plugins: [plugin],
          test: { name: "isolated", include: isolated },
        }),
        mergeConfig(base, {
          plugins: [plugin],
          test: {
            name: "shared",
            isolate: false,
            exclude: [...configDefaults.exclude, ...isolated, ...source],
            setupFiles:
              suite === "server"
                ? [
                    "../../packages/ai/src/test-fixtures/shared-worker-setup.test-support.ts",
                  ]
                : [],
          },
        }),
      ],
    },
  });
});
