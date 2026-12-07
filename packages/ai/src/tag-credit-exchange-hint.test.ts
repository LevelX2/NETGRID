import { expect, it } from "vitest";
import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import { deriveCardSpecAiHint } from "./card-spec-ai-hint-compiler";
it.each([
  [1, 4],
  [2, 7],
] as const)(
  "keeps receipt amount %i and credit amount %i independently in functional hints",
  (tags, credits) => {
    const base = listPlanningCardsWithFacts().find((c) => c.facts.id === 734)!;
    const entry = {
      ...base,
      planning: {
        ...base.planning,
        engine: {
          ...base.planning.engine,
          successfulRunFollowups:
            base.planning.engine.successfulRunFollowups!.map((r) =>
              r.kind === "optional_tags_for_credits"
                ? { ...r, tagAmount: tags, creditAmount: credits }
                : r,
            ),
        },
      },
    };
    const hint = deriveCardSpecAiHint(entry),
      effect = hint.effects?.find((e) => e.tagCreditExchange);
    expect(effect).toMatchObject({
      kind: "economy",
      scope: "runner",
      timing: "after_successful_run",
      amount: credits,
      target: "run.tag_credit_exchange",
      tagCreditExchange: {
        tagAmount: tags,
        creditAmount: credits,
        timing: "first_successful_run_of_own_turn",
      },
    });
    expect(hint.costProfile).toEqual({ clicks: 1, credits: 2 });
    expect(hint.functionSignals).toContain("economy.successful_run_credit");
  },
);
