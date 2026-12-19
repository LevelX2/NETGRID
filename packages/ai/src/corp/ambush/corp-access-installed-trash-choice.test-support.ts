import { expect } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
} from "@netgrid/engine";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type PlayerAction,
} from "@netgrid/shared";
import {
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
  putCorpRootInRemote,
  toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "access-trash-coverage-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: 710, quantity: 2 },
    { id: 711, quantity: 1 },
    { id: 712, quantity: 1 },
  ],
};
const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "access-trash-coverage-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: 444, quantity: 1 },
    { id: 464, quantity: 1 },
    { id: 535, quantity: 1 },
  ],
};

export function apply(
  state: GameState,
  action: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw new Error(result.error.code);
  return result.state;
}

export function fixture(
  options: {
    ice?: number;
    backup?: boolean;
    credits?: number;
    trashCount?: number;
  } = {},
) {
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "access-trash-visible-coverage",
      runnerDeck,
      corpDeck,
    }),
  );
  state.runner.credits = 30;
  state.corp.credits = 30;
  const programs = options.backup ? [710, 710, 712] : [710, 711, 712];
  const installed: Array<{ definitionId: number; instanceId: string }> = [];
  for (const definitionId of programs) {
    const instanceId = moveRunnerCardCopyToGrip(state, definitionId);
    const action = getLegalActions(state, "runner").find(
      (a) => a.type === "install_card" && a.source === instanceId,
    );
    if (!action) throw new Error("Native program installation missing");
    state = apply(state, action);
    installed.push({ definitionId, instanceId });
  }
  state.runner.credits = options.credits ?? 10;
  const ice = putCorpIceOnServer(state, "hq", options.ice ?? 444);
  state.cardInstances[ice]!.rezzed = true;
  state.cardInstances[ice]!.faceup = true;
  const trap = putCorpRootInRemote(state, 535);
  state.cardInstances[trap]!.rezzed = true;
  state.cardInstances[trap]!.faceup = true;
  state.cardInstances[trap]!.advancementCounters = options.trashCount ?? 1;
  const before = structuredClone(state);
  const run = getLegalActions(state, "runner").find(
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  );
  if (!run) throw new Error("Native trap run missing");
  state = apply(state, run);
  for (let step = 0; step < 8 && !state.pendingChoice; step++) {
    const runner = getLegalActions(state, "runner");
    const access =
      runner.find((a) => a.type === "access_card") ??
      runner.find((a) => a.type === "continue_run");
    const pass = getLegalActions(state, "corp").find(
      (a) => a.type === "decline_rez" && a.payload?.runRootRezPass === true,
    );
    const action = access ?? pass;
    if (!action) throw new Error("Native access continuation missing");
    state = apply(state, action);
  }
  expect(state.pendingChoice?.source).toBe(
    "card_implementation.runner_installed_multi_trash",
  );
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  return { before, state, input, installed };
}

// Continue the Corp target test with a controlled Runner pass. The independent
// prevention tests cover whether paying for protection is worthwhile.
export function declineProgramProtection(state: GameState) {
  const c = state.pendingChoice!;
  expect(c.source).toBe("v120.event_modification.prevent");
  expect(c.side).toBe("runner");
  const action = getLegalActions(state, "runner").find((a) =>
    a.choiceRequirements?.some((r) => r.choiceId === c.choiceId),
  )!;
  const pass = c.options.find((o) => o.id === "pass")!;
  return apply(state, action, {
    choiceId: c.choiceId,
    selectedOptionIds: [pass.id],
  });
}
