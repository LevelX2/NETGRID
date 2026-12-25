import { describe, expect, it } from "vitest";
import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  projectVisibleIceAfterPassiveRunnerInstall,
  validateGameState,
} from "../../index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  applyChoice,
  installRunnerProgramForTest,
  keepOnlyCorpHqCards,
  moveCorpCardToHq,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  removeFromAllZones,
  uninstallCorpInstalledCardToHq,
} from "../../game/state/zone-mutation";
import {
  clearEncounterIceStrengthBonuses,
  validateEncounterIceStrengthAction,
} from "../../ability-engine/encounter-ice-strength";
import { resolveEncounterEndIceCounters } from "../../ability-engine/installed-ice-counters";
import { derezInstalledCorpIce } from "../../mechanics/corp-ice-derez";
import { publicInstallationOf } from "../../game/state/public-installation";
import { configureCardRuntimeBootstrap } from "../../game/engine-runtime-internal/card-runtime-bootstrap";
import { resolveActivatedCardImplementationAbility } from "../../ability-engine/card-implementation-runtime-activated-resolve";

const REGULATOR = 624,
  WALL = 491,
  OTHER = 456,
  BREAKER = 248,
  STERDROID = 28;
function fixture(
  seed: string,
  options: {
    copies?: number;
    support?: number;
    strain?: number;
    base?: number;
    outerIce?: number;
    fort?: "hq" | "rd";
    rezzed?: boolean;
    inner?: number;
  } = {},
) {
  const extras = [
    { id: REGULATOR, quantity: options.copies ?? 1 },
    { id: options.outerIce ?? WALL, quantity: 2 },
    { id: OTHER, quantity: 1 },
    ...(options.support ? [{ id: options.support, quantity: 1 }] : []),
    ...(options.inner ? [{ id: options.inner, quantity: 1 }] : []),
  ];
  let state = createGameAfterSetup({
    seed,
    corpDeck: {
      ...ONR_V1_1_2K_CORP_DECK,
      cards: [
        ...extras,
        ...ONR_V1_1_2K_CORP_DECK.cards.filter(
          (c) => !extras.some((e) => e.id === c.id),
        ),
      ],
    },
    runnerDeck: {
      ...ONR_V1_1_2K_RUNNER_DECK,
      cards: [
        { id: BREAKER, quantity: 1 },
        ...ONR_V1_1_2K_RUNNER_DECK.cards.filter((c) => c.id !== BREAKER),
      ],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 100;
  state.runner.credits = 100;
  const inner = options.inner
    ? putCorpIceOnServer(state, "hq", options.inner)
    : undefined;
  if (inner) {
    state.cardInstances[inner]!.rezzed = true;
    state.cardInstances[inner]!.faceup = true;
  }
  const ice = putCorpIceOnServer(state, "hq", options.outerIce ?? WALL);
  state.cardInstances[ice]!.strengthModifier = (options.base ?? 5) - 2;
  if (options.strain)
    state.cardInstances[ice]!.counters = { strain: options.strain };
  const other = putCorpIceOnServer(state, "rd", OTHER);
  const breaker = installRunnerProgramForTest(state, BREAKER);
  const sources: CardInstanceId[] = [];
  for (let i = 0; i < (options.copies ?? 1); i++) {
    const source = Object.values(state.cardInstances).find(
      (c) => c.definitionId === REGULATOR && !sources.includes(c.instanceId),
    )!.instanceId;
    removeFromAllZones(state, source);
    state.corp.hq.push(source);
    state.cardInstances[source]!.zone = { side: "corp", zone: "hq" };
    state = apply(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.payload?.cardId === source &&
        a.payload.serverId === (options.fort ?? "hq"),
    );
    if (options.rezzed !== false)
      state = apply(
        state,
        "corp",
        (a) => a.type === "rez_card" && a.source === source,
      );
    sources.push(source);
  }
  let support: CardInstanceId | undefined;
  if (options.support) {
    support = moveCorpCardToHq(state, options.support);
    state = apply(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.payload?.cardId === support &&
        a.payload?.serverId === "hq",
    );
    if (!state.cardInstances[support]!.rezzed)
      state = apply(
        state,
        "corp",
        (a) => a.type === "rez_card" && a.source === support,
      );
  }
  keepOnlyCorpHqCards(state, []);
  state = toRunnerTurnFromCorpMain(state);
  return { state, ice, inner, other, breaker, sources, support };
}
function start(state: GameState, atRezWindow?: (state: GameState) => void) {
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  const ice = state.corp.servers.find((s) => s.id === "hq")!.ice.at(-1)!;
  if (!state.cardInstances[ice]!.rezzed)
    state = apply(
      state,
      "corp",
      (a) => a.type === "rez_ice" && a.source === ice,
    );
  atRezWindow?.(state);
  if (state.timingPoint === "run.approach_ice")
    state = apply(state, "corp", (a) => a.type === "decline_rez");
  expect(state.timingPoint).toBe("run.encounter_ice");
  return state;
}
function action(
  state: GameState,
  source: CardInstanceId,
  target?: CardInstanceId,
) {
  return getLegalActions(state, "corp").find(
    (a) =>
      a.type === "activated_card_ability" &&
      a.source === source &&
      (!target || a.payload?.targetCardId === target),
  );
}
function use(
  state: GameState,
  source: CardInstanceId,
  target?: CardInstanceId,
) {
  const selected = action(state, source, target);
  if (!selected)
    throw Error(
      "regulator action missing " +
        source +
        " " +
        JSON.stringify(
          getLegalActions(state, "corp").map((a) => ({
            type: a.type,
            source: a.source,
            payload: a.payload,
          })),
        ),
    );
  return apply(state, "corp", (a) => a.actionId === selected.actionId);
}
function visibleIce(state: GameState, id: CardInstanceId) {
  const instance = state.cardInstances[id];
  if (!instance || instance.zone.side !== "corp" || instance.zone.zone !== "serverIce")
    throw new Error(`Missing installed ICE ${id}.`);
  const serverId = instance.zone.serverId;
  const reference = publicInstallationOf(state, id);
  const card = getPlayerView(state, "runner")
    .servers.find((s) => s.id === serverId)
    ?.ice.find((c) => c.instanceId === reference);
  if (!card?.known || card.definitionId !== instance.definitionId)
    throw new Error(`Missing visible ICE ${id}.`);
  return card;
}
function strength(state: GameState, id: CardInstanceId) {
  return visibleIce(state, id).strength;
}
function continueRunner(state: GameState) {
  if (!getLegalActions(state, "runner").some((a) => a.type === "continue_run"))
    state = apply(state, "corp", (a) => a.type === "continue_run");
  return apply(state, "runner", (a) => a.type === "continue_run");
}
function passIce(state: GameState, breaker: CardInstanceId) {
  for (let i = 0; i < 20; i++) {
    if (getLegalActions(state, "corp").some((a) => a.type === "continue_run"))
      state = apply(state, "corp", (a) => a.type === "continue_run");
    if (
      getLegalActions(state, "runner").some(
        (a) =>
          a.type === "break_subroutine" && a.payload?.breakerId === breaker,
      )
    )
      break;
    state = apply(
      state,
      "runner",
      (a) => a.type === "pump_breaker" && a.payload?.breakerId === breaker,
    );
  }
  state = apply(
    state,
    "runner",
    (a) => a.type === "break_subroutine" && a.payload?.breakerId === breaker,
  );
  return continueRunner(state);
}
function replay(initial: GameState, state: GameState) {
  const result = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(result.ok).toBe(true);
  expect(result.actualFinalStateHash).toBe(hashState(state));
  expect(validateGameState(state)).toMatchObject({ ok: true });
}
function toCorpMain(state: GameState) {
  state = apply(state, "runner", (a) => a.type === "end_turn");
  while (state.pendingChoice?.source === "discard_phase")
    state = applyChoice(state, "runner", state.pendingChoice.options[0]!.id);
  return apply(state, "corp", (a) => a.type === "mandatory_draw");
}

describe("Lastregler / Load Regulator", () => {
  it("boosts once per source/run, then wears the exact ICE at encounter end before any same-run reentry", () => {
    const f = fixture("regulator-stacks", { copies: 2 });
    const initial = structuredClone(f.state);
    let s = start(f.state);
    const credits = s.corp.credits;
    const before = hashState(s);
    s = use(s, f.sources[0]!);
    expect(hashState(s)).not.toBe(before);
    expect(strength(s, f.ice)).toBe(9);
    expect(action(s, f.sources[0]!)).toBeUndefined();
    s = use(s, f.sources[1]!);
    expect(strength(s, f.ice)).toBe(13);
    expect(s.corp.credits).toBe(credits);
    expect(s.corp.servers.find((v) => v.id === "hq")!.root).toEqual(f.sources);
    expect(s.run!.encounterEndIceCounters).toHaveLength(2);
    expect(s.cardInstances[f.ice]!.maintenance).toBeUndefined();
    s = passIce(s, f.breaker);
    expect(strength(s, f.ice)).toBe(3);
    expect(s.cardInstances[f.ice]!.counters?.strain).toBe(2);
    expect(s.run!.encounterEndIceCounters).toBeUndefined();
    expect(s.eventLog.at(-1)!.publicPayload.counterMutations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          counterType: "strain",
          scope: {
            kind: "installed_corp_card",
            serverId: "hq",
            area: "ice",
            positionKey: "ice:0",
          },
          after: 2,
        }),
      ]),
    );
    // A re-entry into an encounter in the same Run does not renew either source.
    const reentry = structuredClone(s);
    reentry.run!.phase = "encounter_ice";
    reentry.run!.encounteredIceId = f.ice;
    reentry.run!.position = { kind: "ice", serverId: "hq", iceIndex: 0 };
    reentry.timingPoint = "run.encounter_ice";
    clearEncounterIceStrengthBonuses(reentry);
    expect(strength(reentry, f.ice)).toBe(3);
    expect(action(reentry, f.sources[0]!)).toBeUndefined();
    expect(action(reentry, f.sources[1]!)).toBeUndefined();
    s = apply(s, "runner", (a) => a.type === "jack_out");
    expect(strength(s, f.ice)).toBe(3);
    expect(s.cardInstances[f.ice]!.counters?.strain).toBe(2);
    expect(s.eventLog.at(-1)!.publicPayload.counterMutations).toBeUndefined();
    s = start(s);
    s = use(s, f.sources[0]!);
    expect(strength(s, f.ice)).toBe(7);
    s = continueRunner(s); // unbroken End the run
    expect(s.run).toBeUndefined();
    expect(s.cardInstances[f.ice]!.counters?.strain).toBe(3);
    expect(strength(s, f.ice)).toBe(2);
    replay(initial, s);
  });

  it("settles each ICE's markers before a different ICE is encountered in the same run", () => {
    const f = fixture("regulator-two-targets", { copies: 2, inner: 622 });
    const initial = structuredClone(f.state);
    let s = use(start(f.state), f.sources[0]!);
    s = passIce(s, f.breaker);
    expect(s.cardInstances[f.ice]!.counters?.strain).toBe(1);
    expect(s.run!.encounterEndIceCounters).toBeUndefined();
    s = continueRunner(s);
    if (s.timingPoint === "run.approach_ice")
      s = apply(s, "corp", (a) => a.type === "decline_rez");
    expect(s.run!.encounteredIceId).toBe(f.inner);
    s = use(s, f.sources[1]!);
    expect(
      s.run!.encounterEndIceCounters?.map((record) => record.targetIceId),
    ).toEqual([f.inner]);
    s = continueRunner(s);
    expect(s.run).toBeUndefined();
    expect(s.cardInstances[f.ice]!.counters?.strain).toBe(1);
    expect(s.cardInstances[f.inner!]!.counters?.strain).toBe(1);
    replay(initial, s);
  });

  it("settles strain before Vortex redirects into a fresh encounter with the same ICE", () => {
    const f = fixture("regulator-vortex-reentry", { outerIce: 19 });
    const initial = structuredClone(f.state);
    let s = use(start(f.state), f.sources[0]!);
    expect(strength(s, f.ice)).toBe(9);
    s = continueRunner(s);
    expect(s.pendingChoice?.source).toContain("classic_deflector");
    expect(s.cardInstances[f.ice]!.counters?.strain).toBeUndefined();
    s = applyChoice(s, "corp", "server_hq");
    expect(s.run!.encounteredIceId).toBe(f.ice);
    expect(s.run!.phase).toBe("encounter_ice");
    expect(s.run!.encounterEndIceCounters).toBeUndefined();
    expect(s.cardInstances[f.ice]!.counters?.strain).toBe(1);
    expect(strength(s, f.ice)).toBe(4);
    expect(action(s, f.sources[0]!)).toBeUndefined();
    expect(s.eventLog.at(-1)!.publicPayload.counterMutations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ counterType: "strain", after: 1 }),
      ]),
    );
    s = continueRunner(s);
    s = applyChoice(s, "corp", "decline");
    expect(s.cardInstances[f.ice]!.counters?.strain).toBe(1);
    s = continueRunner(s);
    s = apply(s, "runner", (a) => a.type === "jack_out");
    expect(s.cardInstances[f.ice]!.counters?.strain).toBe(1);
    replay(initial, s);
  });

  it("follows 5 → 9 → 4 → 8 → 3 and preserves all counters until paid repair", () => {
    const f = fixture("regulator-repeat");
    const initial = structuredClone(f.state);
    let s = use(start(f.state), f.sources[0]!);
    expect(strength(s, f.ice)).toBe(9);
    s = apply(s, "runner", (a) => a.type === "continue_run");
    expect(strength(s, f.ice)).toBe(4);
    s = use(start(s), f.sources[0]!);
    expect(strength(s, f.ice)).toBe(8);
    s = apply(s, "runner", (a) => a.type === "continue_run");
    expect(strength(s, f.ice)).toBe(3);
    s = toCorpMain(s);
    expect(s.cardInstances[f.ice]!.counters?.strain).toBe(2);
    const credits = s.corp.credits,
      clicks = s.corp.clicks;
    s = use(s, f.sources[0]!, f.ice);
    expect(strength(s, f.ice)).toBe(5);
    expect(s.corp.credits).toBe(credits - 1);
    expect(s.corp.clicks).toBe(clicks - 1);
    expect(s.cardInstances[f.ice]!.counters?.strain).toBeUndefined();
    expect(action(s, f.sources[0]!)).toBeUndefined();
    replay(initial, s);
  });

  it.each(["removed", "derezzed"] as const)(
    "keeps bonus and aftermath when the source is %s, including successful run end",
    (mode) => {
      const f = fixture("regulator-source-" + mode);
      let s = use(start(f.state), f.sources[0]!);
      if (mode === "removed") uninstallCorpInstalledCardToHq(s, f.sources[0]!);
      else {
        s.cardInstances[f.sources[0]!]!.rezzed = false;
        s.cardInstances[f.sources[0]!]!.faceup = false;
      }
      expect(strength(s, f.ice)).toBe(9);
      if (mode === "derezzed") {
        const probe = structuredClone(s);
        probe.cardInstances[f.sources[0]!]!.rezzed = true;
        expect(action(probe, f.sources[0]!)).toBeUndefined();
      }
      const initial = structuredClone(s);
      s = passIce(s, f.breaker);
      expect(strength(s, f.ice)).toBe(4);
      expect(s.cardInstances[f.ice]!.counters?.strain).toBe(1);
      expect(s.run!.encounterEndIceCounters).toBeUndefined();
      s = apply(s, "runner", (a) => a.type === "continue_run");
      for (let i = 0; s.run && i < 15; i++) {
        const next = getLegalActions(s, "runner").find((a) =>
          [
            "continue_run",
            "access_card",
            "decline_trash",
            "decline_access",
          ].includes(a.type),
        );
        if (!next) {
          s = apply(
            s,
            "corp",
            (a) => a.type === "continue_run" || a.type === "decline_rez",
          );
          continue;
        }
        s = apply(s, "runner", (a) => a.actionId === next.actionId);
      }
      expect(s.run).toBeUndefined();
      expect(strength(s, f.ice)).toBe(4);
      expect(s.cardInstances[f.ice]!.counters?.strain).toBe(1);
      replay(initial, s);
    },
  );

  it("cancels the departed target binding even on reinstall; replacement ICE inherits neither bonus nor aftermath", () => {
    const f = fixture("regulator-replacement", { copies: 2 });
    const s = use(start(f.state), f.sources[0]!);
    uninstallCorpInstalledCardToHq(s, f.ice);
    expect(s.run!.encounterEndIceCounters).toBeUndefined();
    expect(s.run!.encounterIceStrengthBonuses).toBeUndefined();
    const replacement = putCorpIceOnServer(s, "hq", WALL);
    resolveEncounterEndIceCounters(s);
    expect(s.cardInstances[replacement]!.counters?.strain).toBeUndefined();
    expect(s.cardInstances[f.ice]!.counters?.strain).toBeUndefined();
    expect(s.run!.successfulRunAbilityUsedSourceIds).toContain(f.sources[0]);
  });

  it("applies every modifier before the zero floor and never caps counters or suppresses other ICE functions", () => {
    const f = fixture("regulator-floor", { base: 2, strain: 5 });
    const initial = structuredClone(f.state);
    let s = start(f.state);
    expect(strength(s, f.ice)).toBe(0);
    const visible = visibleIce(s, f.ice);
    expect(
      projectVisibleIceAfterPassiveRunnerInstall(224, visible)
        ?.effectiveRunQuote?.effectiveStrength,
    ).toBe(0);
    s = use(s, f.sources[0]!);
    expect(strength(s, f.ice)).toBe(1);
    expect(getPlayerView(s, "corp").run!.encounteredIce!.strength).toBe(1);
    expect(s.cardInstances[f.ice]!.counters?.strain).toBe(5);
    expect(s.cardInstances[f.ice]!.maintenance).toBeUndefined();
    s = apply(s, "runner", (a) => a.type === "continue_run");
    expect(s.run).toBeUndefined(); // End the run still functions
    expect(strength(s, f.ice)).toBe(0);
    expect(s.cardInstances[f.ice]!.counters?.strain).toBe(6);
    replay(initial, s);
  });

  it("repairs one local unrezzed target, from another copy, preserving other counters and other targets", () => {
    const f = fixture("regulator-local-repair", { copies: 2, inner: 659 });
    let s = use(start(f.state), f.sources[0]!);
    s = continueRunner(s);
    s = toCorpMain(s);
    uninstallCorpInstalledCardToHq(s, f.sources[0]!);
    derezInstalledCorpIce(s, f.ice);
    expect(s.cardInstances[f.ice]!.counters?.strain).toBe(1);
    s.cardInstances[f.ice]!.counters = { strain: 4, mark: 2 };
    s.cardInstances[f.other]!.counters = { strain: 3 };
    s.cardInstances[f.inner!]!.maintenance = true;
    s.cardInstances[f.inner!]!.counters = { strain: 2, power: 3 };
    const initial = structuredClone(s);
    const offered = action(s, f.sources[1]!, f.ice)!;
    expect(offered).toBeDefined();
    expect(action(s, f.sources[1]!, f.other)).toBeUndefined();
    const privateTarget = getPlayerView(s, "runner")
      .servers.find((v) => v.id === "hq")!
      .ice.at(-1)!;
    expect(privateTarget.known).toBe(false);
    expect(privateTarget.definitionId).toBeUndefined();
    expect(privateTarget.strength).toBeUndefined();
    expect(JSON.stringify(privateTarget)).not.toContain(f.ice);
    const credits = s.corp.credits,
      clicks = s.corp.clicks;
    s = use(s, f.sources[1]!, f.ice);
    expect(s.corp.credits).toBe(credits - 1);
    expect(s.corp.clicks).toBe(clicks - 1);
    expect(s.cardInstances[f.ice]!.counters).toEqual({ mark: 2 });
    expect(s.cardInstances[f.other]!.counters?.strain).toBe(3);
    expect(s.cardInstances[f.inner!]!.counters).toEqual({
      strain: 2,
      power: 3,
    });
    expect(JSON.stringify(s.eventLog.at(-1)!.publicPayload)).not.toContain(
      f.ice,
    );
    s = use(s, f.sources[1]!, f.inner!);
    expect(s.cardInstances[f.inner!]!.counters).toEqual({ power: 3 });
    expect(s.cardInstances[f.inner!]!.maintenance).toBe(true);
    expect(s.corp.clicks).toBe(clicks - 2);
    expect(s.corp.credits).toBe(credits - 2);
    replay(initial, s);
  });

  it("keeps incurred encounter strain through derez and a fresh paid rez", () => {
    const f = fixture("regulator-strain-derez-rez");
    let s = passIce(use(start(f.state), f.sources[0]!), f.breaker);
    expect(s.cardInstances[f.ice]!.counters?.strain).toBe(1);
    expect(s.run!.encounterEndIceCounters).toBeUndefined();
    derezInstalledCorpIce(s, f.ice);
    expect(s.cardInstances[f.ice]!.rezzed).toBe(false);
    expect(s.cardInstances[f.ice]!.counters?.strain).toBe(1);
    const initial = structuredClone(s);
    s = apply(s, "runner", (a) => a.type === "jack_out");
    const credits = s.corp.credits;
    s = start(s);
    expect(s.cardInstances[f.ice]!.rezzed).toBe(true);
    expect(s.corp.credits).toBeLessThan(credits);
    expect(s.cardInstances[f.ice]!.counters?.strain).toBe(1);
    expect(strength(s, f.ice)).toBe(4);
    s = continueRunner(s);
    expect(s.cardInstances[f.ice]!.counters?.strain).toBe(1);
    replay(initial, s);
  });

  it("rejects wrong side, stale, unaffordable, inactive, wrong-fort and malformed bindings without partial effects", () => {
    for (const options of [{ fort: "rd" as const }, { rezzed: false }]) {
      const f = fixture(
        "regulator-inactive-" + JSON.stringify(options),
        options,
      );
      const s = start(f.state);
      expect(action(s, f.sources[0]!)).toBeUndefined();
    }
    const f = fixture("regulator-revalidation");
    let s = start(f.state);
    const selected = action(s, f.sources[0]!)!;
    expect(() =>
      validateEncounterIceStrengthAction(
        s,
        {
          ...selected,
          payload: { ...selected.payload, targetCardId: f.other },
        },
        f.sources[0]!,
      ),
    ).toThrow();
    const submit = (
      state: GameState,
      a: LegalAction,
      side: "corp" | "runner" = "corp",
      version = state.stateVersion,
    ) =>
      applyAction(state, {
        matchId: state.matchId,
        side,
        actionId: a.actionId,
        clientKnownStateVersion: version,
      });
    const before = hashState(s);
    expect(submit(s, selected, "runner").ok).toBe(false);
    expect(hashState(s)).toBe(before);
    const version = s.stateVersion;
    s = use(s, f.sources[0]!);
    const boosted = hashState(s);
    expect(submit(s, selected, "corp", version).ok).toBe(false);
    expect(hashState(s)).toBe(boosted);
    s = apply(s, "runner", (a) => a.type === "continue_run");
    s = toCorpMain(s);
    const repair = action(s, f.sources[0]!, f.ice)!;
    for (const mutate of [
      (p: GameState) => {
        p.corp.credits = 0;
      },
      (p: GameState) => {
        p.corp.clicks = 0;
      },
      (p: GameState) => {
        p.cardInstances[f.sources[0]!]!.rezzed = false;
      },
    ]) {
      const bad = structuredClone(s);
      mutate(bad);
      const hash = hashState(bad),
        result = submit(bad, repair);
      expect(result.ok).toBe(false);
      expect(hashState(result.state)).toBe(hash);
    }
  });

  it.each([562, 572])(
    "combines passive local strength from %s with boost and persistent strain exactly once",
    (support) => {
      const f = fixture("regulator-passive-" + support, { support });
      const initial = structuredClone(f.state);
      let s = start(f.state);
      expect(strength(s, f.ice)).toBe(6);
      s = use(s, f.sources[0]!);
      expect(strength(s, f.ice)).toBe(10);
      s = continueRunner(s);
      expect(s.run).toBeUndefined();
      expect(strength(s, f.ice)).toBe(5);
      expect(s.cardInstances[f.ice]!.counters?.strain).toBe(1);
      replay(initial, s);
    },
  );

  it.each([true, false])(
    "composes the real Sterdroid effect and expiry without changing paid windows; regulator effect first: %s",
    (regulatorFirst) => {
      const f = fixture("regulator-sterdroid-" + regulatorFirst, {
        support: STERDROID,
      });
      let pulseAction: LegalAction | undefined;
      let s = start(f.state, (atRez) => {
        pulseAction = action(atRez, f.support!, f.ice);
      });
      expect(pulseAction).toBeDefined();
      if (regulatorFirst) s = use(s, f.sources[0]!);
      // Effect-level composition: the existing general run activation is offered
      // at the rez window, not inside the separate encounter reaction window.
      // Invoke its actual execution owner to cover both arithmetic orders.
      expect(
        resolveActivatedCardImplementationAbility(
          configureCardRuntimeBootstrap().cardImplementationRuntimeDeps,
          s,
          pulseAction!,
        ),
      ).toBe(true);
      expect(s.corp.archives).toContain(f.support);
      const initial = structuredClone(s);
      if (!regulatorFirst) s = use(s, f.sources[0]!);
      expect(strength(s, f.ice)).toBe(regulatorFirst ? 10 : 14);
      s = passIce(s, f.breaker);
      expect(strength(s, f.ice)).toBe(regulatorFirst ? 5 : 9);
      s = apply(s, "runner", (a) => a.type === "jack_out");
      expect(strength(s, f.ice)).toBe(regulatorFirst ? 5 : 9);
      s = toCorpMain(s);
      expect(strength(s, f.ice)).toBe(4); // only strain survives turn end
      replay(initial, s);
    },
  );
});
