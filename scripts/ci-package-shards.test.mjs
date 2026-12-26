import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { createVitest } from "vitest/node";

const repo = path.resolve(import.meta.dirname, "..");
const workflow = readFileSync(
  path.join(repo, ".github/workflows/ci.yml"),
  "utf8",
);

for (const [directory, count] of [
  ["packages/engine", 3],
  ["apps/server", 2],
  ["apps/web", 2],
]) {
  test(
    directory + " CI shards partition the normal Vitest discovery exactly once",
    async (t) => {
      const root = path.join(repo, directory);
      const suite = path.basename(root);
      const previous = process.cwd();
      process.chdir(root);
      t.after(() => process.chdir(previous));
      async function discover(config) {
        const ctx = await createVitest(
          "test",
          { root, config, watch: false },
          { logLevel: "silent" },
        );
        t.after(() => ctx.close());
        return { ctx, specs: await ctx.globTestSpecifications([]) };
      }
      const normal = await discover(undefined);
      const { ctx, specs } = await discover(
        path.join(repo, "scripts/vitest.ci.mjs"),
      );
      const ids = (specs) => specs.map((s) => s.moduleId).sort();
      assert.deepEqual(ids(specs), ids(normal.specs));
      const sequencer = new ctx.config.sequence.sequencer(ctx);
      const shared = specs.filter((s) => s.project.name === "shared");
      assert.ok(shared.length && shared.length < specs.length);
      assert.ok(shared.every((s) => s.project.config.isolate === false));
      assert.ok(
        specs
          .filter((s) => s.project.name !== "shared")
          .every((s) => s.project.config.isolate),
      );
      for (const spec of specs) {
        assert.equal(
          spec.project.config.testTimeout,
          normal.specs[0].project.config.testTimeout,
        );
      }
      if (suite === "server") {
        assert.equal(ctx.config.maxWorkers, 1);
        assert.equal(
          specs.find((s) => s.moduleId.endsWith("/multiplayer.test.ts")).project
            .name,
          "isolated",
        );
        assert.ok(
          shared.every((s) =>
            s.project.config.setupFiles.some((f) =>
              f.endsWith("shared-worker-setup.test-support.ts"),
            ),
          ),
        );
      }
      const selected = [],
        sizes = [];
      for (let index = 1; index <= count; index++) {
        ctx.config.shard = { index, count };
        const part = await sequencer.shard(specs);
        assert.ok(part.length);
        assert.deepEqual(
          ids(part),
          ids(await sequencer.shard([...specs].reverse())),
        );
        const ordered = await sequencer.sort(part);
        assert.deepEqual(ids(ordered), ids(part));
        const first = ordered.findIndex((s) => s.project.name === "shared");
        if (first !== -1)
          assert.ok(
            ordered.slice(first).every((s) => s.project.name === "shared"),
          );
        selected.push(...ordered);
        sizes.push(part.length);
        const cmd =
          "pnpm --filter @netgrid/" +
          suite +
          " --fail-if-no-match exec vitest run --config ../../scripts/vitest.ci.mjs --shard=" +
          index +
          "/" +
          count;
        assert.equal(workflow.split(cmd).length, 2);
      }
      assert.deepEqual(ids(selected), ids(normal.specs));
      assert.equal(new Set(ids(selected)).size, selected.length);
      t.diagnostic(
        suite +
          ": " +
          specs.length +
          " files (" +
          shared.length +
          " shared), shards " +
          sizes.join(", "),
      );
    },
  );
}
