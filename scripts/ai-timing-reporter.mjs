import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { aiTestPath } from "./lib/ai-shard-partition.mjs";

// The default reporter remains responsible for logs and failure diagnostics.
export class AiTimingReporter {
  onInit(ctx) {
    this.config = ctx.config;
  }

  onTestRunEnd(modules, errors, reason) {
    if (reason !== "passed" || errors.length) return;
    const { root, shard } = this.config;
    const directory = process.env.NETGRID_AI_TIMING_DIR;
    const measurements = modules.map((file) => ({
      key: aiTestPath(root, file.moduleId),
      project: file.project.name,
      ms: Math.max(1, Math.round(file.diagnostic().duration)),
    }));
    mkdirSync(directory, { recursive: true });
    writeFileSync(
      path.join(directory, "part-" + shard.index + ".json"),
      JSON.stringify({
        runId: Number(process.env.GITHUB_RUN_ID),
        commit: process.env.GITHUB_SHA,
        shard,
        measurements,
      }),
    );
  }
}
