import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import type { CardDefinitionId } from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import { AI_HINTS_BY_CARD } from "./ai-hints";
import { deriveCardSpecAiHint } from "./card-spec-ai-hint-compiler";

const runEndBankSignals = [
  "defense.corp_run_end_counter",
  "run.corp_end_run_counter",
  "score.run_end_counter_bank",
] as const;

function source(id: CardDefinitionId) {
  const entry = listPlanningCardsWithFacts().find(
    (card) => card.facts.id === id,
  );
  if (!entry) throw new Error(`scored_counter_consumer_source_missing:${id}`);
  return entry;
}

const cases = [
  {
    id: 5,
    title: "Data Fort Remapping",
    timing: "corp_during_run",
    effectKind: "end_run",
    endsRun: true,
  },
  {
    id: 646,
    title: "Restoration Blueprint",
    timing: "corp_main",
    effectKind: "install_corp_root_from_faceup_archives",
    endsRun: false,
  },
  {
    id: 404,
    title: "Corporate Boon",
    timing: "corp_main",
    effectKind: "gain_actions",
    endsRun: false,
  },
] as const;

describe.each(["compiler", "generated authority"] as const)(
  "scored counter consumer facts: %s",
  (channel) => {
    it.each(cases)(
      "classifies $title from the actual counter consumer",
      ({ id, timing, effectKind, endsRun }) => {
        const entry = source(id);
        const scored = entry.planning.engine.scoredAgenda;
        if (scored?.kind !== "add_counters_on_score")
          throw new Error(`scored_counter_consumer_bank_missing:${id}`);

        // These are current real CardSpecs, with their actual spend effects.
        // Creating a counter bank alone does not establish a Run-End effect.
        const consumer = entry.planning.engine.abilities?.find(
          (ability) =>
            ability.kind === "activated" &&
            ability.timing === timing &&
            ability.costs.some(
              (cost) =>
                cost.kind === "source_counter" &&
                cost.source === "source" &&
                cost.counterType === scored.counterType &&
                cost.amount > 0,
            ),
        );
        expect(consumer?.effects).toContainEqual(
          expect.objectContaining({ kind: effectKind }),
        );

        const hint =
          channel === "compiler"
            ? deriveCardSpecAiHint(entry)
            : AI_HINTS_BY_CARD.get(id);
        if (!hint)
          throw new Error(`scored_counter_consumer_hint_missing:${id}`);
        expect(hint.functionSignals).toContain("score.action_counter_bank");
        expect(hint.functionSignals).toContain("score.scored_agenda_action");
        for (const signal of runEndBankSignals)
          expect(hint.functionSignals!.includes(signal), signal).toBe(endsRun);
        if (id === 404)
          expect(hint.strategySupportPairs).toContainEqual(
            expect.objectContaining({
              strategyId: "corp.action_tempo",
              evidence: expect.arrayContaining([
                "action.corp_burst",
                "score.extra_action_engine",
              ]),
            }),
          );
        if (id === 646)
          expect(
            hint.strategySupportPairs?.some(
              (support) => support.strategyId === "corp.action_tempo",
            ) ?? false,
          ).toBe(false);
      },
    );
  },
);
