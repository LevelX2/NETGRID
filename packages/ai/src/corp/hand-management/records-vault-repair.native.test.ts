import { compareCorpAgendaInstallWindow } from "../score/score-agenda-window-comparison";
import { afterEach, expect, it } from "vitest";
import { applyAction } from "@netgrid/engine";
import { CARD_DEFINITIONS } from "../../../../engine/src/card-definitions";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import {
  corpHandArchiveFunctionSignals,
  corpHandArchiveCurrentNeed,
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
    const vault = input.playerView.servers.flatMap((server) => server.root)
      .find((card) => card.instanceId === f.sourceId)!;
    expect(vault.definitionId).toBe(674);
    const need = corpHandArchiveCurrentNeed(input, vault);
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    if (!agenda) {
      expect(need).toBeUndefined();
      expect(signal).toBeUndefined();
      expect(corpHandArchiveNoNeedDisposition(input, action)).toMatchObject({
        ownerModuleId: "corp.hand_and_agenda_management",
        disposition: "explicitly_nonproductive",
      });
      expect(decision.actionId).not.toBe(action.actionId);
      return;
    }
    // The last click cannot both draw and install ICE. Moving the sole
    // two-point agenda out of HQ leaves the same exposure, including R&D.
    const install = input.legalActions.find(
      (a) => a.type === "install_card" && a.source === f.state.corp.hq[0] &&
        a.payload?.serverId === "r1",
    )!;
    expect(install).toBeDefined();
    const risk = compareCorpAgendaInstallWindow(input, install, 3);
    expect(risk).toMatchObject({
      knowledge: "known",
      disposition: "comparable_contested_window",
      before: { maximumAccessiblePoints: 6, conditionalPointExposure: 2.3 },
      after: { maximumAccessiblePoints: 6, conditionalPointExposure: 2.3 },
    });
    expect(input.legalActions.some((a) => a.type === "draw_card")).toBe(true);
    expect(need).toMatchObject({
      kind: "restore_hq_access_safeguard",
      requiredUses: 0,
    });
    expect(signal).toMatchObject({
      phase: "hand_archive_restoration",
      actionIds: [action.actionId],
      routeAllowed: true,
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
    expect(executed.state.corp.clicks).toBe(f.state.corp.clicks - 1);
    expect(executed.state.corp.hq).toEqual(f.state.corp.hq);
    expect(executed.state.corp.rd).toEqual(f.state.corp.rd);
    assertCorpDiscardReplay(f.state, executed.state);
  },
);
