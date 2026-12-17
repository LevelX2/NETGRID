import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import { describe, expect, it } from "vitest";
import { deriveCardSpecAiHint } from "../card-spec-ai-hint-compiler";

describe("Voicemail printed ability hints", () => {
  it("distinguishes paid random redirect and paid ETR from unconditional ETR", () => {
    const card = listPlanningCardsWithFacts().find(
      (entry) => entry.facts.id === 1024,
    );
    expect(card).toBeDefined();
    const hint = deriveCardSpecAiHint(card!);
    expect(hint.functionSignals).toEqual(
      expect.arrayContaining([
        "corp_ice.conditional_end_run",
        "run.corp_redirect",
        "risk.random_outcome",
      ]),
    );
    expect(hint.effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "future_run_effect",
          target: "run.corp_redirect",
          amount: 1,
        }),
        expect.objectContaining({
          kind: "etr",
          target: "corp_ice.conditional_end_run",
          amount: 1,
        }),
        expect.objectContaining({ kind: "etr", target: "corp_ice.end_run" }),
      ]),
    );
    expect(
      hint.effects?.filter((e) => e.target === "corp_ice.end_run"),
    ).toEqual([expect.not.objectContaining({ amount: expect.any(Number) })]);
  });
});
