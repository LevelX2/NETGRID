import {
  MECHANIC_SMOKE_GAMES, toRunnerTurn, installRunnerHardwareForTest, installRunnerResourceForTest,
  putCorpIceOnServer, setCardCounterForTest, applyChoice, apply,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpRootForTest } from "../../packages/engine/src/test-fixtures/index-test-helpers";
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
  options?: { source?: 1296 | 1298 | 398; hiddenTarget?: boolean; olivia?: boolean },
) {
  const initial = toRunnerTurn(MECHANIC_SMOKE_GAMES.traceTags("spotcheck-" + id));
  initial.runner.credits = 20;
  initial.corp.credits = 20;
  if (mode !== "noDebt") addRunnerHandCard(initial, "boost", mode === "core" ? 310 : 1197);
  if (mode === "mixed") {
    addRunnerHandCard(initial, "auto", 1277);
    installRunnerHardwareForTest(initial, 1277);
  }
  if (mode === "noDebt") {
    const target = installRunnerHardwareForTest(initial, 344);
    if (options?.source) {
      addRunnerHandCard(initial, "protection", options.source);
      installRunnerResourceForTest(initial, options.source);
      if (options.hiddenTarget) initial.cardInstances[target]!.faceup = false;
    }
  }
  if (emptyGripAfterPlay) {
    for (const cardId of initial.runner.grip.filter(key => key !== "boost")) {
      removeFromAllZones(initial, cardId);
      initial.runner.heap.push(cardId);
      initial.cardInstances[cardId]!.zone = { side: "runner", zone: "heap" };
    }
  }
  const ice = putCorpIceOnServer(initial, "rd", id);
  const olivia = options?.olivia ? addRezzedCorpRootForTest(initial, 575, "rd", "olivia") : undefined;
  const start = mode === "noDebt" ? basicInjectionRun(initial) : boostRun(initial, "boost");
  const rez = apply(start, "corp", a => a.type === "rez_ice" && a.source === ice &&
    a.payload?.discountedRezSourceCardId === olivia);
  const trace = apply(rez, "runner", a => a.type === "continue_run");
  const corpBid = applyChoice(trace, "corp", id === 440 ? "bid_6" : "bid_5");
  const hit = applyChoice(corpBid, "runner", "bid_0");
  const result = mode === "noTarget" || mode === "core" || hit.winner
    ? hit : applyChoice(hit, "corp", hit.pendingChoice!.options[0]!.id);
  return { initial, hit, result };
}

export function spinChipTrace(protect: "pass" | "chip" | "guest", twice = false) {
  const initial = toRunnerTurn(MECHANIC_SMOKE_GAMES.traceTags("spotcheck-440"));
  initial.runner.credits = 50;
  initial.corp.credits = 20;
  addRunnerHandCard(initial, "chip", 197);
  addRunnerHandCard(initial, "guest", 248);
  addRunnerHandCard(initial, "umbrella", 398);
  installRunnerResourceForTest(initial, 398);
  const ice = putCorpIceOnServer(initial, "rd", 440);
  if (twice) addRunnerHandCard(initial, "umbrella2", 398);
  const ready = twice ? apply(initial, "runner", a => a.type === "install_card" &&
    a.payload?.cardId === "umbrella2") : initial;
  const chip = apply(ready, "runner", a => a.type === "install_card" && a.payload?.cardId === "chip");
  const guest = apply(chip, "runner", a => a.type === "install_card" &&
    a.payload?.cardId === "guest" && a.payload?.hostOnCardId === "chip");
  const start = basicInjectionRun(guest);
  const rez = apply(start, "corp", a => a.type === "rez_ice" && a.source === ice);
  const trace = apply(rez, "runner", a => a.type === "continue_run");
  const corpBid = applyChoice(trace, "corp", "bid_6");
  const hit = applyChoice(corpBid, "runner", "bid_0");
  const selected = applyChoice(hit, "corp", "hardware_chip");
  const option = selected.pendingChoice!.options.find(o => o.id !== "pass")!;
  const decision = applyChoice(selected, "runner", protect === "pass" ? "pass" : option.id);
  const outcome = protect === "pass" ? decision : applyChoice(decision, "runner", protect);
  const result = twice && protect !== "pass" ? applyChoice(outcome, "runner", "pass") : outcome;
  return { initial, selected, decision, outcome, result };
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
