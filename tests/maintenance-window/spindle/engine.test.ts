import { expect, it } from "vitest";
import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  validateGameState,
} from "../../../packages/engine/src/index";
import { removeEverywhere } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_r62_spindle-s-2.card-spec";
import { assertCardSpecContract } from "../../../packages/cards/src/card-spec-validation";
import {
  SPINDLE,
  HARDWARE,
  fixture,
  install,
  strength,
  encounter,
  endRun,
  nextSideTurn,
  apply,
  choose,
  offer,
  assertReplay,
} from "./fixture";

it("keeps the approved printing, hardware condition and project ruling", () => {
  expect(() => assertCardSpecContract(cardSpec)).not.toThrow();
  expect(cardSpec.identity.cardDefinitionId).toBe(1225);
  expect(cardSpec.printings[0]).toMatchObject({
    printingId: "maintenance_window_mw-r62",
    collectorNumber: "MW-R62",
    rarity: "common",
  });
  expect(cardSpec.engine.modifiers).toMatchObject([
    {
      kind: "icebreaker_strength",
      operation: "increase",
      amount: 2,
      activeWhile: "installed",
      target: "source_active_installed_icebreaker",
      condition: {
        kind: "installed_card_this_turn",
        cardType: "hardware",
        triggerPerInstallation: true,
      },
    },
  ]);
  expect(cardSpec.rules.references).toEqual([
    {
      source: "project_ruling",
      reference:
        "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-995aa703-5800-480a-82b6-b8e1cc6a4e24:ed5166dcd2a52249a943ae8c75b9eafc9a711d92f40bf43620ea281652400333",
    },
  ]);
});
it.each([false, true])(
  "only stacks hardware installed after each breaker became active (hardwareFirst=%s)",
  (hardwareFirst) => {
    const f = fixture([SPINDLE, HARDWARE, SPINDLE, 358]);
    let s = f.state;
    if (hardwareFirst) s = install(s, f.cards[1]!);
    s = install(s, f.cards[0]!);
    expect(strength(s, f.cards[0]!)).toBe(2);
    if (!hardwareFirst) s = install(s, f.cards[1]!);
    s = install(install(s, f.cards[2]!), f.cards[3]!);
    const firstStrength = hardwareFirst ? 4 : 6;
    expect(strength(s, f.cards[0]!)).toBe(firstStrength);
    expect(strength(s, f.cards[2]!)).toBe(4);
    const corpRig = getPlayerView(s, "corp").opponent.rig!;
    for (const [id, expectedStrength] of [[f.cards[0]!, firstStrength], [f.cards[2]!, 4]] as const) {
      expect(corpRig.find((c) => c.instanceId === publicInstallationOf(s, id))).toMatchObject({
        definitionId: SPINDLE,
        strength: expectedStrength,
      });
      expect(corpRig.some((c) => c.instanceId === id)).toBe(false);
    }
    for (const side of ["runner", "corp"] as const) {
      const changes = getPlayerView(s, side)
        .publicEvents.at(-1)!
        .publicPayload.resolvedEffects!.filter(
          (effect) => effect.kind === "icebreaker_strength_change",
        );
      expect(changes).toHaveLength(2);
      for (const id of [f.cards[0]!, f.cards[2]!]) {
        const ref = side === "runner" ? id : publicInstallationOf(s, id);
        expect(changes).toContainEqual(
          expect.objectContaining({
            visibility: "public",
            sourceCardInstanceId: ref,
            targetCardInstanceId: ref,
            amount: 2,
          }),
        );
        if (side === "corp") expect(JSON.stringify(changes)).not.toContain(JSON.stringify(id));
      }
    }
    assertReplay(f.before, s);
    const resumed = JSON.parse(JSON.stringify(s));
    expect(hashState(resumed)).toBe(hashState(s));
    expect(strength(resumed, f.cards[0]!)).toBe(firstStrength);
    // Real zone owner removes the installation; history is independent of survival.
    removeEverywhere(s, f.cards[1]!);
    s.runner.grip.push(f.cards[1]!);
    s.cardInstances[f.cards[1]!]!.zone = { side: "runner", zone: "grip" };
    expect(strength(s, f.cards[0]!)).toBe(firstStrength);
    const beforeReinstall = structuredClone(s);
    s = install(s, f.cards[1]!);
    expect(strength(s, f.cards[0]!)).toBe(firstStrength + 2);
    s = nextSideTurn(s);
    expect(strength(s, f.cards[0]!)).toBe(2);
    assertReplay(beforeReinstall, s);
    expect(validateGameState(s)).toEqual({ ok: true, errors: [] });
  },
);
it("does not record a failed install or mere movement and rejects stale payments atomically", () => {
  const f = fixture();
  let s = install(f.state, f.cards[0]!);
  const installAction = offer(
    s,
    "runner",
    "install_card",
    (a) => a.source === f.cards[1],
  );
  s.runner.credits = 0;
  const before = hashState(s);
  expect(
    applyAction(s, {
      matchId: s.matchId,
      side: "runner",
      actionId: installAction.actionId,
      clientKnownStateVersion: s.stateVersion,
    }).ok,
  ).toBe(false);
  expect(hashState(s)).toBe(before);
  expect(s.runnerInstalledCardTypesThisTurn?.cardTypes).not.toContain(
    "hardware",
  );
  expect(strength(s, f.cards[0]!)).toBe(2);
  removeEverywhere(s, f.cards[1]!);
  s.runner.rig.hardware.push(f.cards[1]!);
  Object.assign(s.cardInstances[f.cards[1]!]!, {
    zone: { side: "runner", zone: "rig" },
    faceup: true,
    rezzed: true,
  });
  expect(strength(s, f.cards[0]!)).toBe(2);
});
it("records the native paid optional install after drawing, including a breaker installed earlier", () => {
  const f = fixture([SPINDLE, HARDWARE, 719]);
  let s = install(f.state, f.cards[0]!);
  s = apply(
    s,
    offer(s, "runner", "play_event", (a) => a.source === f.cards[2]),
  );
  expect(s.pendingChoice).toBeDefined();
  const option = s.pendingChoice!.options.find(
    (o) => o.runnerInstallAction?.payload?.cardId === f.cards[1],
  );
  expect(option).toBeDefined();
  const credits = s.runner.credits,
    clicks = s.runner.clicks;
  s = choose(s, option!.id);
  expect(s.runner.credits).toBe(credits - 1);
  expect(s.runner.clicks).toBe(clicks);
  expect(strength(s, f.cards[0]!)).toBe(4);
  assertReplay(f.before, s);
});
it.each([false, true])(
  "keeps turn strength across encounters, combines Diagnosis and respects hosting (hosted=%s)",
  (hosted) => {
    const f = fixture([213, SPINDLE, HARDWARE, 713]);
    let s = install(f.state, f.cards[0]!);
    s = install(s, f.cards[1]!, hosted ? f.cards[0]! : undefined);
    s = install(s, f.cards[2]!);
    s = install(s, f.cards[3]!);
    s.cardInstances[f.ice]!.counters = { strain: 1 };
    const before = structuredClone(s);
    s = encounter(s, f.ice);
    expect(strength(s, f.cards[1]!)).toBe(hosted ? 5 : 6);
    s = apply(
      s,
      offer(s, "runner", "pump_breaker", (a) => a.source === f.cards[1]),
    );
    expect(strength(s, f.cards[1]!)).toBe(hosted ? 6 : 7);
    s = endRun(s);
    expect(strength(s, f.cards[1]!)).toBe(hosted ? 3 : 4);
    s = encounter(s, f.ice);
    expect(strength(s, f.cards[1]!)).toBe(hosted ? 5 : 6);
    assertReplay(before, s);
  },
);

it("pays the native one-credit pump and each numbered break; rejects wrong strength, side, version and consumed targets", () => {
  const f = fixture();
  let s = encounter(install(install(f.state, f.cards[0]!), f.cards[1]!), f.ice);
  const breaker = f.cards[0]!;
  expect(strength(s, breaker)).toBe(4);
  expect(
    getLegalActions(s, "runner").some(
      (a) => a.type === "break_subroutine" && a.source === breaker,
    ),
  ).toBe(false);
  const credits = s.runner.credits;
  const pump = offer(s, "runner", "pump_breaker", (a) => a.source === breaker);
  s = apply(s, pump);
  expect(strength(s, breaker)).toBe(5);
  expect(s.runner.credits).toBe(credits - 1);
  const action = offer(
    s,
    "runner",
    "break_subroutine",
    (a) => a.source === breaker && a.payload?.subroutineIndex === 0,
  );
  for (const change of ["side", "version", "credits", "strength"] as const) {
    const bad = structuredClone(s);
    if (change === "credits") bad.runner.credits = 0;
    if (change === "strength")
      delete bad.temporaryBreakerStrengthModifiersUntilEndOfTurn;
    const hash = hashState(bad);
    expect(
      applyAction(bad, {
        matchId: bad.matchId,
        side: change === "side" ? "corp" : "runner",
        actionId: action.actionId,
        clientKnownStateVersion:
          bad.stateVersion - (change === "version" ? 1 : 0),
      }).ok,
    ).toBe(false);
    expect(hashState(bad)).toBe(hash);
  }
  s = apply(s, action);
  expect(s.run!.brokenSubroutineIndexes).toContain(0);
  expect(s.runner.credits).toBe(credits - 2);
  expect(
    getLegalActions(s, "runner").some(
      (a) => a.type === "break_subroutine" && a.payload?.subroutineIndex === 0,
    ),
  ).toBe(false);
  s = apply(
    s,
    offer(s, "runner", "break_subroutine", (a) => a.source === breaker),
  );
  expect(s.runner.credits).toBe(credits - 3);
  s = apply(s, offer(s, "runner", "continue_run"));
  expect(strength(s, breaker)).toBe(4);
  assertReplay(f.before, s);
});
it("never breaks a Wall despite sufficient strength and credits", () => {
  const f = fixture([SPINDLE, HARDWARE], 449);
  const s = encounter(
    install(install(f.state, f.cards[0]!), f.cards[1]!),
    f.ice,
  );
  expect(strength(s, f.cards[0]!)).toBe(4);
  expect(
    getLegalActions(s, "runner").some(
      (a) => a.type === "break_subroutine" && a.source === f.cards[0],
    ),
  ).toBe(false);
  assertReplay(f.before, s);
});
