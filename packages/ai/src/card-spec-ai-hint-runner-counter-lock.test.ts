import type { CardDefinitionId } from "@netgrid/shared";
import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import { describe, expect, it } from "vitest";
import { AI_HINTS_BY_CARD } from "./ai-hints";
import { deriveCardSpecAiHint } from "./card-spec-ai-hint-compiler";
import { buildCorpIceCardFacts } from "./runtime/corp-ice-placement/corp-ice-placement";

const entries = listPlanningCardsWithFacts();
function entry(id: CardDefinitionId) {
  const e = entries.find((c) => c.facts.id === id);
  if (!e) throw Error(`counter_lock_test_missing_card:${id}`);
  return e;
}
function mechanical(id: CardDefinitionId) {
  const e = entry(id),
    planning = { ...e.planning };
  delete planning.planningAnnotations;
  return deriveCardSpecAiHint({ ...e, planning });
}
function hints(id: CardDefinitionId) {
  const generated = AI_HINTS_BY_CARD.get(id);
  if (!generated) throw Error(`counter_lock_test_missing_hint:${id}`);
  return [mechanical(id), generated];
}

describe("typed runner-counter and run-duration lock projections", () => {
  it.each([
    [448, "tags", 1, 1],
    [115, "credits", 1, 4],
    [566, undefined, undefined, 2],
  ] as const)(
    "does not invent damage or run-end counters for %s",
    (id, resource, amount, removal) => {
      for (const h of hints(id)) {
        expect(h.functionSignals).not.toContain(
          "damage.corp_persistent_damage_counter",
        );
        expect(h.functionSignals).not.toContain("defense.corp_run_end_counter");
        expect(h.tacticSignals ?? []).not.toContain(
          "damage.corp_persistent_damage_counter",
        );
        expect(h.tacticSignals ?? []).not.toContain(
          "defense.corp_run_end_counter",
        );
        expect(h.requiredMechanics).not.toContain("run_start_counter_damage");
        expect(h.requiredMechanics).toEqual(
          expect.arrayContaining(["runner_counter", "runner_counter_removal"]),
        );
        if (resource)
          expect(h.effects).toContainEqual(
            expect.objectContaining({
              kind: "persistent_counter_effect",
              timing: "start_of_turn",
              resource,
              amount,
            }),
          );
        expect(h.effects).toContainEqual(
          expect.objectContaining({
            kind: "persistent_counter_effect",
            timing: "action",
            resource: "counters",
            amount: 1,
            counterRemoval: {
              counterType: expect.any(String), credits: removal, clicks: 1, amount: 1,
            },
            target: expect.stringContaining(`remove_for_${removal}_credits`),
          }),
        );
      }
    },
  );
  it.each([
    [9, "net_damage", 2],
    [439, "net_damage", 2],
    [467, "brain_damage", 1],
  ] as const)(
    "keeps the actual run-start damage of %s without adding an ETR",
    (id, resource, amount) => {
      for (const h of hints(id)) {
        expect(h.functionSignals).toContain(
          "damage.corp_persistent_damage_counter",
        );
        expect(h.tacticSignals).toContain(
          "damage.corp_persistent_damage_counter",
        );
        expect(h.functionSignals).not.toContain("defense.corp_run_end_counter");
        expect(h.requiredMechanics).toContain("run_start_counter_damage");
        expect(h.effects).toContainEqual(
          expect.objectContaining({
            kind: "persistent_counter_effect",
            timing: "start_of_run",
            resource,
            amount,
            repeatable: true,
          }),
        );
      }
      const facts = buildCorpIceCardFacts({
        instanceId: "counter-ice",
        known: true,
        type: "ice",
        definitionId: id,
      });
      expect(facts).toMatchObject({
        damage: true,
        persistentDamageCounter: true,
      });
    },
  );
  it.each([
    [5, "corp_during_run", "end_run", true],
    [404, "corp_main", "gain_actions", false],
    [646, "corp_main", "install_corp_root_from_faceup_archives", false],
  ] as const)(
    "projects scored counters from their actual consumer in %s",
    (id, timing, effectKind, endsRun) => {
      const engine = entry(id).planning.engine;
      const scored = engine.scoredAgenda;
      if (scored?.kind !== "add_counters_on_score")
        throw Error(`counter_lock_test_missing_scored_bank:${id}`);
      const consumer = engine.abilities?.find(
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
      // Both channels must retain the real bank while distinguishing its
      // spend effect. Mechanical derivation has no planning annotations.
      for (const h of hints(id)) {
        expect(h.functionSignals).toEqual(
          expect.arrayContaining([
            "score.action_counter_bank",
            "score.scored_agenda_action",
          ]),
        );
        for (const signal of [
          "defense.corp_run_end_counter",
          "run.corp_end_run_counter",
          "score.run_end_counter_bank",
        ])
          expect(h.functionSignals?.includes(signal), signal).toBe(endsRun);
      }
      // Strategy annotations are deliberately absent from mechanical(id).
      // The generated authority must still bind the real action payoff.
      const generated = AI_HINTS_BY_CARD.get(id)!;
      if (id === 404)
        expect(generated.strategySupportPairs).toContainEqual(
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
          generated.strategySupportPairs?.some(
            (support) => support.strategyId === "corp.action_tempo",
          ) ?? false,
        ).toBe(false);
    },
  );
  it("feeds the genuine non-damaging Raven counter to the existing defense fact consumer", () => {
    const facts = buildCorpIceCardFacts({
      instanceId: "raven",
      known: true,
      type: "ice",
      definitionId: 448,
    });
    expect(facts).toMatchObject({
      damage: false,
      persistentDamageCounter: false,
      tagTrace: true,
      runLock: false,
    });
  });
  it("projects the printed run-duration jack-out prohibition without annotations", () => {
    for (const h of hints(463)) {
      expect(h.functionSignals).toEqual(
        expect.arrayContaining(["corp_ice.jack_out_lock", "run.lock"]),
      );
      expect(h.tacticSignals).toEqual(
        expect.arrayContaining(["corp_ice.jack_out_lock", "run.lock"]),
      );
      expect(h.effects).toContainEqual({
        kind: "run_lock",
        scope: "run_path",
        timing: "encounter",
        target: "corp_ice.jack_out_lock",
        finite: true,
      });
    }
    expect(
      buildCorpIceCardFacts({
        instanceId: "jack",
        known: true,
        type: "ice",
        definitionId: 463,
      }).runLock,
    ).toBe(true);
    for (const id of [461, 448]) {
      expect(
        (mechanical(id).effects ?? []).some((e) => e.kind === "run_lock"),
      ).toBe(false);
      expect(mechanical(id).functionSignals).not.toContain(
        "corp_ice.jack_out_lock",
      );
    }
    expect(mechanical(433).functionSignals).not.toContain(
      "corp_ice.jack_out_lock",
    );
  });
  it("derives counter semantics from typed effects when the supported card identity changes", () => {
    const e = entry(448),
      planning = { ...e.planning };
    delete planning.planningAnnotations;
    const renamed = deriveCardSpecAiHint({
      ...e,
      facts: {
        ...e.facts,
        id: entry(461).facts.id,
      },
      planning,
    });
    expect(renamed.functionSignals).not.toContain(
      "damage.corp_persistent_damage_counter",
    );
    expect(renamed.functionSignals).not.toContain(
      "defense.corp_run_end_counter",
    );
    expect(renamed.effects).toContainEqual(
      expect.objectContaining({
        kind: "persistent_counter_effect",
        resource: "tags",
        timing: "start_of_turn",
        amount: 1,
      }),
    );
  });
});
