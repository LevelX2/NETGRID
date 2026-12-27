import {
  MECHANIC_SMOKE_GAMES, toRunnerTurn, installRunnerHardwareForTest, installRunnerProgramForTest, installRunnerResourceForTest,
  putCorpIceOnServer, setCardCounterForTest, applyChoice, applyChoices, apply, toCorpTurnFromRunnerMain,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addCorpCardToHqForTest, addRezzedCorpRootForTest } from "../../packages/engine/src/test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../../packages/engine/src/game/state/zone-mutation";
import { getLegalActions } from "../../packages/engine/src/index";
import { dualDecks, roundhouseStart } from "../chrysalid-matrix/tenebrum-roundhouse/fixture";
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

export function jukeboxTrace(
  insured: boolean, iceDefinition: 440 | 460 = 440, seed = "spotcheck-" + iceDefinition,
) {
  const initial = toRunnerTurn(MECHANIC_SMOKE_GAMES.traceTags(seed));
  initial.runner.credits = 50;
  initial.corp.credits = 20;
  addRunnerHandCard(initial, "jukebox", 1052);
  addRunnerHandCard(initial, "imp", 245);
  addRunnerHandCard(initial, "joan", 250);
  const host = installRunnerHardwareForTest(initial, 1052);
  if (insured) {
    addRunnerHandCard(initial, "umbrella", 398);
    installRunnerResourceForTest(initial, 398);
  }
  const ice = putCorpIceOnServer(initial, "rd", iceDefinition);
  const imp = apply(initial, "runner", a => a.type === "install_card" && a.source === "imp" &&
    a.payload?.hostOnCardId === host);
  const joan = apply(imp, "runner", a => a.type === "install_card" && a.source === "joan" &&
    a.payload?.hostOnCardId === "imp");
  const start = basicInjectionRun(joan);
  const rez = apply(start, "corp", a => a.type === "rez_ice" && a.source === ice);
  const trace = apply(rez, "runner", a => a.type === "continue_run");
  const bid = applyChoice(trace, "corp", iceDefinition === 440 ? "bid_6" : "bid_5");
  const hit = applyChoice(bid, "runner", "bid_0");
  const chosen = applyChoice(hit, "corp", "hardware_" + host);
  const option = chosen.pendingChoice!.options.find(o => o.id.includes("joan"))!;
  const selecting = applyChoice(chosen, "runner", option.id);
  const paid = applyChoice(selecting, "runner", "imp");
  const result = insured ? applyChoice(paid, "runner", "pass") : paid;
  return { initial, chosen, paid, result };
}

function accessRig(initial: ReturnType<typeof roundhouseStart>["state"], news = false) {
  if (news) addRunnerHandCard(initial, "news", 171);
  let state = apply(initial, "runner", a => a.payload?.serverId === "r1" &&
    (news ? a.type === "play_event" && a.source === "news" : a.type === "start_run"));
  while (!state.pendingChoice && getLegalActions(state, state.activeSide).some(a =>
      a.type === "continue_run" || a.type === "decline_rez"))
    state = apply(state, state.activeSide, a => a.type === "continue_run" || a.type === "decline_rez");
  return apply(state, "runner", a => a.type === "access_card");
}

export function heldRigTrash(automatic: boolean) {
  const { state: initial } = roundhouseStart({ removal: true });
  addRunnerHandCard(initial, "hardware", 344);
  installRunnerHardwareForTest(initial, 344);
  if (automatic) {
    addRunnerHandCard(initial, "automatic", 1296);
    installRunnerResourceForTest(initial, 1296);
  }
  initial.reinforcedWindowHold = { runner: true };
  const opened = accessRig(initial);
  return { initial, opened, result: applyChoice(opened, "runner", "pass") };
}

export function protectedRigBackup() {
  const { state } = roundhouseStart({ removal: true });
  const program = installRunnerProgramForTest(state, 257);
  addRunnerHandCard(state, "drive", 343);
  const drive = installRunnerHardwareForTest(state, 343);
  addRunnerHandCard(state, "power", 1325);
  setCardCounterForTest(state, installRunnerHardwareForTest(state, 1325), "emergency_power", 3);
  const initial = accessRig(state, true);
  initial.run!.encounteredBlackIceCount = 1;
  const pass = applyChoice(initial, "runner", "pass");
  const select = (s: typeof initial) => applyChoice(s, "runner", s.pendingChoice!.options.find(o => o.id !== "pass")!.id);
  const protectedDrive = applyChoice(select(pass), "runner", drive);
  return { initial, result: applyChoice(select(protectedDrive), "runner", program) };
}

export function rigTrashProtection(
  source: 250 | 343 | 398 | 712 | 1182 | 1325, hidden?: "target" | "source", extra?: 1325 | 1296 | 171,
) {
  const { state: initial } = roundhouseStart({ removal: true });
  initial.runner.credits = 40;
  const program = installRunnerProgramForTest(initial, 257);
  if (hidden === "target") initial.cardInstances[program]!.faceup = false;
  addRunnerHandCard(initial, "protection", source);
  const card = source === 1325 || source === 343 ? installRunnerHardwareForTest(initial, source) :
    source === 398 ? installRunnerResourceForTest(initial, source) : installRunnerProgramForTest(initial, source);
  if (hidden === "source") initial.cardInstances[card]!.faceup = false;
  if (source === 1325) setCardCounterForTest(initial, card, "emergency_power", 3);
  if (extra === 1325) {
    addRunnerHandCard(initial, "power", extra);
    setCardCounterForTest(initial, installRunnerHardwareForTest(initial, extra), "emergency_power", 3);
  }
  if (extra === 1296) {
    addRunnerHandCard(initial, "hardware", 344);
    installRunnerHardwareForTest(initial, 344);
    addRunnerHandCard(initial, "automatic", extra);
    installRunnerResourceForTest(initial, extra);
  }
  const opened = accessRig(initial, extra === 171);
  const option = opened.eventModificationWindow!.candidates.find(c => c.sourceRef.instanceId === card)!;
  const selecting = applyChoice(opened, "runner", option.candidateId);
  const protectedCard = applyChoice(selecting, "runner", program);
  return { initial, opened, selecting, protectedCard };
}

export function rigTrashJukebox(concealed: boolean) {
  const { state } = roundhouseStart({ removal: true });
  state.runner.credits = 40;
  addRunnerHandCard(state, "jukebox", 1052);
  const host = installRunnerHardwareForTest(state, 1052);
  addRunnerHandCard(state, "guest", 257);
  const initial = apply(state, "runner", a => a.type === "install_card" && a.source === "guest" &&
    a.payload?.hostOnCardId === host);
  if (concealed) initial.cardInstances.guest!.faceup = false;
  return { initial, result: accessRig(initial) };
}

export function rigTrashBackupWithChild(concealed: boolean) {
  const { state } = roundhouseStart({ removal: true });
  state.runner.credits = 40;
  addRunnerHandCard(state, "drive", 343);
  installRunnerHardwareForTest(state, 343);
  addRunnerHandCard(state, "imp", 245);
  addRunnerHandCard(state, "child", 257);
  const imp = apply(state, "runner", a => a.type === "install_card" && a.source === "imp" && !a.payload?.hostOnCardId);
  const initial = apply(imp, "runner", a => a.type === "install_card" && a.source === "child" &&
    a.payload?.hostOnCardId === "imp");
  if (concealed) initial.cardInstances.imp!.faceup = false;
  const accessed = accessRig(initial);
  const using = accessed.pendingChoice!.options.find(o => o.id !== "pass")!;
  const choosing = applyChoice(accessed, "runner", using.id);
  return { initial, result: applyChoice(choosing, "runner", "imp") };
}

export function rigTrashHostedProgram(mode: "direct" | "pass" | "protected" | "backup", concealed = false) {
  const { state: initial } = roundhouseStart({ removal: true });
  initial.runner.credits = 40;
  const one = installRunnerProgramForTest(initial, 257);
  const drive = mode === "backup";
  addRunnerHandCard(initial, "host", drive ? 343 : 197);
  const host = installRunnerHardwareForTest(initial, drive ? 343 : 197);
  const programs = [one];
  let ready = initial;
  if (!drive) {
    programs.push(installRunnerProgramForTest(initial, 271));
    if (mode !== "direct") {
      addRunnerHandCard(initial, "policy", 398);
      installRunnerResourceForTest(initial, 398);
    }
    addRunnerHandCard(initial, "guest", 248);
    ready = apply(initial, "runner", a => a.type === "install_card" && a.source === "guest" &&
      a.payload?.hostOnCardId === host);
  }
  if (concealed) ready.cardInstances[drive ? one : "guest"]!.faceup = false;
  const accessed = accessRig(ready);
  const selected = drive ? accessed : applyChoices(accessed, "corp",
    programs.map(id => accessed.pendingChoice!.options.find(o => o.value === id)!.id));
  if (mode === "direct") return { initial, result: selected };
  if (mode === "pass") return { initial, result: applyChoice(selected, "runner", "pass") };
  const using = selected.pendingChoice!.options.find(o => o.id !== "pass")!;
  const choosing = applyChoice(selected, "runner", using.id);
  return { initial: concealed ? ready : initial, result: applyChoice(choosing, "runner", drive ? one : "guest") };
}

export function rigTrashAccess(
  programs: number, decks: boolean, protection?: 1296 | 1298 | 398, tags = 4, concealed = false,
) {
  const { state: initial } = decks ? dualDecks(true) : roundhouseStart({ removal: true });
  initial.runner.tags = tags;
  const installed = [257, 271, 274].slice(0, programs).map(id => installRunnerProgramForTest(initial, id));
  if (concealed) initial.cardInstances[installed[0]!]!.faceup = false;
  if (protection) {
    addRunnerHandCard(initial, "protection", protection);
    installRunnerResourceForTest(initial, protection);
  }
  const accessed = accessRig(initial);
  const selected = programs > 2 && tags >= 4 ? applyChoices(accessed, "corp",
    [installed[2], installed[0]].map(id => accessed.pendingChoice!.options.find(o => o.value === id)!.id),
  ) : accessed;
  const result = protection === 398 ? applyChoice(selected, "runner", "pass") : selected;
  return { initial, accessed, selected, result };
}

export function sharedDeckTargets(hostFirst: boolean, insured: boolean, copies: boolean) {
  const { state, source, second, another } = dualDecks(false, copies);
  addRunnerHandCard(state, "licence", 1298);
  installRunnerResourceForTest(state, 1298);
  if (insured) {
    addRunnerHandCard(state, "policy", 398);
    installRunnerResourceForTest(state, 398);
  }
  state.runner.tags = 1;
  const initial = toCorpTurnFromRunnerMain(state);
  initial.corp.credits = 40;
  const op = addCorpCardToHqForTest(initial, 511, "batch");
  const targets = hostFirst ? [source, second] : [second, source];
  if (another) targets.push(another);
  const offered = apply(initial, "corp", a => a.type === "play_operation" &&
    a.source === op && a.payload?.hardwareTrashByCounterTrashCount === targets.length);
  const selected = applyChoices(offered, "corp", targets.map(id =>
    offered.pendingChoice!.options.find(o => o.value === id)!.id));
  const result = insured ? applyChoice(selected, "runner", "pass") : selected;
  return { initial, targets, result };
}

export function deckHostTrace(parked: boolean, license: boolean, held = false) {
  const initial = toRunnerTurn(MECHANIC_SMOKE_GAMES.traceTags("spotcheck-440"));
  initial.runner.credits = 50;
  initial.corp.credits = 20;
  addRunnerHandCard(initial, "house", 1051);
  addRunnerHandCard(initial, "active", 1054);
  if (parked) addRunnerHandCard(initial, "parked", 1053);
  addRunnerHandCard(initial, "policy", 398);
  installRunnerResourceForTest(initial, 398);
  if (license) {
    addRunnerHandCard(initial, "license", 1298);
    installRunnerResourceForTest(initial, 1298);
  }
  const host = installRunnerHardwareForTest(initial, 1051);
  const ice = putCorpIceOnServer(initial, "rd", 440);
  let ready = apply(initial, "runner", a => a.type === "install_card" &&
    a.source === (parked ? "parked" : "active") && a.payload?.deckHostId === host);
  if (parked) {
    const opened = apply(ready, "runner", a => a.source === host &&
      a.payload?.cardImplementationEffectKind === "park_and_switch_hosted_deck");
    ready = applyChoice(opened, "runner", "install:active");
  }
  // With the licence the only cards in the grip at damage time are the two
  // returned cards. Discarding both must not reveal their fate via the host.
  for (const id of ready.runner.grip.slice()) {
    removeFromAllZones(ready, id);
    ready.runner.heap.push(id);
    ready.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
  }
  const start = basicInjectionRun(ready);
  const rez = apply(start, "corp", a => a.type === "rez_ice" && a.source === ice);
  const trace = apply(rez, "runner", a => a.type === "continue_run");
  const bid = applyChoice(trace, "corp", "bid_6");
  const hit = applyChoice(bid, "runner", "bid_0");
  const chosen = applyChoice(hit, "corp", "hardware_" + host);
  if (held) chosen.reinforcedWindowHold = { runner: true };
  const lost = applyChoice(chosen, "runner", "pass");
  const result = held ? applyChoice(lost, "runner", "pass") : lost;
  return { ready, chosen, lost, result };
}

export function prototypeTrace(second: boolean, held: boolean) {
  const initial = toRunnerTurn(MECHANIC_SMOKE_GAMES.traceTags("spotcheck-440"));
  initial.runner.credits = 50;
  initial.corp.credits = 20;
  addRunnerHandCard(initial, "jukebox", 1052);
  addRunnerHandCard(initial, "active", 1182);
  if (second) addRunnerHandCard(initial, "parked", 1182);
  const host = installRunnerHardwareForTest(initial, 1052);
  const ice = putCorpIceOnServer(initial, "rd", 440);
  const install = (state: typeof initial, card: string) => apply(state, "runner", a =>
    a.type === "install_card" && a.source === card && a.payload?.hostOnCardId === host);
  const active = install(second ? install(initial, "parked") : initial, "active");
  const start = basicInjectionRun(active);
  const rez = apply(start, "corp", a => a.type === "rez_ice" && a.source === ice);
  const trace = apply(rez, "runner", a => a.type === "continue_run");
  const bid = applyChoice(trace, "corp", "bid_6");
  const hit = applyChoice(bid, "runner", "bid_0");
  const chosen = applyChoice(hit, "corp", "hardware_" + host);
  for (const id of chosen.runner.grip.slice(1)) {
    removeFromAllZones(chosen, id);
    chosen.runner.heap.push(id);
    chosen.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
  }
  if (held) chosen.reinforcedWindowHold = { runner: true };
  const option = chosen.pendingChoice!.options.find(o => o.id !== "pass")!;
  const selecting = applyChoice(chosen, "runner", option.id);
  const returned = applyChoice(selecting, "runner", "active");
  const result = held ? applyChoice(returned, "runner", "pass") : returned;
  return { chosen, returned, result };
}

export function programLostOnLaterRun() {
  const initial = toRunnerTurn(MECHANIC_SMOKE_GAMES.traceTags("spotcheck-440"));
  initial.runner.credits = 50;
  initial.corp.credits = 50;
  addRunnerHandCard(initial, "chip", 197);
  addRunnerHandCard(initial, "guest", 248);
  addRunnerHandCard(initial, "shield", 1296);
  addRunnerHandCard(initial, "umbrella", 398);
  const chip = installRunnerHardwareForTest(initial, 197);
  installRunnerResourceForTest(initial, 1296);
  installRunnerResourceForTest(initial, 398);
  addCorpCardToHqForTest(initial, 435, "later");
  putCorpIceOnServer(initial, "rd", 440);
  putCorpIceOnServer(initial, "hq", 435);
  const run = (state: typeof initial, server: "rd" | "hq") => {
    const start = basicInjectionRun(state, server);
    const rez = apply(start, "corp", a => a.type === "rez_ice");
    return apply(rez, "runner", a => a.type === "continue_run");
  };
  const bid = applyChoice(run(initial, "rd"), "corp", "bid_6");
  const hit = applyChoice(bid, "runner", "bid_0");
  const shielded = applyChoice(hit, "corp", "hardware_" + chip);
  const installed = apply(shielded, "runner", a => a.type === "install_card" && a.source === "guest" &&
    a.payload?.hostOnCardId === chip);
  const chosen = applyChoice(run(installed, "hq"), "corp", "card_guest");
  const result = applyChoice(chosen, "runner", "pass");
  return { initial, result };
}

export function spinChipSelection(source?: 398 | 1296 | 1298, twice = false, emptyCopy = false) {
  const initial = toRunnerTurn(MECHANIC_SMOKE_GAMES.traceTags("spotcheck-440"));
  initial.runner.credits = 50;
  initial.corp.credits = 20;
  if (emptyCopy) {
    addRunnerHandCard(initial, "other-chip", 197);
    installRunnerHardwareForTest(initial, 197);
  }
  addRunnerHandCard(initial, "chip", 197);
  addRunnerHandCard(initial, "guest", 248);
  if (source) {
    addRunnerHandCard(initial, "umbrella", source);
    installRunnerResourceForTest(initial, source);
  }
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
  return { initial, hit, selected };
}

export function spinChipTrace(protect: "pass" | "chip" | "guest", twice = false) {
  const { initial, selected } = spinChipSelection(398, twice);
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
