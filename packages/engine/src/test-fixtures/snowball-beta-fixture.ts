import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
  CARD_DEFINITIONS_BY_ID,
} from "../index";
import type {
  GameState,
  LegalAction,
  PlayerAction,
  CardInstanceId,
  DeckDefinition,
} from "@netgrid/shared";
import { toRunnerTurnFromCorpMain } from "./mechanic-smoke-fixtures";
import {
  addInstalledRunnerProgramForTest,
  addRezzedCorpIceForTest,
} from "./index-test-helpers";
import { removeFromAllZones } from "../game/state/zone-mutation";

export function offer(
  s: GameState,
  type: LegalAction["type"],
  pred: (a: LegalAction) => boolean = () => true,
) {
  const a = [
    ...getLegalActions(s, "runner"),
    ...getLegalActions(s, "corp"),
  ].find((a) => a.type === type && pred(a));
  if (!a)
    throw Error(
      JSON.stringify({
        missing: type,
        timing: s.timingPoint,
        actions: getLegalActions(s, s.activeSide),
      }),
    );
  return a;
}
export function apply(
  s: GameState,
  a: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  const r = applyAction(s, {
    matchId: s.matchId,
    side: a.side,
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!r.ok) throw Error(JSON.stringify(r.error));
  const validation = validateGameState(r.state);
  if (!validation.ok) throw Error(JSON.stringify(validation));
  return r.state;
}
export function nextEncounter(s: GameState) {
  for (let n = 0; n < 8 && s.run?.phase !== "encounter_ice"; n++) {
    const a = [
      ...getLegalActions(s, "corp"),
      ...getLegalActions(s, "runner"),
    ].find((a) => a.type === "decline_rez" || a.type === "continue_run");
    if (!a) throw Error("snowball_encounter_unreachable:" + s.timingPoint);
    s = apply(s, a);
  }
  if (s.run?.phase !== "encounter_ice")
    throw Error("snowball_encounter_missing");
  return s;
}
export function begin(s: GameState) {
  return nextEncounter(
    apply(
      s,
      offer(s, "start_run", (a) => a.payload?.serverId === "rd"),
    ),
  );
}
export function fixture(
  options: {
    copies?: number;
    cloaks?: number;
    strength?: number;
    iceDefinitionId?: number;
    corpDeck?: DeckDefinition;
    runnerDeck?: DeckDefinition;
    twoIce?: boolean;
  } = {},
) {
  let s = createGameAfterSetup({
    seed: "snowball-beta-native",
    ...(options.corpDeck ? { corpDeck: options.corpDeck } : {}),
    ...(options.runnerDeck ? { runnerDeck: options.runnerDeck } : {}),
  });
  s = apply(s, offer(s, "mandatory_draw"));
  s = toRunnerTurnFromCorpMain(s);
  s.runner.credits = 60;
  const ids: CardInstanceId[] = [];
  for (const [definition, count] of [
    [1044, options.copies ?? 1],
    [223, options.cloaks ?? 1],
  ]) {
    for (let i = 0; i < count!; i++) {
      const id = addInstalledRunnerProgramForTest(s, definition!, "beta-" + i);
      removeFromAllZones(s, id);
      s.runner.grip.push(id);
      s.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
      ids.push(id);
    }
  }
  const installBefore = structuredClone(s);
  for (const id of ids)
    s = apply(
      s,
      offer(s, "install_card", (a) => a.source === id),
    );
  const wall = Object.values(CARD_DEFINITIONS_BY_ID).find(
    (d) => d.title === "Wall of Static",
  )!;
  if (options.twoIce) {
    const inner = addRezzedCorpIceForTest(s, wall.id, "rd", "inner");
    s.cardInstances[inner]!.strengthModifier = -(wall.strength ?? 0);
  }
  const iceDefinitionId = options.iceDefinitionId ?? 1027;
  const ice = addRezzedCorpIceForTest(s, iceDefinitionId, "rd", "outer");
  s.cardInstances[ice]!.strengthModifier =
    (options.strength ?? 0) -
    (CARD_DEFINITIONS_BY_ID[iceDefinitionId]!.strength ?? 0);
  return {
    state: s,
    before: structuredClone(s),
    installBefore,
    ice,
    breaker: ids[0]!,
    copies: ids.filter((id) => s.cardInstances[id]!.definitionId === 1044),
    cloaks: ids.filter((id) => s.cardInstances[id]!.definitionId === 223),
  };
}
export function breakOne(s: GameState, breaker: CardInstanceId, index: number) {
  return apply(
    s,
    offer(
      s,
      "break_subroutine",
      (a) =>
        a.payload?.breakerId === breaker &&
        a.payload?.subroutineIndex === index,
    ),
  );
}
export function pump(s: GameState, breaker: CardInstanceId) {
  return apply(
    s,
    offer(s, "pump_breaker", (a) => a.payload?.breakerId === breaker),
  );
}
export function strength(s: GameState, id: CardInstanceId) {
  return getPlayerView(s, "runner").own.rig!.find((c) => c.instanceId === id)!
    .strength;
}
export function endRun(s: GameState, finishAccess = false) {
  for (let n = 0; s.run && n < 20; n++) {
    if (s.pendingChoice) {
      const c = s.pendingChoice;
      s = apply(s, offer(s, "resolve_choice"), {
        choiceId: c.choiceId,
        selectedOptionIds: [c.options[0]!.id],
      });
    } else {
      const actions = [
        ...getLegalActions(s, "runner"),
        ...getLegalActions(s, "corp"),
      ];
      const a =
        (!finishAccess
          ? actions.find((a) => a.type === "jack_out")
          : undefined) ??
        actions.find((a) =>
          [
            "continue_run",
            "decline_rez",
            "access_card",
            "decline_trash",
            "steal_agenda",
          ].includes(a.type),
        );
      if (!a) throw Error("snowball_end_missing:" + s.timingPoint);
      s = apply(s, a);
    }
  }
  if (s.run) throw Error("snowball_end_limit");
  return s;
}
export function replay(before: GameState, after: GameState) {
  const r = replayEvents(before, after.eventLog.slice(before.eventLog.length));
  if (!r.ok || hashState(r.state) !== hashState(after))
    throw Error("snowball_replay_failed:" + JSON.stringify(r));
}
