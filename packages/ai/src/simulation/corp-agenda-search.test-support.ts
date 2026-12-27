import { expect } from "vitest";
import { validateGameState } from "@netgrid/engine";
import { classicFormatProfile, createDeckSnapshot } from "@netgrid/decks";
import type { GameState } from "@netgrid/shared";
import { RUNTIME_CARDS } from "../ai-hints";
import { agendaRiskFixture } from "../corp/score/agenda-risk.native.test-support";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { standardSnapshot } from "./rd-express.test-support";
import { verifyReplay } from "./corp-fort.test-support";

export const slow = 423,
  timely = 411,
  drawTarget = 406;
type Setup = {
  hq?: typeof slow | typeof timely;
  installed?: boolean;
  credits?: number;
  miss?: boolean;
  alreadyDrew?: boolean;
  operations?: number[];
  earlyFort?: boolean;
  matchpoint?: boolean;
  targetOffset?: number;
  remaining?: number;
};
export function position({
  hq,
  installed,
  credits = 12,
  miss,
  alreadyDrew,
  operations = [],
  earlyFort,
  matchpoint,
  targetOffset = 0,
  remaining,
}: Setup) {
  let start!: GameState;
  const game = agendaRiskFixture({
    name: "agenda-search-horizon",
    credits,
    handIceCount: alreadyDrew || earlyFort ? 2 : 1,
    agendaCount: matchpoint ? 4 : 8,
    corpScoreAgendas: matchpoint ? 3 : 0,
    agendasInHq: installed ? 1 : 0,
    additionalCorpCards: [...(hq ? [hq] : []), ...operations].map(
      (definitionId) => ({ definitionId, zone: "hq" as const }),
    ),
    initializeRunner(state) {
      // Two real mandatory draws precede the action window.
      const rd = state.corp.rd;
      if (!miss) {
        const index = rd.findIndex(
          (id) => state.cardInstances[id]!.definitionId === drawTarget,
        );
        expect(index).toBeGreaterThan(2);
        const at = 2 + targetOffset;
        [rd[index], rd[at]] = [rd[at]!, rd[index]!];
      }
      if (remaining !== undefined) {
        for (const id of rd.splice(remaining + 2)) {
          const card = state.cardInstances[id]!;
          expect(card.definitionId).not.toBe(drawTarget);
          card.zone = { side: "corp", zone: "archives" };
          card.faceup = true;
          state.corp.archives.push(id);
        }
      }
      start = structuredClone(state);
    },
  });
  game.installIce("hq");
  game.installIce("rd");
  if (installed)
    game.perform(
      "install_card",
      (a) =>
        a.payload?.placement === "root" &&
        game.state.cardInstances[a.source]!.definitionId === drawTarget,
    );
  if (alreadyDrew || earlyFort) game.installIce("new_remote");
  game.nextCorpTurn();
  if (alreadyDrew) game.perform("draw_card");
  else if (!earlyFort) game.installIce("new_remote");
  expect(validateGameState(game.state).ok).toBe(true);
  verifyReplay(start, game.state);
  const own = game.input().ownDeckSnapshot!;
  const profile = classicFormatProfile("unlimited");
  const deck = createDeckSnapshot(
    {
      ...standardSnapshot("standard_corp_original_speed_v10"),
      deckId: own.deckSnapshotId,
      name: "Agenda search horizon",
      createdAt: "2026-12-26",
      updatedAt: "2026-12-26",
      cards: own.cards,
    },
    { profile, cardsById: RUNTIME_CARDS, requireAiSupported: true },
    {
      rulesBaselineId: profile.rulesBaselineIds[0]!,
      snapshotId: own.deckSnapshotId,
    },
  );
  const state = game.state;
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: deck,
    actionNumber: state.stateVersion,
    decisionId: state.matchId + ":" + state.stateVersion + ":corp",
  });
  expect(input.playerView.own.clicks).toBe(earlyFort ? 3 : 2);
  expect(input.legalActions.some((a) => a.type === "draw_card")).toBe(true);
  return { game, state, input, deck };
}
