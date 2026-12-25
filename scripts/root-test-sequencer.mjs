import { statSync } from "node:fs";
import { BaseSequencer } from "vitest/node";

// Isolated files first: Vitest keeps a worker only while the next queued file
// can reuse it. The random games take by far the longest and start at once.
export default class RootTestSequencer extends BaseSequencer {
  async sort(specs) {
    const rank = (spec) =>
      spec.moduleId.includes("/random-play/")
        ? 0
        : spec.project.name === "shared"
          ? 2
          : 1;
    const size = new Map(
      specs.map((spec) => [spec, statSync(spec.moduleId).size]),
    );
    return [...specs].sort(
      (a, b) =>
        rank(a) - rank(b) ||
        size.get(b) - size.get(a) ||
        (a.moduleId < b.moduleId ? -1 : 1),
    );
  }
}
