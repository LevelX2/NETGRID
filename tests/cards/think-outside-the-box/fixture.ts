import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  apply,
  moveCorpCardToHq,
  putCorpIceOnServer,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { installAdmission } from "../admission-of-guilt/fixture";
import { finishTurn } from "../employee-owned-franchise/fixture";
export const think = 1111;
export const ripTech = 1109;
export const barrier = 589;
export const ripWall = 1144;
export const ripOne = 1137;
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: think, quantity: 1 },
    { id: ripTech, quantity: 1 },
    { id: ripWall, quantity: 2 },
    { id: ripOne, quantity: 1 },
  ],
};
export function rezPosition(
  opts: {
    copyRezzed?: boolean;
    credits?: number;
    rip?: boolean;
    scoreTech?: boolean;
    unscored?: boolean;
    zero?: boolean;
  } = {},
) {
  let state = apply(
    createGameAfterSetup({
      seed: "rip-think-outside",
      matchId: `rip-think-outside-${opts.copyRezzed ? "known-copy" : "first-copy"}`,
      corpDeck,
      runnerDeck: DEMO_DECKS.demo_runner_001,
    }),
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  const score = (d: number) => {
    const id = moveCorpCardToHq(state, d);
    state = installAdmission(state, id);
    state.cardInstances[id]!.advancementCounters = 3;
    if (d !== think || !opts.unscored)
      state = apply(
        state,
        "corp",
        (a) => a.type === "score_agenda" && a.source === id,
      );
    return id;
  };
  const agenda = score(think);
  if (opts.scoreTech) score(ripTech);
  const targetAgenda = moveCorpCardToHq(state, 588);
  if (state.corp.clicks <= 0) state.corp.clicks = 1;
  state = installAdmission(state, targetAgenda);
  const server = state.corp.servers.find((s) =>
    s.root.includes(targetAgenda),
  )!.id;
  const targetSpec = opts.zero ? ripOne : opts.rip ? ripWall : barrier;
  const ice = putCorpIceOnServer(state, server as `r${number}`, targetSpec);
  let duplicate: string | undefined;
  if (!opts.zero) {
    duplicate = Object.values(state.cardInstances).find(
      (c) => c.definitionId === targetSpec && c.instanceId !== ice,
    )!.instanceId;
    removeFromAllZones(state, duplicate);
    state.corp.servers.find((s) => s.id === "rd")!.ice.push(duplicate);
    state.cardInstances[duplicate]!.zone = {
      side: "corp",
      zone: "serverIce",
      serverId: "rd",
    };
    if (opts.copyRezzed) {
      // Controlled position: this other fort was rezzed in an earlier run.
      state.cardInstances[duplicate]!.rezzed = true;
      state.cardInstances[duplicate]!.faceup = true;
    }
  }
  state = finishTurn(state);
  state.corp.credits = opts.credits ?? 2;
  if (!opts.scoreTech) state.agendaPointsToWin = 2;
  const approach = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === server,
  );
  return { state, approach, agenda, targetAgenda, ice, duplicate, server };
}
