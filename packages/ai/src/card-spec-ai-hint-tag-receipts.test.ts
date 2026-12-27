import { expect, it } from "vitest";
import {
  canonicalCapabilityId,
  listPlanningCardsWithFacts,
} from "@netgrid/cards/planning";
import { deriveCardSpecAiHint } from "./card-spec-ai-hint-compiler";
import { AI_HINTS_BY_CARD } from "./ai-hints";
import { validateAiHintOntologyFields } from "./hint-ontology";
import { buildActionCardSemanticProfilesByDefinitionId } from "./actions/action-card-semantic-profiles";
const entries = listPlanningCardsWithFacts();
it.each([
  [0, 3],
  [2, 1],
  [7, 2],
])(
  "preserves independent price %i and tag quantity %i without annotations",
  (creditCost, tags) => {
    const source = entries.find((e) => e.facts.id === 725)!;
    const { planningAnnotations: _annotations, ...planning } = source.planning;
    const entry = {
      ...source,
      planning: {
        ...planning,
        engine: {
          ...planning.engine,
          successfulRunFollowups: planning.engine.successfulRunFollowups!.map(
            (r) =>
              r.kind === "runner_pay_or_take_tags"
                ? { ...r, creditCost: creditCost!, tags: tags! }
                : r,
          ),
        },
      },
    };
    const rule = entry.planning.engine.successfulRunFollowups!.find(
      (followup) => followup.kind === "runner_pay_or_take_tags",
    )!;
    if (rule.kind !== "runner_pay_or_take_tags")
      throw Error("fixture_rule_mismatch");
    const hint = deriveCardSpecAiHint(entry);
    expect(hint.effects).toContainEqual(
      expect.objectContaining({
        kind: "run_tax",
        scope: "fort",
        timing: "after_successful_run",
        amount: creditCost,
        payOrTakeTags: {
          capabilityId: canonicalCapabilityId(725, rule.capabilityKey),
          creditCost,
          tags,
        },
      }),
    );
    expect(
      validateAiHintOntologyFields(hint).issues.filter(
        (i) => i.severity === "error",
      ),
    ).toEqual([]);
  },
);
it.each([1, 2, 5])(
  "projects a first-receipt damage amount of %i into the shared function profile",
  (amount) => {
    const source = entries.find((e) => e.facts.id === 724)!;
    const { planningAnnotations: _annotations, ...planning } = source.planning;
    const original = planning.engine.scoredAgenda!;
    const entry = {
      ...source,
      planning: {
        ...planning,
        engine: { ...planning.engine, scoredAgenda: { ...original, amount } },
      },
    };
    const rule = entry.planning.engine.scoredAgenda!;
    if (rule.kind !== "first_runner_tag_each_turn_damage")
      throw Error("fixture_rule_mismatch");
    const hint = deriveCardSpecAiHint(entry);
    expect(hint.effects).toContainEqual(
      expect.objectContaining({
        kind: "tag_punish_payoff",
        amount,
        resource: "damage",
        timing: "persistent",
        firstTagReceiptDamage: {
          capabilityId: canonicalCapabilityId(724, rule.capabilityKey),
          damageType: "net",
        },
      }),
    );
    expect(
      validateAiHintOntologyFields(hint).issues.filter(
        (i) => i.severity === "error",
      ),
    ).toEqual([]);
  },
);
it.each([724, 725])(
  "keeps generated effects in the real semantic profile for %i",
  (id) => {
    const generated = AI_HINTS_BY_CARD.get(id)!,
      derived = deriveCardSpecAiHint(entries.find((e) => e.facts.id === id)!);
    expect(generated.effects).toEqual(derived.effects);
    expect(
      buildActionCardSemanticProfilesByDefinitionId()[id]!.functionalEffects,
    ).toEqual(derived.effects);
    const invalid = structuredClone(generated);
    const effect = invalid.effects!.find(
      (e) => e.payOrTakeTags || e.firstTagReceiptDamage,
    )!;
    if (effect.payOrTakeTags) effect.payOrTakeTags.tags = 0;
    else effect.firstTagReceiptDamage!.capabilityId = 0;
    expect(
      validateAiHintOntologyFields(invalid).issues.some(
        (i) => i.severity === "error",
      ),
    ).toBe(true);
  },
);
