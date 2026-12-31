import { expect, it, vi } from "vitest";
vi.mock("../card-implementations/registry", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../card-implementations/registry")>();
  return {
    ...original,
    CARD_IMPLEMENTATIONS: original.CARD_IMPLEMENTATIONS.map((i) => {
      if (
        i.virusCounter?.continuousEffect?.kind !==
        "corp_hand_size_reduce_per_two_counters"
      )
        return i;
      const { addOnSuccessfulRun: _missing, ...virusCounter } = i.virusCounter;
      return { ...i, virusCounter };
    }),
  };
});
import { createGame } from "../index";
import { maxHandSize } from "./effective-values";
it("loads malformed synthetic metadata but diagnoses missing hand-size scope when actually read, even at zero", () => {
  const s = createGame({
    matchId: "missing-scope",
    seed: "missing-scope",
    setupMode: "completed",
  });
  for (const n of [0, 2]) {
    s.purgeableRunnerVirusCounters = { corp: { gremlin: n } };
    expect(() => maxHandSize(s, "runner")).not.toThrow();
    expect(() => maxHandSize(s, "corp")).toThrow(
      "Virus-Handkartenlimit-Effekt hat keinen Counter-Scope.",
    );
  }
});
