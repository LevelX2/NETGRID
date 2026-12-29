import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashGameState,
  replayEvents,
} from "../../../packages/engine/src/index";
import { moveCorpCardToHq } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { fixture, play, distribute, apply, offered, CARD } from "./fixture";

it.each([1, 2])(
  "places %i on the first newly installed hidden target and the rest on a different fort",
  (firstAmount) => {
    const f = fixture();
    const before = structuredClone(f.state);
    const opened = play(f.state, f.source);
    expect(opened.corp.credits).toBe(before.corp.credits - 3);
    expect(opened.corp.clicks).toBe(before.corp.clicks - 1);
    expect(opened.pendingChoice!.options).toHaveLength(2);
    expect(getPlayerView(opened, "runner").pendingChoice).toBeUndefined();
    expect(
      getLegalActions(opened, "corp").every((a) => a.type === "resolve_choice"),
    ).toBe(true);
    const done = distribute(opened, f.first, f.second, firstAmount);
    expect(done.cardInstances[f.first]!.advancementCounters).toBe(firstAmount);
    expect(done.cardInstances[f.second]!.advancementCounters).toBe(
      3 - firstAmount,
    );
    for (const id of [f.first, f.second]) {
      expect(done.cardInstances[id]).toMatchObject({
        faceup: false,
        rezzed: false,
      });
      expect(done.corp.scoreArea).not.toContain(id);
    }
    expect(done.cardInstances[f.first]!.zone).not.toEqual(
      done.cardInstances[f.second]!.zone,
    );
    const events = done.eventLog.slice(before.eventLog.length);
    expect(events.map((e) => e.publicPayload.actionType)).toEqual([
      "play_operation",
      "resolve_choice",
    ]);
    const publicResult = events.at(-1)!.publicPayload;
    const scopeFor = (id: string) => {
      const fort = before.corp.servers.find((s) => s.root.includes(id))!;
      return {
        kind: "installed_corp_card",
        serverId: fort.id,
        area: "root",
        positionKey: `root:${fort.root.indexOf(id)}`,
      };
    };
    expect(publicResult).toMatchObject({
      sourceDefinitionId: CARD,
      addedAdvancementCounters: 3,
      targetCount: 2,
      hiddenTargetCount: 2,
      resolvedEffects: [
        {
          kind: "counter_change",
          sourceDefinitionId: CARD,
          counterMutation: {
            counterType: "advancement",
            amount: firstAmount,
            scope: scopeFor(f.first),
          },
        },
        {
          kind: "counter_change",
          sourceDefinitionId: CARD,
          counterMutation: {
            counterType: "advancement",
            amount: 3 - firstAmount,
            scope: scopeFor(f.second),
          },
        },
      ],
    });
    for (const side of ["corp", "runner"] as const) {
      const text = JSON.stringify(
        getPlayerView(done, side).publicEvents.slice(before.eventLog.length),
      );
      expect(text).not.toContain("Project Babylon");
      expect(text).not.toContain("Pacifica");
      expect(text).not.toContain(f.first);
      expect(text).not.toContain(f.second);
    }
    const replay = replayEvents(before, events);
    expect(replay.ok).toBe(true);
    expect(hashGameState(replay.state)).toBe(hashGameState(done));
    expect(done.randomCounter).toBe(before.randomCounter);
  },
);

it("requires two current eligible targets, payment and main-phase timing before spending anything", () => {
  const f = fixture();
  const action = offered(
    f.state,
    "corp",
    (a) => a.type === "play_operation" && a.source === f.source,
  );
  for (const boundary of [
    "one",
    "zero",
    "wrong_controller",
    "credits",
    "clicks",
    "timing",
    "version",
  ] as const) {
    const state = structuredClone(f.state);
    if (boundary === "one" || boundary === "zero") moveCorpCardToHq(state, 546);
    if (boundary === "zero") moveCorpCardToHq(state, 426);
    if (boundary === "wrong_controller")
      state.cardInstances[f.second]!.controller = "runner";
    if (boundary === "credits") state.corp.credits = 2;
    if (boundary === "clicks") state.corp.clicks = 0;
    if (boundary === "timing") state.activeSide = "runner";
    const before = hashGameState(state);
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion:
        state.stateVersion - (boundary === "version" ? 1 : 0),
    });
    expect(result.ok, boundary).toBe(false);
    expect(hashGameState(state)).toBe(before);
  }
});

it("rejects incomplete, repeated, third, non-installed and non-advanceable choice targets atomically", () => {
  const f = fixture();
  const opened = play(f.state, f.source);
  const action = offered(opened, "corp", (a) => a.type === "resolve_choice");
  const invalid = [
    "none",
    `${f.first}:3`,
    `${f.first}:2|${f.first}:1`,
    `${f.first}:1|${f.second}:1|${f.source}:1`,
    `${f.first}:2|${f.copy}:1`,
    `${f.first}:2|${opened.runner.identity}:1`,
  ];
  for (const value of invalid) {
    const state = structuredClone(opened);
    state.pendingChoice!.options[0]!.value = value;
    const before = hashGameState(state);
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: [state.pendingChoice!.options[0]!.id],
      },
    });
    expect(result.ok, value).toBe(false);
    expect(hashGameState(state)).toBe(before);
  }
  const before = hashGameState(opened);
  for (const selectedOptionIds of [
    [],
    ["unoffered"],
    opened.pendingChoice!.options.map((o) => o.id),
  ]) {
    expect(
      applyAction(opened, {
        matchId: opened.matchId,
        side: "corp",
        actionId: action.actionId,
        clientKnownStateVersion: opened.stateVersion,
        selectedChoices: {
          choiceId: opened.pendingChoice!.choiceId,
          selectedOptionIds,
        },
      }).ok,
    ).toBe(false);
  }
  expect(hashGameState(opened)).toBe(before);
});

it("allows repeated copies and ordinary Pacifica spending without advance actions or automatic scoring", () => {
  const f = fixture(true);
  f.state.corp.clicks = 3;
  for (const id of [f.first, f.second]) {
    f.state = apply(
      f.state,
      offered(f.state, "corp", (a) => a.type === "rez_card" && a.source === id),
    );
  }
  const before = structuredClone(f.state);
  let state = distribute(play(f.state, f.source), f.first, f.second);
  state = distribute(play(state, f.copy), f.first, f.second);
  expect(state.corp.credits).toBe(before.corp.credits - 6);
  expect(state.corp.clicks).toBe(1);
  expect(state.cardInstances[f.first]!.advancementCounters).toBe(4);
  expect(state.cardInstances[f.second]!.advancementCounters).toBe(2);
  for (const id of [f.first, f.first, f.second]) {
    state = apply(
      state,
      offered(
        state,
        "corp",
        (a) => a.type === "activated_card_ability" && a.source === id,
      ),
    );
  }
  expect(state.corp.clicks).toBe(4);
  expect(state.cardInstances[f.first]!.advancementCounters).toBe(2);
  expect(state.cardInstances[f.second]!.advancementCounters).toBe(1);
  expect(
    state.eventLog
      .slice(before.eventLog.length)
      .some((e) => e.publicPayload.actionType === "advance_card"),
  ).toBe(false);
});
