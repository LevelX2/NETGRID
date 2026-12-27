import {
  MECHANIC_SMOKE_GAMES, toRunnerTurn, installRunnerHardwareForTest,
  putCorpIceOnServer, setCardCounterForTest, applyChoice, apply,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../packages/engine/src/game/state/zone-mutation";
import { addRunnerHandCard } from "../cards/electronic-interference/fixture";
import { boostRun } from "../cards/celeritine-booster/fixture";
import { basicInjectionRun, celeritineAutoInjectFixture } from "../cards/celeritine-auto-inject/fixture";

export function mixedRepaymentDamage() {
  const { state: initial, boosterId } = celeritineAutoInjectFixture({
    credits: 0, tags: 0, scored: false, installedCopies: 1,
  });
  const first = basicInjectionRun(initial, "archives");
  return { initial, ended: boostRun(first, boosterId, "archives") };
}

export function hardwareTrace(
  id: 440 | 460,
  mode: "mixed" | "noTarget" | "noDebt" | "core",
  emptyGripAfterPlay = false,
) {
  const initial = toRunnerTurn(MECHANIC_SMOKE_GAMES.traceTags("spotcheck-" + id));
  initial.runner.credits = 20;
  initial.corp.credits = 20;
  if (mode !== "noDebt") addRunnerHandCard(initial, "boost", mode === "core" ? 310 : 1197);
  if (mode === "mixed") {
    addRunnerHandCard(initial, "auto", 1277);
    installRunnerHardwareForTest(initial, 1277);
  }
  if (mode === "noDebt") installRunnerHardwareForTest(initial, 344);
  if (emptyGripAfterPlay) {
    for (const cardId of initial.runner.grip.filter(key => key !== "boost")) {
      removeFromAllZones(initial, cardId);
      initial.runner.heap.push(cardId);
      initial.cardInstances[cardId]!.zone = { side: "runner", zone: "heap" };
    }
  }
  const ice = putCorpIceOnServer(initial, "rd", id);
  const start = mode === "noDebt" ? basicInjectionRun(initial) : boostRun(initial, "boost");
  const rez = apply(start, "corp", a => a.type === "rez_ice" && a.source === ice);
  const trace = apply(rez, "runner", a => a.type === "continue_run");
  const corpBid = applyChoice(trace, "corp", id === 440 ? "bid_6" : "bid_5");
  const hit = applyChoice(corpBid, "runner", "bid_0");
  const result = mode === "noTarget" || mode === "core" || hit.winner
    ? hit : applyChoice(hit, "corp", hit.pendingChoice!.options[0]!.id);
  return { initial, hit, result };
}

export function coreRunEnd(kind: "access" | "accessFlatline" | "repaymentFlatline" | "marker" | "markerFlatline" | "trace") {
  if (kind === "trace") return hardwareTrace(440, "core");
  const { state } = celeritineAutoInjectFixture({
    credits: 10, tags: 0, scored: false, installedCopies: 1,
  });
  const access = kind === "access" || kind === "accessFlatline" || kind === "repaymentFlatline";
  if (kind === "markerFlatline" || kind === "accessFlatline" || kind === "repaymentFlatline") {
    for (const id of state.runner.grip.slice(kind === "accessFlatline" ? 0 : 1)) {
      removeFromAllZones(state, id);
      state.runner.heap.unshift(id);
      state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
    }
  }
  addRunnerHandCard(state, "private-source", 310);
  const initial = basicInjectionRun(state, "archives");
  if (!access) setCardCounterForTest(initial, initial.runner.identity, "mastiff", 1);
  let result = apply(initial, "runner", a => a.type === "play_event" &&
    a.source === "private-source" && a.payload?.serverId === (access ? "rd" : "archives"));
  if (access) {
    result = apply(result, "runner", a => a.type === "access_card");
    result = apply(result, "runner", a => a.type === "decline_trash");
    result = apply(result, "runner", a => a.type === "access_card");
    result = apply(result, "runner", a => a.type === "steal_agenda");
  }
  return { initial, result };
}
