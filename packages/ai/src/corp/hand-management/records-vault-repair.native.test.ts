import { afterEach, expect, it } from "vitest";
import { applyAction } from "@netgrid/engine";
import { CARD_DEFINITIONS } from "../../../../engine/src/card-definitions";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import {
  corpHandArchiveFunctionSignals,
  corpHandArchiveNoNeedDisposition,
} from "./hand-archive-owner";
import {
  assertCorpDiscardReplay,
  corpDrawDiscardFixture,
  exactCorpHand,
} from "../../../../engine/src/test-fixtures/corp-draw-discard-fixture";

const matches = new Set<string>();
afterEach(() => {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
});

it.each([false, true])(
  "gives the real Records Vault repair its HQ access purpose (agenda=%s)",
  (agenda) => {
    const f = corpDrawDiscardFixture({ source: 674 });
    matches.add(f.state.matchId);
    f.state.cardInstances[f.sourceId]!.maintenance = true;
    f.state.corp.clicks = 1;
    const handDefinition = agenda
      ? Object.values(f.state.cardInstances).find((card) =>
          CARD_DEFINITIONS.some(
            (definition) =>
              definition.id === card.definitionId &&
              definition.type === "agenda" &&
              definition.side === "corp",
          ),
        )!.definitionId
      : 635;
    exactCorpHand(f.state, [handDefinition]);
    const input = buildAiDecisionInput(f.state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        side: "corp",
        deckSnapshotId: "records-vault-safeguard",
        cards: f.deck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    const action = input.legalActions.find(
      (a) => a.type === "repair_card" && a.source === f.sourceId,
    )!;
    expect(action).toBeDefined();
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "corp",
      stateVersion: f.state.stateVersion,
    });
    const signal = corpHandArchiveFunctionSignals(input, candidates).find((s) =>
      s.actionIds?.includes(action.actionId),
    );
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    if (!agenda) {
      expect(signal).toBeUndefined();
      expect(corpHandArchiveNoNeedDisposition(input, action)).toMatchObject({
        ownerModuleId: "corp.hand_and_agenda_management",
        evidenceCode: "corp_hand_archive_no_agenda_needs_hq_access_safeguard",
        disposition: "explicitly_nonproductive",
      });
      expect(decision.actionId).not.toBe(action.actionId);
      return;
    }
    expect(signal).toMatchObject({
      evidenceCode:
        "corp_hand_archive_restoration:restore_hq_access_safeguard:normal_state_repair",
    });
    expect(decision.actionId).toBe(action.actionId);
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.hand_and_agenda_management");
    const executed = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: f.state.stateVersion,
    });
    expect(executed.ok).toBe(true);
    if (!executed.ok) throw Error(executed.error.code);
    expect(
      executed.state.cardInstances[f.sourceId]!.maintenance,
    ).toBeUndefined();
    expect(executed.state.corp.credits).toBe(f.state.corp.credits - 2);
    assertCorpDiscardReplay(f.state, executed.state);
  },
);
