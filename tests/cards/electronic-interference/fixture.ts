import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  apply,
  ONR_V1_CORP_DECK,
  ONR_V1_RUNNER_DECK,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "../../../packages/shared/src/index";

export const electronicInterference = 1200;
export const interferenceRunnerChoice =
  "card_effect.matched_runner_hand_discard";
export const interferenceCorpChoice = "card_effect.matched_corp_hand_discard";

export function addRunnerHandCard(
  state: GameState,
  id: string,
  definitionId: number,
) {
  state.runner.grip.push(id);
  state.cardInstances[id] = {
    instanceId: id,
    definitionId,
    faceup: false,
    rezzed: false,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "grip" },
    advancementCounters: 0,
    strengthModifier: 0,
  };
}

export function electronicInterferenceFixture({
  target = "hq",
  credits = 5,
  caseId = "",
}: { target?: "hq" | "rd" | "none"; credits?: number; caseId?: string } = {}) {
  const key = `rip-electronic-interference-${target}-${credits}-${caseId}`;
  const initial = toRunnerTurn(
    createGameAfterSetup({
      seed: key,
      matchId: key,
      runnerDeck: ONR_V1_RUNNER_DECK,
      corpDeck: ONR_V1_CORP_DECK,
      agendaPointsToWin: 7,
    }),
  );
  initial.runner.credits = credits;
  initial.corp.credits = 14;
  const source = "runner-electronic-interference";
  addRunnerHandCard(initial, source, electronicInterference);
  if (target === "none") return { initial, before: initial, source };
  let s = apply(
    initial,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === target,
  );
  for (let i = 0; i < 12 && s.run; i++) {
    const offer = getLegalActions(s, s.activeSide).find((a) =>
      [
        "continue_run",
        "access_card",
        "decline_trash",
        "decline_rez",
        "steal_agenda",
      ].includes(a.type),
    );
    if (!offer) throw Error("interference fixture HQ access unavailable");
    s = apply(s, s.activeSide, (a) => a.actionId === offer.actionId);
  }
  if (s.run || s.winner)
    throw Error("interference fixture did not complete the run");
  return { initial, before: s, source };
}
