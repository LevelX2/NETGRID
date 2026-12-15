import {
  DEMO_DECKS,
  type CardInstanceId,
  type GameState,
  type LegalAction,
  type Side,
} from "@netgrid/shared";
import { createGameAfterSetup, validateGameState } from "../index";
import {
  apply,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "./mechanic-smoke-fixtures";

export const FIXED_REZ_SURCHARGE_RUNNER_DECK = {
  ...DEMO_DECKS.demo_runner_001,
  cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 1199, quantity: 1 }],
};

export function fixedRezSurchargeAction(
  state: GameState,
  side: Side,
  select: (action: LegalAction) => boolean,
): GameState {
  const next = apply(state, side, select);
  const valid = validateGameState(next);
  if (!valid.ok) throw new Error(JSON.stringify(valid.errors));
  return next;
}

/** Native installs precede the scenario boundary; every tested run/rez is a real action. */
export function fixedRezSurchargeFixture(
  options: {
    iceDefinitionId?: number;
    offTargetIceDefinitionId?: number;
    rootDefinitionId?: number;
    rootServerId?: string;
    corpCredits?: number;
    runnerCredits?: number;
  } = {},
) {
  const iceDefinitionId = options.iceDefinitionId ?? 449;
  const offTargetIceDefinitionId = options.offTargetIceDefinitionId ?? 450;
  const corpDeck = {
    ...DEMO_DECKS.demo_corp_001,
    cards: [
      ...DEMO_DECKS.demo_corp_001.cards,
      ...[iceDefinitionId, offTargetIceDefinitionId, options.rootDefinitionId]
        .filter((id): id is number => id !== undefined)
        .map((id) => ({ id, quantity: 1 })),
    ],
  };
  let state = createGameAfterSetup({
    seed: `rip-fixed-rez-${iceDefinitionId}-${offTargetIceDefinitionId}-${options.rootDefinitionId ?? "none"}`,
    corpDeck,
    runnerDeck: FIXED_REZ_SURCHARGE_RUNNER_DECK,
  });
  state = fixedRezSurchargeAction(
    state,
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  state.corp.credits = 40;
  const iceId = moveCorpCardToHq(state, iceDefinitionId);
  state = fixedRezSurchargeAction(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === iceId &&
      a.payload?.serverId === "rd" &&
      a.payload?.placement === "ice",
  );
  const offTargetIceId = moveCorpCardToHq(state, offTargetIceDefinitionId);
  state = fixedRezSurchargeAction(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === offTargetIceId &&
      a.payload?.serverId === "hq" &&
      a.payload?.placement === "ice",
  );
  let rootId: CardInstanceId | undefined;
  if (options.rootDefinitionId !== undefined) {
    rootId = moveCorpCardToHq(state, options.rootDefinitionId);
    state = fixedRezSurchargeAction(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === rootId &&
        a.payload?.serverId === (options.rootServerId ?? "rd"),
    );
  }
  state = toRunnerTurnFromCorpMain(state);
  state.corp.credits = options.corpCredits ?? 20;
  state.runner.credits = options.runnerCredits ?? 20;
  const sourceId = moveRunnerCardToGrip(state, 1199);
  if (!validateGameState(state).ok)
    throw new Error("rip_fixed_rez_fixture_invalid");
  return { state, sourceId, iceId, offTargetIceId, rootId, corpDeck };
}

export function startFixedRezSurchargeRun(
  state: GameState,
  sourceId: CardInstanceId,
  serverId = "rd",
): GameState {
  return fixedRezSurchargeAction(
    state,
    "runner",
    (a) =>
      a.type === "play_event" &&
      a.source === sourceId &&
      a.payload?.serverId === serverId,
  );
}
