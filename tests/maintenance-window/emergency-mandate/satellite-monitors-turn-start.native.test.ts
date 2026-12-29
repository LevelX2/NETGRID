import { expect, test } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  validateGameState,
} from "../../../packages/engine/src/index";
import type { GameState } from "../../../packages/shared/src/index";
import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { apply, choice, fixture, offer, replay } from "./fixture";

function prepare(reward = false) {
  let state = fixture(1, true, true);
  addRezzedCorpRootForTest(state, 25, "r1", "satellite-damage");
  if (reward) {
    // Controlled fixture addition; the resource itself is installed natively.
    const id = "r2-first-damage-reward";
    state.cardInstances[id] = {
      instanceId: id,
      definitionId: 732,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: "grip" },
      faceup: false,
      rezzed: false,
      advancementCounters: 0,
      strengthModifier: 0,
    };
    state.runner.grip.push(id);
    state = apply(
      state,
      offer(state, (a) => a.type === "install_card" && a.source === id),
    );
  }
  // Controlled genuine fixture history count, not sixteen newly played runs.
  state.runnerTurnFlags = {
    ...state.runnerTurnFlags!,
    runAttemptsThisTurn: 16,
  };
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  return state;
}
function start(state: GameState) {
  const initial = structuredClone(state);
  const randomBefore = state.randomDrawRecords.length;
  state = apply(
    state,
    offer(state, (a) => a.type === "end_turn" && a.side === "runner"),
  );
  if (state.pendingChoice?.source === "discard_phase") {
    const discard = state.pendingChoice;
    state = apply(
      state,
      offer(state, (a) => a.type === "resolve_choice"),
      {
        choiceId: discard.choiceId,
        selectedOptionIds: discard.options
          .slice(0, discard.minSelections)
          .map((o) => o.id),
      },
    );
  }
  expect(state.pendingChoice?.source).toBe("corp.start_turn_tag_roll");
  expect(
    getLegalActions(state, "corp").some((a) => a.type === "resolve_choice"),
  ).toBe(true);
  expect(state.pendingChoice?.options.some((o) => o.id === "use")).toBe(true);
  const opened = state.eventLog.at(-1)!.publicPayload.turnStartTagRollOpened!;
  const tagsBefore = state.runner.tags;
  state = choice(state, "use");
  const continuation = state.pendingAddTagContinuation;
  if (continuation?.kind !== "corp_start_turn")
    throw Error("fixture expected native damage suspension");
  const received = continuation.receivedTags!;
  expect(received).toBeGreaterThan(0);
  expect(state.runner.tags).toBe(tagsBefore + received);
  expect(state.randomDrawRecords).toHaveLength(
    randomBefore + opened.runAttempts,
  );
  expect(state.eventModificationWindow?.eventType).toBe("damage");
  expect(state.pendingTagDamageReactions?.resolving?.sourceDefinitionId).toBe(
    724,
  );
  expect(state.eventLog.at(-1)?.publicPayload.turnStartTagRollDecision).toEqual(
    { ...opened, decision: "use", pending: true, rolls: continuation.dieRolls },
  );
  expect(
    state.eventLog
      .at(-1)
      ?.publicPayload.resolvedEffects?.some((e) => e.turnStartTagRoll),
  ).not.toBe(true);
  expect(state.eventLog.at(-1)?.publicPayload.resolvedEffects).toContainEqual(
    expect.objectContaining({
      kind: "damage_pending",
      sourceDefinitionId: 724,
    }),
  );
  return {
    initial,
    state,
    opened,
    received,
    tagsBefore,
    rolls: continuation.dieRolls,
  };
}
function resume(state: GameState, selected: string) {
  const restored = choice(JSON.parse(JSON.stringify(state)), selected);
  const live = choice(state, selected);
  expect(hashState(restored)).toBe(hashState(live));
  expect(restored.randomDrawRecords).toEqual(live.randomDrawRecords);
  expect(validateGameState(live)).toEqual({ ok: true, errors: [] });
  return live;
}
function respondToDamage(state: GameState, prevent: number) {
  const before = state.runner.grip.length;
  let selected = false;
  for (
    let i = 0;
    i < 4 && state.eventModificationWindow?.eventType === "damage";
    i++
  ) {
    const options = state.pendingChoice!.options;
    const shield = options.find(
      (o) =>
        o.metadata?.optionKind === "prevent_damage" &&
        o.metadata.amount === prevent &&
        typeof o.metadata.sourceCardInstanceId === "string" &&
        state.cardInstances[o.metadata.sourceCardInstanceId]?.definitionId ===
          273,
    );
    const id = prevent && shield && !selected ? shield.id : "pass";
    if (id !== "pass") selected = true;
    expect(options.some((o) => o.id === id)).toBe(true);
    state = resume(state, id);
  }
  expect(state.eventModificationWindow).toBeUndefined();
  if (prevent) expect(selected).toBe(true);
  expect(state.runner.grip.length).toBe(before - (2 - prevent));
  return state;
}
function terminal(open: ReturnType<typeof start>, state: GameState) {
  const events = state.eventLog.slice(open.initial.eventLog.length);
  const receipts = events.flatMap((e) =>
    (e.publicPayload.chronicleParts ?? []).filter(
      (p) =>
        p.receipt.kind === "turnStartTagRoll" &&
        p.originStateVersion === open.opened.originStateVersion,
    ),
  );
  expect(receipts.map((p) => [p.step, p.status])).toEqual([
    [0, "open"],
    [1, "open"],
    [2, "completed"],
  ]);
  const actual = events.flatMap((e) =>
    (e.publicPayload.resolvedEffects ?? []).filter(
      (v) =>
        v.turnStartTagRoll?.originStateVersion ===
        open.opened.originStateVersion,
    ),
  );
  expect(actual).toHaveLength(1);
  expect(actual[0]).toMatchObject({
    sourceDefinitionId: 25,
    kind: "add_tags",
    amount: open.received,
    tagsAdded: open.received,
    dieRolls: open.rolls.join(","),
    turnStartTagRoll: open.opened,
  });
  expect(state.runner.tags).toBe(open.tagsBefore + open.received);
  expect(state.pendingAddTagContinuation).toBeUndefined();
  expect(state.pendingFirstDamageRewards).toBeUndefined();
  for (const side of ["corp", "runner"] as const) {
    const effects = getPlayerView(state, side).publicEvents.flatMap(
      (e) => e.publicPayload.resolvedEffects ?? [],
    );
    expect(
      effects.filter(
        (v) =>
          v.turnStartTagRoll?.originStateVersion ===
          open.opened.originStateVersion,
      ),
    ).toHaveLength(1);
  }
  replay(open.initial, state);
}

test.each([0, 1, 2])(
  "publishes the accepted Satellite Monitors roll while native Emergency Mandate damage remains open (prevent %s)",
  (prevent) => {
    const open = start(prepare());
    const done = respondToDamage(open.state, prevent);
    const effects = done.eventLog
      .slice(open.state.eventLog.length)
      .flatMap((e) => e.publicPayload.resolvedEffects ?? []);
    expect(
      effects.filter(
        (e) => e.sourceDefinitionId === 724 && e.kind === "damage",
      ),
    ).toEqual([
      expect.objectContaining({
        amount: 2 - prevent,
        cardsTrashed: 2 - prevent,
      }),
    ]);
    terminal(open, done);
  },
);

test.each(["decline", "draw"])(
  "keeps the native received roll across the first-damage reward (%s)",
  (selected) => {
    const open = start(prepare(true));
    const parked = respondToDamage(open.state, 0);
    expect(parked.pendingChoice?.source).toBe("damage.first_suffered_draw");
    expect(parked.pendingChoice?.sourceCardDefinitionId).toBe(732);
    expect(
      parked.pendingFirstDamageRewards?.tagReturn?.continuation,
    ).toMatchObject({
      kind: "corp_start_turn",
      receivedTags: open.received,
      dieRolls: open.rolls,
    });
    expect(parked.pendingAddTagContinuation).toBeUndefined();
    const normalized = structuredClone(parked);
    const continuation =
      normalized.pendingFirstDamageRewards?.tagReturn?.continuation;
    if (
      continuation?.kind !== "corp_start_turn" ||
      !continuation.turnStartTagRollChronicle
    )
      throw Error("fixture expected parked presentation origin");
    delete continuation.turnStartTagRollChronicle;
    expect(hashState(normalized)).toBe(hashState(parked));
    // Controlled corrupt mechanical operand is deliberately still hashed.
    continuation.receivedTags = 0;
    expect(hashState(normalized)).not.toBe(hashState(parked));
    expect(
      parked.eventLog
        .slice(open.initial.eventLog.length)
        .flatMap((e) => e.publicPayload.resolvedEffects ?? [])
        .some((e) => e.turnStartTagRoll),
    ).toBe(false);
    const done = resume(parked, selected);
    expect(done.runner.grip.length).toBe(
      parked.runner.grip.length + (selected === "draw" ? 1 : 0),
    );
    terminal(open, done);
  },
);
