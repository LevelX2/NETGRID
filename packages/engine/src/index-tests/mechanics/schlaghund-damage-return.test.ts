import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import { schlaghundHit } from "../../test-fixtures/schlaghund-damage";
import { installRunnerHardwareForTest } from "../../test-fixtures/mechanic-smoke-fixtures";
import { setGripCount } from "../../test-fixtures/first-damage-reward-fixture";
import {
  apply,
  applyChoice,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpRootForTest } from "../../test-fixtures/index-test-helpers";

function replay(initial: GameState, end: GameState) {
  expect(validateGameState(initial).errors).toEqual([]);
  expect(validateGameState(end).errors).toEqual([]);
  const result = replayEvents(
    initial,
    end.eventLog.slice(initial.eventLog.length),
  );
  expect(result.ok).toBe(true);
  expect(hashState(result.state)).toBe(hashState(end));
  expect(result.state.randomDrawRecords).toEqual(end.randomDrawRecords);
}

function checkTrash(initial: GameState, end: GameState, id: string) {
  expect(end.corp.archives.filter((v) => v === id)).toHaveLength(1);
  expect(end.corp.servers.some((s) => s.root.includes(id))).toBe(false);
  expect(end.pendingChoice).toBeUndefined();
  expect(end.executionStack).toBeUndefined();
  expect(end.corp.clicks).toBe(initial.corp.clicks - 1);
  for (const side of ["corp", "runner"] as const) {
    const effects = getPlayerView(end, side)
      .publicEvents.slice(initial.eventLog.length)
      .flatMap((e) => e.publicPayload.resolvedEffects ?? []);
    expect(
      effects.filter(
        (e) => e.kind === "trash_source" && e.sourceDefinitionId === 551,
      ),
    ).toMatchObject([{ side: "corp", amount: 1 }]);
  }
  replay(initial, end);
}

it("trashes the hit source exactly once after a lethal packet is replaced", () => {
  const { initial, opened, id } = schlaghundHit();
  expect(opened.executionStack).toMatchObject([
    { kind: "trash_damage_source", sourceCardId: id },
  ]);
  const option = opened.pendingChoice!.options.find((o) => o.id !== "pass")!;
  const restored = JSON.parse(JSON.stringify(opened)) as GameState;
  const end = applyChoice(restored, "runner", option.id);
  expect(end.winner).toBeNull();
  expect(end.eventLog.at(-1)?.publicPayload.replacementOutcome).toBe(
    "replaced",
  );
  expect(end.randomDrawRecords).toEqual(opened.randomDrawRecords);
  checkTrash(initial, end, id);
  replay(restored, end);
});

it("drops the dependent trash on a flatline", () => {
  const { initial, opened, id } = schlaghundHit();
  const end = applyChoice(opened, "runner", "pass");
  expect(end.winner).toBe("corp");
  expect(end.gameEndReason).toBe("flatline");
  expect(end.executionStack).toBeUndefined();
  expect(end.corp.archives).not.toContain(id);
  expect(end.eventLog.at(-1)?.publicPayload).toMatchObject({
    damageAmount: 10,
    cardsTrashed: 3,
    flatline: true,
  });
  replay(initial, end);
});

it.each([false, true])(
  "waits for the first-damage choice after a hit (hidden response %s)",
  (response) => {
    const { initial, opened, id } = schlaghundHit({
      grip: 10,
      replacement: false,
      pharmacy: true,
      response,
    });
    const reward = response ? applyChoice(opened, "runner", "pass") : opened;
    expect(reward.pendingChoice?.source).toBe("damage.first_suffered_draw");
    expect(reward.corp.archives).not.toContain(id);
    const end = applyChoice(reward, "runner", "draw");
    expect(end.runner.grip).toHaveLength(1);
    expect(end.randomCounter - initial.randomCounter).toBe(11);
    checkTrash(initial, end, id);
    replay(reward, end);
  },
);

it("trashes after a standalone post-meat reaction", () => {
  const { initial, opened, id } = schlaghundHit({
    grip: 10,
    replacement: false,
    response: true,
  });
  expect(opened.pendingChoice?.source).toContain(
    "hidden_resource.post_meat_damage",
  );
  const end = applyChoice(opened, "runner", "pass");
  checkTrash(initial, end, id);
});

it("resolves only the rolled hit and does not roll again after prevention", () => {
  const { initial, opened, id } = schlaghundHit({
    grip: 10,
    replacement: false,
    fridge: true,
  });
  expect(opened.pendingChoice?.presentationKey).toBe("damage_prevention");
  const option = opened.pendingChoice!.options.find((o) => o.id !== "pass")!;
  let end = applyChoice(opened, "runner", option.id);
  if (end.pendingChoice) end = applyChoice(end, "runner", "pass");
  expect(end.runner.grip).toHaveLength(1);
  expect(end.randomCounter - initial.randomCounter).toBe(10);
  checkTrash(initial, end, id);
});

it.each([
  { boost: false, defend: true },
  { boost: true, defend: true },
  { boost: false, defend: false },
  { boost: true, defend: false },
])(
  "offers a lifesaving marker after Cybertech (boost $boost, defend $defend)",
  ({ boost, defend }) => {
    const grip = boost ? 10 : 9;
    const { initial, id } = schlaghundHit({
      grip,
      replacement: false,
      fridge: true,
    });
    const fridge = initial.runner.rig.hardware.find(
      (card) => initial.cardInstances[card]!.definitionId === 333,
    )!;
    initial.cardInstances[fridge]!.counters = { ablative: 1 };
    const tank = addRezzedCorpRootForTest(initial, 113, "r2", "think_tank");
    initial.cardInstances[tank]!.advancementCounters = 2;
    const opened = apply(
      initial,
      "corp",
      (a) => a.payload?.v1921AssetAbility === "schlaghund_tag_damage",
    );
    expect(opened.pendingChoice?.side).toBe("corp");
    const waiting = applyChoice(
      opened,
      "corp",
      boost ? `cybertech_meat_damage_boost_${tank}` : "pass",
    );
    expect(waiting.pendingChoice?.side).toBe("runner");
    expect(waiting.imminentEvent!.payload.amount).toBe(grip + 1);
    expect(waiting.randomDrawRecords).toEqual(opened.randomDrawRecords);
    expect(waiting.corp.archives).not.toContain(id);
    expect(validateGameState(waiting).errors).toEqual([]);
    const marker = waiting.pendingChoice!.options.find((o) => o.id !== "pass")!;
    const end = applyChoice(waiting, "runner", defend ? marker.id : "pass");
    expect(end.cardInstances[tank]!.advancementCounters).toBe(boost ? 1 : 2);
    expect(end.runner.grip).toHaveLength(0);
    expect(end.cardInstances[fridge]!.counters?.ablative ?? 0).toBe(
      defend ? 0 : 1,
    );
    expect(end.randomCounter - initial.randomCounter).toBe(grip + 1);
    expect(end.executionStack).toBeUndefined();
    if (defend) {
      expect(end.winner).toBeNull();
      checkTrash(initial, end, id);
    } else {
      expect(end.winner).toBe("corp");
      expect(end.gameEndReason).toBe("flatline");
      expect(end.corp.archives).not.toContain(id);
      replay(initial, end);
    }
    replay(waiting, end);
  },
);

it.each([false, true])(
  "charges Full Body Conversion once before repeatable prevention (boost %s)",
  (boost) => {
    const { initial, id } = schlaghundHit({
      grip: 10,
      fridge: true,
      replacement: false,
      extraRunnerCards: [339],
    });
    installRunnerHardwareForTest(initial, 339);
    const fridge = initial.runner.rig.hardware.find(
      (card) => initial.cardInstances[card]!.definitionId === 333,
    )!;
    initial.cardInstances[fridge]!.counters = { ablative: 2 };
    const tank = addRezzedCorpRootForTest(initial, 113, "r2", "think_tank");
    initial.cardInstances[tank]!.advancementCounters = 2;
    const hit = apply(
      initial,
      "corp",
      (a) => a.payload?.v1921AssetAbility === "schlaghund_tag_damage",
    );
    const price = applyChoice(
      hit,
      "corp",
      boost ? `cybertech_meat_damage_boost_${tank}` : "pass",
    );
    const paid = applyChoice(price, "corp", "damage_prevention_bypass_pay_3");
    expect(paid.corp.credits).toBe(price.corp.credits - 3);
    const marker = paid.pendingChoice!.options.find((o) => o.id !== "pass")!;
    const partial = applyChoice(paid, "runner", marker.id);
    expect(partial.imminentEvent!.payload.amount).toBe(2);
    expect(partial.pendingChoice?.side).toBe("runner");
    const end = applyChoice(partial, "runner", "pass");
    expect(end.runner.grip).toHaveLength(initial.runner.grip.length - 2);
    expect(end.corp.credits).toBe(paid.corp.credits);
    expect(end.cardInstances[tank]!.advancementCounters).toBe(boost ? 1 : 2);
    checkTrash(initial, end, id);
  },
);

it.each([false, true])(
  "holds the first empty prevention after the boost decision (%s)",
  (boost) => {
    const { initial, id } = schlaghundHit({ grip: 11, replacement: false });
    initial.reinforcedWindowHold = { runner: true };
    const tank = addRezzedCorpRootForTest(initial, 113, "r2", "think_tank");
    initial.cardInstances[tank]!.advancementCounters = 1;
    const hit = apply(
      initial,
      "corp",
      (a) => a.payload?.v1921AssetAbility === "schlaghund_tag_damage",
    );
    const price = applyChoice(hit, "runner", "pass");
    const waiting = applyChoice(
      price,
      "corp",
      boost ? `cybertech_meat_damage_boost_${tank}` : "pass",
    );
    expect(waiting.pendingChoice?.source).toBe(
      "v120.event_modification.prevent",
    );
    expect(waiting.pendingChoice?.options.map((o) => o.id)).toEqual(["pass"]);
    const end = applyChoice(waiting, "runner", "pass");
    expect(end.runner.grip).toHaveLength(boost ? 0 : 1);
    checkTrash(initial, end, id);
  },
);

it("does not prevent the paid remainder a second time when the Corp has no credits left", () => {
  const { initial, id } = schlaghundHit({
    grip: 1,
    fridge: true,
    replacement: false,
    extraRunnerCards: [339],
  });
  installRunnerHardwareForTest(initial, 339);
  setGripCount(initial, 1);
  initial.corp.credits = 3;
  const fridge = initial.runner.rig.hardware.find(
    (card) => initial.cardInstances[card]!.definitionId === 333,
  )!;
  initial.cardInstances[fridge]!.counters = { ablative: 1 };
  const hit = apply(
    initial,
    "corp",
    (a) => a.payload?.v1921AssetAbility === "schlaghund_tag_damage",
  );
  const paid = applyChoice(hit, "corp", "damage_prevention_bypass_pay_3");
  const marker = paid.pendingChoice!.options.find((o) => o.id !== "pass")!;
  const end = applyChoice(paid, "runner", marker.id);
  expect(end.winner).toBe("corp");
  expect(end.gameEndReason).toBe("flatline");
  expect(end.corp.credits).toBe(0);
  expect(end.corp.archives).not.toContain(id);
  expect(end.executionStack).toBeUndefined();
  replay(initial, end);
});

it("keeps the original source after a missed roll", () => {
  const { initial, opened, id } = schlaghundHit({ tags: 0 });
  expect(opened.randomCounter - initial.randomCounter).toBe(1);
  expect(opened.executionStack).toBeUndefined();
  expect(opened.corp.archives).not.toContain(id);
  expect(opened.runner.grip).toEqual(initial.runner.grip);
  replay(initial, opened);
});

it("attributes the trash after a Runner response to the Corp even with Poppy installed", () => {
  const { initial, opened, id } = schlaghundHit({
    grip: 10,
    replacement: false,
    response: true,
    poppy: true,
  });
  const end = applyChoice(opened, "runner", "pass");
  expect(end.runner.credits).toBe(initial.runner.credits);
  checkTrash(initial, end, id);
});

it("keeps the active hidden reaction and the Corp trash separate", () => {
  const { initial, opened, id } = schlaghundHit({
    grip: 10,
    replacement: false,
    response: true,
    archiveService: true,
  });
  const response = opened.pendingChoice!.options.find((o) => o.id !== "pass")!;
  const end = applyChoice(opened, "runner", response.id);
  expect(end.runner.credits).toBe(initial.runner.credits + 1);
  expect(end.archiveService?.latestCompletedTrash?.cardIds).toEqual([id]);
  expect(end.corp.hq).toHaveLength(initial.corp.hq.length - 2);
  expect(end.eventLog.at(-1)?.publicPayload).toMatchObject({
    discardedHqCount: 2,
    sourceDefinitionId: 199,
    archiveServiceTrashedDefinitionIds: "551",
    archiveServiceRunnerCredits: 1,
  });
  checkTrash(initial, end, id);
});

it.each(["definition", "terminal", "event", "copy", "amount", "type"])(
  "rejects a changed %s binding before returning from damage",
  (part) => {
    const { opened } = schlaghundHit(
      part === "event" || part === "copy"
        ? { grip: 10, replacement: false, response: true }
        : {},
    );
    const action = getLegalActions(opened, "runner").find(
      (a) => a.type === "resolve_choice",
    )!;
    const frame = opened.executionStack![0]!;
    if (frame.kind !== "trash_damage_source") throw Error("missing_damage_source");
    if (part === "definition") frame.sourceDefinitionId = 557;
    if (part === "amount") opened.imminentEvent!.payload.amount = 1;
    if (part === "type") opened.imminentEvent!.payload.damageType = "net";
    if (part === "terminal") Object.assign(frame, { step: "finish_damage" });
    if (part === "event") frame.damageId = "damage.999.551";
    if (part === "copy") {
      const original = opened.cardInstances[frame.sourceCardId]!;
      const other = "second_dog";
      opened.cardInstances[other] = {
        ...original,
        instanceId: other,
        zone: { side: "corp", zone: "serverRoot", serverId: "r2" },
      };
      opened.corp.servers.push({
        id: "r2",
        kind: "remote",
        label: "Remote 2",
        root: [other],
        ice: [],
      });
      expect(validateGameState(opened).errors).toEqual([]);
      frame.sourceCardId = other;
    }
    const before = structuredClone(opened);
    const result = applyAction(opened, {
      matchId: opened.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: opened.stateVersion,
      selectedChoices: {
        choiceId: opened.pendingChoice!.choiceId,
        selectedOptionIds: ["pass"],
      },
    });
    expect(result.ok).toBe(false);
    expect(opened).toEqual(before);
    expect(validateGameState(opened).ok).toBe(false);
  },
);
