import { expect, it } from "vitest";
import {
  canonicalCapabilityId,
  listPlanningCardsWithFacts,
} from "@netgrid/cards/planning";
import { AI_HINTS_BY_CARD } from "./ai-hints";
import { deriveCardSpecAiHint } from "./card-spec-ai-hint-compiler";
import { validateAiHintOntologyFields } from "./hint-ontology";
import { buildActionCardSemanticProfilesByDefinitionId } from "./actions/action-card-semantic-profiles";
const entry = listPlanningCardsWithFacts().find((e) => e.facts.id === 1234)!;
it.each([1, 2, 4])(
  "carries maximum %s and persistent upgrade protection through hints and semantics",
  (maximum) => {
    const planning = {
      ...entry.planning,
      engine: {
        ...entry.planning.engine,
        successfulRunFollowups:
          entry.planning.engine.successfulRunFollowups!.map((f) =>
            f.kind === "corp_stored_access_limit" ? { ...f, maximum } : f,
          ),
      },
    };
    delete planning.planningAnnotations;
    const hint = deriveCardSpecAiHint({ ...entry, planning });
    expect(hint.requiredMechanics).toEqual(
      expect.arrayContaining([
        "stored_access_limit",
        "protect_other_upgrades",
        "successful_run_trigger",
      ]),
    );
    expect(hint.functionSignals).not.toContain("risk.self_trash");
    expect(hint.riskTags).not.toContain("self_trash");
    const rule = entry.planning.engine.successfulRunFollowups!.find(
      (followup) => followup.kind === "corp_stored_access_limit",
    )!;
    expect(hint.effects).toContainEqual({
      kind: "remote_protection",
      scope: "fort",
      timing: "after_successful_run",
      target: "access.corp_stored_access_limit",
      resource: "cards",
      amountKind: "dynamic",
      finite: false,
      storedAccessLimit: {
        capabilityId: canonicalCapabilityId(1234, rule.capabilityKey),
        maximum,
        upgradeAccess: "source_only",
      },
    });
    expect(
      validateAiHintOntologyFields(hint).issues.filter(
        (i) => i.severity === "error",
      ),
    ).toEqual([]);
    if (maximum === 1) {
      expect(AI_HINTS_BY_CARD.get(1234)!.effects).toEqual(hint.effects);
      expect(
        buildActionCardSemanticProfilesByDefinitionId()[1234]!
          .functionalEffects,
      ).toEqual(hint.effects);
    }
    const invalid = structuredClone(hint);
    invalid.effects!.find(
      (e) => e.storedAccessLimit,
    )!.storedAccessLimit!.maximum = 0;
    expect(
      validateAiHintOntologyFields(invalid).issues.some(
        (i) => i.severity === "error",
      ),
    ).toBe(true);
  },
);
