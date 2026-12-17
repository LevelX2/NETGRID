import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import { createGameAfterSetup, getLegalActions } from "../../../packages/engine/src/index";
import { finishRun as finishUncontestedRun } from "../a-fist-in-the-jar/fixture";
import {
  installRunnerHardwareForTest,
  keepOnlyCorpArchivesCards,
  installRunnerProgramForTest,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addCorpCardToHqForTest, addRezzedCorpRootForTest, addRezzedCorpIceForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { moveCorpCardToArchives } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, choose, offer } from "../../maintenance-window/repair-reactive-group/fixture";
export { apply, assertReplay, choose, offer } from "../../maintenance-window/repair-reactive-group/fixture";

export const mateoId = 1064;
export const rigHardwareId = 357;
export const damageIceId = 439;
const addedCards = (cards: { id: number; quantity: number }[], ids: number[]) =>
  [...new Map([...cards, ...ids.map((id) => ({ id, quantity: 2 }))].map((row) => [row.id, row])).values()];

export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "mateo-native-runner",
  cards: addedCards(DEMO_DECKS.demo_runner_001.cards, [mateoId, rigHardwareId, 342, 235, 266, 1061]),
};
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "mateo-native-corp",
  cards: addedCards(DEMO_DECKS.demo_corp_001.cards, [588]),
};

export function position(opts: {
  damagingIce?: boolean; breakerDefinitionId?: number; temporaryIce?: boolean; brainPrevention?: boolean; meatPrevention?: boolean;
  archiveAgenda?: boolean; emptyGrip?: boolean; goal?: number;
} = {}) {
  let state = createGameAfterSetup({
    seed: "mateo-native", runnerDeck, corpDeck, agendaPointsToWin: opts.goal ?? 7,
  });
  state = apply(state, offer(state, "corp", (a) => a.type === "mandatory_draw"));
  state.runner.credits = 25;
  state.corp.credits = 25;
  const hardware = installRunnerHardwareForTest(state, rigHardwareId);
  let breaker: string | undefined;
  let ice: string | undefined;
  if (opts.damagingIce || opts.temporaryIce) {
    breaker = installRunnerProgramForTest(state, opts.breakerDefinitionId ?? 235);
    if (opts.damagingIce)
      ice = addRezzedCorpIceForTest(state, damageIceId, "hq", "mateo-cerberus");
  }
  const lifeSaver = opts.brainPrevention ? installRunnerHardwareForTest(state, 342) : undefined;
  state = toRunnerTurnFromCorpMain(state);
  if (opts.archiveAgenda) {
    const knownAgenda = moveCorpCardToArchives(state, 588, true);
    keepOnlyCorpArchivesCards(state, [knownAgenda]);
  }
  if (opts.temporaryIce) {
    addRezzedCorpRootForTest(state, 570, "r1", "mateo-dreff");
    ice = addCorpCardToHqForTest(state, damageIceId, "mateo-cerberus-temporary");
  }
  const source = moveRunnerCardToGrip(state, mateoId);
  state = apply(state, offer(state, "runner", (a) => a.type === "install_card" && a.source === source));
  let meatSource: string | undefined;
  if (opts.meatPrevention) {
    meatSource = moveRunnerCardToGrip(state, 1061);
    state = apply(state, offer(state, "runner", (a) => a.type === "install_card" && a.source === meatSource));
  }
  if (opts.emptyGrip) {
    for (const id of state.runner.grip.splice(0)) {
      state.runner.stack.push(id);
      state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    }
  }
  return { state, source, hardware, breaker, ice, lifeSaver, meatSource };
}

export function bank(state: GameState, target: string) {
  return apply(state, offer(state, "runner", (a) =>
    a.payload?.runnerAbility === "bank_hardware_trash_restricted_run" &&
    a.payload?.targetCardId === target));
}

export function run(state: GameState, server = "hq", reserved = true) {
  return apply(state, offer(state, "runner", (a) =>
    a.type === "start_run" && a.payload?.serverId === server &&
    (reserved ? a.payload?.runnerAbility === "spend_hardware_trash_restricted_run" : a.source === "basic_action")));
}

export function enterEncounter(state: GameState) {
  for (let i = 0; i < 10 && state.timingPoint !== "run.encounter_ice"; i++) {
    state = apply(state, offer(state, state.activeSide, (a) =>
      a.type === "continue_run" || a.type === "decline_rez"));
  }
  if (state.timingPoint !== "run.encounter_ice") throw Error("missing live encounter");
  if (state.activeSide === "corp")
    state = apply(state, offer(state, "corp", (a) => a.type === "continue_run"));
  return state;
}

export function trashByCorp(state: GameState, source: string) {
  state.runner.tags = 1;
  let next = apply(state, offer(state, "runner", (a) => a.type === "end_turn"));
  next = apply(next, offer(next, "corp", (a) => a.type === "mandatory_draw"));
  const before = next;
  next = apply(next, offer(next, "corp", (a) =>
    a.type === "trash_resource" && (a.source === source || a.payload?.resourceId === source)));
  return { before, next };
}

export function finishRun(state: GameState) {
  return finishUncontestedRun(state);
}

export function settleNormalPrevention(state: GameState, use: boolean) {
  const request = state.pendingChoice!;
  const choice = request.options.find((item) =>
    use ? item.metadata?.optionKind === "prevent_damage" && item.selectable !== false
      : item.metadata?.optionKind === "do_not_prevent");
  if (!choice) throw Error(JSON.stringify(request));
  return choose(state, choice.id);
}

export function damageReceipts(state: GameState) {
  return state.eventLog.flatMap((e) => e.publicPayload.resolvedEffects ?? [])
    .filter((e) => e.reason === "runner_own_departure_damage");
}

export function bankOffers(state: GameState) {
  return getLegalActions(state, "runner").filter((a) =>
    a.payload?.runnerAbility === "bank_hardware_trash_restricted_run");
}
