import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { createVitest } from "vitest/node";

import timings from "./ci-test-timings.json" with { type: "json" };

const repo = path.resolve(import.meta.dirname, "..");
const workflow = readFileSync(
  path.join(repo, ".github/workflows/ci.yml"),
  "utf8",
).replaceAll("\r\n", "\n");

test("both image jobs run independently and gate comparison and signing", () => {
  const job = (name) => {
    const section = workflow.split("\n  " + name + ":\n")[1];
    assert.ok(section, name);
    return section.split(/\n  [\w-]+:\n/)[0];
  };
  const game = job("game-images");
  const production = job("production-images");
  const gate = job("static-and-contracts");
  for (const name of ["game-images", "production-images"]) {
    assert.doesNotMatch(job(name), /\n    needs:/);
    assert.ok(job(name).includes("!/data/scenarios/ai-decision-checkpoints/"));
    for (const dependent of [gate, job("regression-comparison")])
      assert.ok(
        dependent
          .match(/needs: \[([^\]]+)\]/)[1]
          .split(", ")
          .includes(name),
      );
    assert.ok(
      gate.includes('test "${{ needs.' + name + '.result }}" = success'),
    );
  }
  assert.ok(
    job("update-packages").includes(
      "needs: [static-and-contracts, tests, regression-comparison, linux]",
    ),
  );
  assert.ok(game.includes("/data/card-assets/set-covers/art/*.png"));
  assert.ok(
    game.includes("pnpm test:display-assets && pnpm test:asset-delivery"),
  );
  assert.ok(game.includes("pnpm check:display-assets"));
  assert.ok(production.includes("fetch-depth: 2"));
  assert.ok(
    production.includes("scripts/lib/card-production-bindings.test.mjs"),
  );
  assert.ok(
    production.includes(
      "inputs.verify_production || github.event_name == 'pull_request'",
    ),
  );
  assert.ok(production.includes("git diff --quiet --no-renames HEAD^1 HEAD"));
  assert.ok(production.includes("--kind production"));
  // Keep the PR diff filter ahead of any restore. A hit can only supply
  // ZIP inputs, never the downloaded index or the verified output tree.
  const plan = production.indexOf("git diff --quiet");
  const restore = production.indexOf("uses: actions/cache/restore@v4");
  const verify = production.indexOf("--kind production");
  const save = production.indexOf("uses: actions/cache/save@v4");
  assert.ok(plan < restore && restore < verify && verify < save);
  assert.ok(production.includes("production.indexSha256"));
  assert.equal(
    production.split("steps.production-plan.outputs.index_sha256 != ''").length,
    3,
  );
  assert.ok(
    production.includes("steps.production-cache.outputs.cache-primary-key"),
  );
  assert.ok(
    production.includes(
      "github.ref == 'refs/heads/main' && github.ref_protected",
    ),
  );
  assert.ok(
    production.includes("steps.production-verify.outputs.cacheable == 'true'"),
  );
  assert.ok(
    production.includes("steps.production-cache.outputs.cache-hit != 'true'"),
  );
  assert.doesNotMatch(production, /restore-keys:/);
  const paths = production
    .split("\n")
    .filter(
      (line) =>
        line.includes("runner.temp") && line.includes("netgrid-production"),
    );
  assert.equal(paths.length, 4);
  for (const entry of paths)
    assert.match(entry, /\/packages\/\*\.zip(?:\.etag)?$/);
  const linux = job("linux");
  const shared = readFileSync(
    path.join(repo, ".github/actions/game-assets/action.yml"),
    "utf8",
  );
  for (const section of [shared, game, production, linux]) {
    const tokenSteps = section
      .split(/\n +- (?:name|uses): /)
      .filter((step) => step.includes("NETGRID_ASSET_METADATA_TOKEN"));
    assert.equal(tokenSteps.length, 1);
    assert.ok(
      tokenSteps[0].includes(
        "NETGRID_ASSET_METADATA_TOKEN: ${{ github.token }}",
      ),
    );
    assert.match(tokenSteps[0], /ci-asset-metadata\.mjs"? (delivery|index) /);
    assert.doesNotMatch(
      tokenSteps[0],
      /pnpm (install|build|smoke)|runtime\.mjs/,
    );
  }
  const releaseCondition = linux.match(/\n    if: (.+)/)[1];
  assert.ok(game.includes(releaseCondition));
  assert.ok(game.includes("steps.game-assets.outputs.cached-index != 'false'"));
  assert.ok(
    game.includes(
      'node scripts/ci-asset-metadata.mjs index --root "$GITHUB_WORKSPACE"',
    ),
  );
  assert.ok(
    linux.includes(
      'if [[ "$GAME_CACHE_HIT" == true || -e "$index" || -L "$index" ]]',
    ),
  );
  assert.ok(linux.includes('args=(--index "$index")'));
  assert.ok(
    linux.includes(
      'node "$GITHUB_WORKSPACE/scripts/ci-asset-metadata.mjs" index --root "$PWD" --out "$work/game-index" "${args[@]}"',
    ),
  );
});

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
      const byFile = (name) =>
        specs.find((s) => s.moduleId.endsWith("/" + name)).project;
      const examples = {
        server: ["account-decks-startup.test.ts", "web-update.test.ts"],
        engine: ["dummy-plug.test.ts", "rip-invalidator.native.test.ts"],
        web: [
          "dummy-plug-chronicle.test.tsx",
          "next-big-contract.native.test.ts",
        ],
      };
      const [mocked, plain] = examples[suite];
      assert.equal(byFile(mocked).name, "source");
      assert.equal(byFile(plain).name, "isolated");
      if (suite === "engine") {
        for (const hostTest of [
          "game/legal-action-hosts.test.ts",
          "game/apply/apply-action-hosts.test.ts",
          "game/damage/damage-core.test.ts",
          "game/engine-runtime-internal/runtime-domains.test.ts",
          "game/run/successful-run-interventions.test.ts",
        ])
          assert.equal(byFile(hostTest).name, "isolated", hostTest);
        assert.equal(
          byFile("randomized-trace-bid-selection.test.ts").name,
          "shared",
        );
        assert.equal(byFile("public-entry-import.test.ts").name, "source");
        assert.equal(byFile("src/game/player-offer.test.ts").name, "source");
      }
      const pluginFor = (project) =>
        project.vite.config.plugins.find(
          (plugin) => plugin.name === "netgrid-ci-package-bundle",
        );
      assert.equal(pluginFor(byFile(mocked)), undefined);
      if (suite === "web") {
        const portal = byFile("incident-log-presentation.test.tsx");
        assert.equal(portal.name, "isolated");
        assert.ok(pluginFor(portal));
        assert.equal(
          byFile("corp-hand-discard-presentation.test.tsx").name,
          "source",
        );
        assert.equal(
          byFile("chronicle-rd-agenda-tooltip.test.tsx").name,
          "source",
        );
        assert.ok(
          workflow.includes(
            "matrix.suite == 'web' && '!/data/scenarios/ai-decision-checkpoints/' || ''",
          ),
        );
      }
      const bundle = pluginFor(shared[0].project);
      const publicId = bundle.resolveId("@netgrid/engine");
      assert.ok(publicId);
      assert.equal(
        pluginFor(byFile(plain)).resolveId("@netgrid/engine"),
        publicId,
      );
      const fixture = path.join(
        repo,
        "packages/engine/src/test-fixtures/mechanic-smoke-fixtures.ts",
      );
      assert.equal(bundle.resolveId("../index", fixture), publicId);
      assert.equal(
        bundle.resolveId("./mechanic-smoke-fixtures", fixture),
        undefined,
      );
      if (suite === "server") {
        const reset = path.join(
          repo,
          "packages/ai/src/test-fixtures/shared-worker-setup.test-support.ts",
        );
        assert.ok(
          bundle.resolveId("../plans/resident-plan-portfolio-memory", reset),
        );
      }
      const { shortFileMs, importMs, longFilesMs } = timings[suite];
      const weights = sequencer.entries(specs);
      for (const { key, spec, durationMs } of weights) {
        assert.equal(
          durationMs,
          (longFilesMs[key] ?? shortFileMs) + importMs[spec.project.name],
        );
        assert.ok(Number.isSafeInteger(durationMs) && durationMs > 0);
      }
      const loads = [];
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
        loads.push(
          sequencer
            .entries(part)
            .reduce((sum, entry) => sum + entry.durationMs, 0),
        );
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
      assert.ok(
        Math.max(...loads) - Math.min(...loads) <= weights[0].durationMs,
      );
      t.diagnostic(
        suite +
          ": " +
          specs.length +
          " files (" +
          shared.length +
          " shared), shards " +
          sizes.join(", ") +
          "; estimated weights in seconds: " +
          loads.map((ms) => (ms / 1000).toFixed(2)).join(", "),
      );
    },
  );
}
