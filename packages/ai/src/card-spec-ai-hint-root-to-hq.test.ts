import { expect, it } from "vitest";
import { canonicalCapabilityId } from "@netgrid/cards/planning";
import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import { AI_HINTS_BY_CARD } from "./ai-hints";
import { deriveCardSpecAiHint } from "./card-spec-ai-hint-compiler";
import { validateAiHintOntologyFields } from "./hint-ontology";
import { buildActionCardSemanticProfilesByDefinitionId } from "./actions/action-card-semantic-profiles";
const entry = listPlanningCardsWithFacts().find((e) => e.facts.id === 700)!;
function derive(credits: number) {
  const planning = {
    ...entry.planning,
    engine: {
      ...entry.planning.engine,
      successfulRunFollowups: entry.planning.engine.successfulRunFollowups!.map(
        (f) =>
          f.kind !== "corp_root_to_hq"
            ? f
            : {
                ...f,
                costs: [
                  { kind: "enter_maintenance" as const, amount: 1 as const },
                  { kind: "credit" as const, amount: credits },
                ],
              },
      ),
    },
  };
  delete planning.planningAnnotations;
  return deriveCardSpecAiHint({ ...entry, planning });
}
it.each([0, 1, 30])(
  "derives rescue purpose, exact capability and the free mechanical %s-credit price without annotations",
  (credits) => {
    const hint = derive(credits),
      rule = entry.planning.engine.successfulRunFollowups![0]!;
    expect(hint.planRoles).toContain("protect_remote");
    expect(hint.functionSignals).toContain("remote.root_to_hq_rescue");
    expect(hint.effects).toContainEqual({
      kind: "remote_protection",
      scope: "fort",
      timing: "after_successful_run",
      target: "remote.root_to_hq_rescue",
      amount: 1,
      repeatable: true,
      rootToHqRescue: {
        capabilityId: canonicalCapabilityId(700, rule.capabilityKey),
        activationCredits: credits,
        entersMaintenance: true,
        target: "other_own_agenda_or_node_in_source_root",
      },
    });
    expect(
      validateAiHintOntologyFields(hint).issues.filter(
        (i) => i.severity === "error",
      ),
    ).toEqual([]);
  },
);
it("carries the generated typed rescue into the common card semantic profile consumed by Defense", () => {
  const hint = derive(1),
    generated = AI_HINTS_BY_CARD.get(700)!;
  expect(generated.effects).toEqual(hint.effects);
  expect(generated.planRoles).toEqual(hint.planRoles);
  expect(
    buildActionCardSemanticProfilesByDefinitionId()[700]!.functionalEffects,
  ).toEqual(hint.effects);
  const invalid = structuredClone(hint);
  invalid.effects!.find(
    (e) => e.rootToHqRescue,
  )!.rootToHqRescue!.activationCredits = -1;
  expect(
    validateAiHintOntologyFields(invalid).issues.some(
      (i) => i.severity === "error",
    ),
  ).toBe(true);
});
