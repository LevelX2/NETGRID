import { readFileSync } from "node:fs";
import { BaseSequencer } from "vitest/node";
import { aiTestPath, partitionAiTests } from "./lib/ai-shard-partition.mjs";
import { orderAiTests } from "./lib/ai-shared-tests.mjs";

export default class AiTestSequencer extends BaseSequencer {
  async sort(specs) {
    if (!specs.some((spec) => spec.project.name === "shared"))
      return super.sort(specs);
    const { root } = this.ctx.config;
    return orderAiTests(
      specs.map((spec) => ({
        key: aiTestPath(root, spec.moduleId),
        shared: spec.project.name === "shared",
        value: spec,
      })),
    ).map((entry) => entry.value);
  }

  async shard(specs) {
    const { shard, root } = this.ctx.config;
    // Keep the existing local three-shard selection unchanged.
    if (shard.count !== 5) return super.shard(specs);
    if (
      !Number.isSafeInteger(shard.index) ||
      shard.index < 1 ||
      shard.index > shard.count
    )
      throw new Error("ai_shard_index_invalid");
    const timings = JSON.parse(
      readFileSync(new URL("./ai-test-timings.json", import.meta.url), "utf8"),
    );
    const plan = partitionAiTests(
      specs.map((spec) => ({
        key: aiTestPath(root, spec.moduleId),
        value: spec,
      })),
      shard.count,
      timings,
    );
    const selected = plan.shards[shard.index - 1];
    this.ctx.logger.log(
      `AI runtime partition ${shard.index}/${shard.count}: ${selected.entries.length} files, ` +
        `${(selected.durationMs / 1000).toFixed(1)}s estimated file time, ` +
        `${plan.estimatedFiles.length} new files estimated from the measured median (CI ${timings.source.runId}).`,
    );
    return selected.entries.map((entry) => entry.value);
  }
}
