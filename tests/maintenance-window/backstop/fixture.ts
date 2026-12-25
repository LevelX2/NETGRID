import { expect } from "vitest";
import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../../packages/engine/src/index";
import type {
  GameState,
  LegalAction,
  Side,
} from "../../../packages/shared/src/index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  moveCorpCardToHq,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
export {
  addRezzedCorpIceForTest as ice,
  addRezzedCorpRootForTest as root,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
export { moveCorpCardToHq, toRunnerTurnFromCorpMain };
export const BACKSTOP = 1235;
export const corpDeck = {
  ...ONR_V1_1_2K_CORP_DECK,
  id: "backstop-corp",
  cards: [
    ...ONR_V1_1_2K_CORP_DECK.cards,
    ...[BACKSTOP, 1223, 118, 89].map((id) => ({ id, quantity: 3 })),
  ],
};
export const runnerDeck = {
  ...ONR_V1_1_2K_RUNNER_DECK,
  id: "backstop-runner",
  cards: [...ONR_V1_1_2K_RUNNER_DECK.cards, { id: 248, quantity: 1 }],
};
export function offer(
  s: GameState,
  side: Side,
  match: (a: LegalAction) => boolean,
) {
  const a = getLegalActions(s, side).find(match);
  if (!a)
    throw Error(
      `Missing ${side} offer at ${s.timingPoint}: ${getLegalActions(s, side)
        .map((x) => x.type + ":" + x.label)
        .join("|")}`,
    );
  return a;
}
export function apply(
  s: GameState,
  a: LegalAction,
  selectedChoices?: Record<string, unknown>,
) {
  const r = applyAction(s, {
    matchId: s.matchId,
    side: a.side,
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!r.ok) throw Error(JSON.stringify(r.error));
  return r.state;
}
export function step(
  s: GameState,
  side: Side,
  match: (a: LegalAction) => boolean,
) {
  return apply(s, offer(s, side, match));
}
export function choose(s: GameState, ids: string[]) {
  const c = s.pendingChoice!;
  return apply(
    s,
    offer(s, c.side, (a) => a.type === "resolve_choice"),
    { choiceId: c.choiceId, selectedOptionIds: ids },
  );
}
export function main(seed = "backstop-native") {
  let s = createGameAfterSetup({ seed, corpDeck, runnerDeck });
  s = step(s, "corp", (a) => a.type === "mandatory_draw");
  s.corp.credits = 30;
  s.runner.credits = 30;
  return s;
}
export function install(s: GameState, id: string, serverId = "hq") {
  return step(
    s,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === id &&
      a.payload?.serverId === serverId,
  );
}
export function rez(s: GameState, id: string) {
  return step(s, "corp", (a) => a.type === "rez_card" && a.source === id);
}
export function start(s: GameState, serverId = "hq") {
  return step(
    toRunnerTurnFromCorpMain(s),
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === serverId,
  );
}
export function visible(s: GameState, id: string, side: Side = "runner") {
  const card = s.cardInstances[id];
  if (!card) throw Error(`Missing installed fixture card ${id}`);
  const zone = card.zone;
  if (
    zone.side !== "corp" ||
    (zone.zone !== "serverIce" && zone.zone !== "serverRoot")
  )
    throw Error(`Missing installed fixture card ${id}`);
  const reference = side === "corp" ? id : publicInstallationOf(s, id);
  const fort = getPlayerView(s, side).servers.find((x) => x.id === zone.serverId);
  const c = fort?.[zone.zone === "serverIce" ? "ice" : "root"].find(
    (entry) => entry.instanceId === reference,
  );
  if (!c?.known || c.definitionId !== card.definitionId)
    throw Error(`Missing visible card ${id}`);
  return c;
}
export function assertReplay(initial: GameState, final: GameState) {
  expect(validateGameState(final)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    initial,
    final.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(final));
}
