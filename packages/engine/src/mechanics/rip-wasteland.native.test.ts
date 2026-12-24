import { addRezzedCorpRootForTest } from "../test-fixtures/index-test-helpers";
import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../index";
import { maxHandSize } from "../ability-engine/effective-values";
import {
  apply,
  applyChoices,
  toCorpTurnFromRunnerMain,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  createDamageImminentEvent,
  openDamageResolutionWindow,
  resolveDamageImminentEvent,
} from "../game/damage/damage-core";
import { quoteDamagePacketSequence } from "../game/damage/damage-packet-quote";
import {
  wastelandCorpFixture,
  wastelandFixture,
} from "../../../../tests/cards/wasteland/fixture";

const solo = (id: string) => (a: ReturnType<typeof getLegalActions>[number]) =>
  a.type === "activated_card_ability" &&
  (a.source === id || a.payload?.cardId === id);
const scorched =
  (id: string) => (a: ReturnType<typeof getLegalActions>[number]) =>
    a.type === "play_operation" &&
    (a.source === id || a.payload?.cardId === id);
const receipt = (
  s: ReturnType<typeof wastelandFixture>["installed"],
  side: "runner" | "corp" = "runner",
) => getPlayerView(s, side).publicEvents.at(-1)!.publicPayload;
function sameReplay(
  base: ReturnType<typeof wastelandFixture>["installed"],
  end: typeof base,
) {
  expect(
    replayEvents(base, end.eventLog.slice(base.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(end));
}

it("spends two points across damage packets and refreshes at the next turn boundary", () => {
  const f = wastelandCorpFixture();
  expect(f.installed.runner.credits).toBe(0);
  expect(maxHandSize(f.ready, "runner")).toBe(5);
  expect(maxHandSize(f.installed, "runner")).toBe(4);
  expect(f.installed.runner.heap).toContain(f.replaced);
  expect(f.corp.runner.grip).toHaveLength(4);
  expect(
    getLegalActions(f.corp, "corp").some(
      (a) => a.type === "trash_resource" && a.payload?.resourceId === f.source,
    ),
  ).toBe(false);
  expect(f.corp.runner.rig.resources).toContain(f.source);
  let s = apply(f.corp, "corp", solo(f.solo));
  expect(s.runner.grip).toEqual(f.corp.runner.grip);
  expect(s.pendingChoice).toBeUndefined();
  expect(receipt(s)).toMatchObject({
    automaticDamagePrevention: "1273:meat:1:1:0",
    damageAmount: 0,
  });
  s = apply(s, "corp", solo(f.solo));
  expect(s.runner.grip).toEqual(f.corp.runner.grip);
  expect(receipt(s, "corp")).toMatchObject({
    automaticDamagePrevention: "1273:meat:1:0:0",
    damageAmount: 0,
  });
  s = apply(s, "corp", solo(f.solo));
  expect(s.runner.grip).toHaveLength(f.corp.runner.grip.length - 1);
  const lost = f.corp.runner.grip.filter((id) => !s.runner.grip.includes(id));
  expect(lost).toHaveLength(1);
  expect(s.runner.heap.filter((id) => !f.corp.runner.heap.includes(id))).toEqual(lost);
  expect(receipt(s).automaticDamagePrevention).toBeUndefined();
  expect(receipt(s)).toMatchObject({ damageAmount: 1 });
  sameReplay(f.corp, s);
  const runner = apply(s, "corp", (a) => a.type === "end_turn");
  expect(runner.pendingChoice).toBeUndefined();
  expect(runner.runnerTurnFlags?.damagePreventionUsage).toEqual({});
  const corp = toCorpTurnFromRunnerMain(runner);
  const fresh = apply(corp, "corp", solo(f.solo));
  expect(fresh.runner.grip).toEqual(corp.runner.grip);
  expect(receipt(fresh)).toMatchObject({
    automaticDamagePrevention: "1273:meat:1:1:0",
    damageAmount: 0,
  });
  sameReplay(s, fresh);
});

it("hands only the residual Scorched Earth packet to existing Armored Fridge prevention", () => {
  const f = wastelandCorpFixture({
    fridge: true,
    seed: "wasteland-fridge-combo",
  });
  const hit = apply(f.corp, "corp", scorched(f.earth));
  expect(receipt(hit, "corp").automaticDamagePrevention).toBe(
    "1273:meat:2:0:2",
  );
  const choice = hit.pendingChoice!;
  expect(choice.side).toBe("runner");
  expect(
    choice.options.some((o) => String(o.label).includes("Wasteland")),
  ).toBe(false);
  expect(hit.imminentEvent?.payload.amount).toBe(2);
  const use = choice.options.find((o) =>
    String(o.label).includes("Armored Fridge"),
  )!;
  expect(use).toBeDefined();
  const after = applyChoices(hit, "runner", [use.id]);
  expect(after.cardInstances["wasteland-fridge"]!.counters?.ablative).toBe(6);
  expect(after.imminentEvent?.payload.amount).toBe(1);
  const pass = after.pendingChoice!.options.find((o) => o.id.includes("pass"))!;
  const ended = applyChoices(after, "runner", [pass.id]);
  expect(ended.runner.grip).toHaveLength(f.corp.runner.grip.length - 1);
  sameReplay(f.corp, ended);
});

it("matches count-only forecasts, leaves unpreventable and net damage intact, and cannot reset by swapping copies", () => {
  const f = wastelandFixture();
  const s = f.installed;
  const packet = (
    damageType: "net" | "meat",
    amount: number,
    id: string,
    unpreventable = false,
  ) => {
    const e = createDamageImminentEvent(s, {
      damageId: id,
      source: "test-packet",
      damageType,
      amount,
      randomSource: ["g", 1273],
    });
    if (unpreventable) e.payload.cannotBePrevented = true;
    return e;
  };
  const quoted = quoteDamagePacketSequence(
    s,
    [
      packet("net", 1, "net"),
      packet("meat", 1, "unpreventable", true),
      packet("meat", 1, "first"),
      packet("meat", 2, "second"),
    ],
    "corp",
  );
  expect(quoted.complete && quoted.outcomes.map((x) => x.damage)).toEqual([
    { net: 1, meat: 2, core: 0 },
  ]);
  expect(s.runnerTurnFlags?.damagePreventionUsage).toEqual({});
  const e = packet("meat", 2, "runner-turn");
  const action = { payload: {} } as Parameters<
    typeof openDamageResolutionWindow
  >[2];
  expect(openDamageResolutionWindow(s, e, action)).toBe(false);
  expect(resolveDamageImminentEvent(s, e)).toMatchObject({ amount: 0 });
  const swapped = apply(
    s,
    "runner",
    (a) => a.type === "install_card" && a.source === f.second,
  );
  expect(swapped.runner.heap).toContain(f.source);
  expect(maxHandSize(swapped, "runner")).toBe(4);
  const repeat = packet("meat", 1, "after-copy");
  expect(openDamageResolutionWindow(swapped, repeat, action)).toBe(false);
  expect(repeat.payload.amount).toBe(1);
});

it("applies the shield after Cybertech Think Tank either increases damage or passes", () => {
  const f = wastelandCorpFixture({ seed: "wasteland-cybertech" });
  const tank = addRezzedCorpRootForTest(f.corp, 113, "r2", "wasteland-boost");
  f.corp.cardInstances[tank]!.advancementCounters = 1;
  const opened = apply(f.corp, "corp", solo(f.solo));
  expect(opened.imminentEvent?.payload.amount).toBe(1);
  expect(receipt(opened).automaticDamagePrevention).toBeUndefined();
  const increase = opened.pendingChoice!.options.find(
    (o) => o.id === `cybertech_meat_damage_boost_${tank}`,
  )!;
  const increased = applyChoices(opened, "corp", [increase.id]);
  expect(increased.cardInstances[tank]!.advancementCounters).toBe(0);
  expect(receipt(increased)).toMatchObject({
    automaticDamagePrevention: "1273:meat:2:0:0",
    damageAmount: 0,
  });
  const decline = opened.pendingChoice!.options.find((o) =>
    o.id.includes("pass"),
  )!;
  const passed = applyChoices(opened, "corp", [decline.id]);
  expect(passed.cardInstances[tank]!.advancementCounters).toBe(1);
  expect(receipt(passed)).toMatchObject({
    automaticDamagePrevention: "1273:meat:1:1:0",
    damageAmount: 0,
  });
  sameReplay(f.corp, increased);
  sameReplay(f.corp, passed);
});
