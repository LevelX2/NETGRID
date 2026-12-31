import { syntheticCardDefinitionId } from "../../test-fixtures/synthetic-card-definition-id";
import {
  type CardInstance,
  type CardInstanceId,
  type CorpServer,
  type GameState,
  PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES,
} from "@netgrid/shared";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { detachOrderedProgramHost } from "../../mechanics/ordered-program-host";
import { applyRunnerStartCreditRefresh } from "../../mechanics/runner-start-credit-refresh";
import { cardInstanceFor } from "./card-server-lookup";
import { setCardCounter } from "./turn-flags-counters";
import {
  cleanupEmptyRemotes,
  createRemote,
  ensureSpecialZones,
  hasHostingCycle,
  hostedCardsOn,
  removeFromAllZones,
  setHostedOn,
  uninstallCorpInstalledCardToHq,
} from "./zone-mutation";

const RUNNER_PROGRAM = "runner_program" as CardInstanceId;
const CORP_ASSET = "corp_asset" as CardInstanceId;

function card(
  id: CardInstanceId,
  side: "runner" | "corp",
  zone: CardInstance["zone"],
): CardInstance {
  return {
    instanceId: id,
    definitionId: syntheticCardDefinitionId(`${id}_definition`),
    owner: side,
    controller: side,
    zone,
    faceup: true,
    rezzed: true,
    advancementCounters: 0,
    strengthModifier: 0,
  } as CardInstance;
}

function state(): GameState {
  const remote: CorpServer = {
    id: "r1",
    kind: "remote",
    label: "Remote 1",
    ice: [],
    root: [CORP_ASSET],
  };
  return {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    turnSerial: 2,
    corpDevelopment: {
      turnSerial: 2,
      basicAdvanceCount: 0,
      continuouslyInstalledCardIds: [CORP_ASSET],
    },
    runnerTurnRunHistory: { current: [], previous: null },
    runner: {
      grip: [RUNNER_PROGRAM],
      stack: [RUNNER_PROGRAM],
      heap: [RUNNER_PROGRAM],
      scoreArea: [RUNNER_PROGRAM],
      rig: {
        programs: [RUNNER_PROGRAM],
        hardware: [RUNNER_PROGRAM],
        resources: [RUNNER_PROGRAM],
      },
    },
    corp: {
      hq: [CORP_ASSET],
      rd: [CORP_ASSET],
      archives: [CORP_ASSET],
      scoreArea: [CORP_ASSET],
      servers: [remote],
    },
    specialZones: {
      setAside: [RUNNER_PROGRAM, CORP_ASSET],
      removedFromGame: [RUNNER_PROGRAM, CORP_ASSET],
    },
    cardInstances: {
      [RUNNER_PROGRAM]: card(RUNNER_PROGRAM, "runner", {
        side: "runner",
        zone: "rig",
      }),
      [CORP_ASSET]: card(CORP_ASSET, "corp", {
        side: "corp",
        zone: "serverRoot",
        serverId: "r1",
      }),
    },
  } as unknown as GameState;
}

describe("zone-mutation", () => {
  it.each(["__proto__", "constructor", "toString"])(
    "rejects inherited keys before mutating cards or zones (%s)",
    (id) => {
      const current = state();
      const before = structuredClone(current);
      expect(cardInstanceFor(current, id)).toBeUndefined();
      expect(() => removeFromAllZones(current, id)).toThrow("CardInstance fehlt");
      expect(() => detachOrderedProgramHost(current, id)).toThrow("CardInstance fehlt");
      expect(() =>
        applyRunnerStartCreditRefresh(current, {
          cardId: id,
          counterType: "bit",
          before: 0,
          after: 1,
          clearSpent: true,
        }),
      ).toThrow("CardInstance fehlt");
      expect(current).toEqual(before);
    },
  );

  it("does not import index or contain public payload wiring", () => {
    const source = readFileSync(
      new URL("./zone-mutation.ts", import.meta.url),
      "utf8",
    );

    expect(source).not.toContain("../index");
    expect(source).not.toContain("../../index");
    expect(source).not.toContain("PublicPayload");
    expect(source).not.toContain("publicContext");
    expect(source).not.toContain("hiddenZoneAction");
    expect(source).not.toContain("randomPurpose");
  });

  it("removes a card from every normal and special zone", () => {
    const current = state();
    setCardCounter(current, RUNNER_PROGRAM, "virus", 2);

    removeFromAllZones(current, RUNNER_PROGRAM);

    expect(current.runner.grip).toEqual([]);
    expect(current.runner.stack).toEqual([]);
    expect(current.runner.heap).toEqual([]);
    expect(current.runner.scoreArea).toEqual([]);
    expect(current.runner.rig.programs).toEqual([]);
    expect(current.runner.rig.hardware).toEqual([]);
    expect(current.runner.rig.resources).toEqual([]);
    expect(current.specialZones?.setAside).toEqual([CORP_ASSET]);
    expect(current.specialZones?.removedFromGame).toEqual([CORP_ASSET]);
    expect(current.cardInstances[RUNNER_PROGRAM]?.counters).toBeUndefined();
  });

  it.each(["missing", "setAside", "removedFromGame", "complete"] as const)(
    "initializes only missing special-zone arrays, preserving references and order (%s)",
    (kind) => {
      const current = state();
      const setAside = [RUNNER_PROGRAM, CORP_ASSET];
      const removedFromGame = [CORP_ASSET, RUNNER_PROGRAM];
      if (kind === "missing") delete current.specialZones;
      else current.specialZones = {
        ...(kind !== "removedFromGame" ? { setAside } : {}),
        ...(kind !== "setAside" ? { removedFromGame } : {}),
      } as NonNullable<GameState["specialZones"]>;
      const previous = current.specialZones;
      const result = ensureSpecialZones(current);
      if (previous) expect(result).toBe(previous);
      if (kind === "setAside" || kind === "complete") {
        expect(result.setAside).toBe(setAside);
        expect(result.setAside).toEqual([RUNNER_PROGRAM, CORP_ASSET]);
      } else expect(result.setAside).toEqual([]);
      if (kind === "removedFromGame" || kind === "complete") {
        expect(result.removedFromGame).toBe(removedFromGame);
        expect(result.removedFromGame).toEqual([CORP_ASSET, RUNNER_PROGRAM]);
      } else expect(result.removedFromGame).toEqual([]);
      const firstSetAside = result.setAside;
      const firstRemoved = result.removedFromGame;
      expect(ensureSpecialZones(current)).toBe(result);
      expect(result.setAside).toBe(firstSetAside);
      expect(result.removedFromGame).toBe(firstRemoved);
      expect(result.setAside).not.toBe(result.removedFromGame);
    },
  );

  it("ensures special zones and uninstalls corp cards to HQ", () => {
    const current = state();
    delete current.specialZones;
    setCardCounter(current, CORP_ASSET, "mark", 1);

    expect(ensureSpecialZones(current)).toEqual({
      setAside: [],
      removedFromGame: [],
    });

    uninstallCorpInstalledCardToHq(current, CORP_ASSET);
    expect(current.corp.hq[0]).toBe(CORP_ASSET);
    expect(current.corp.servers[0]?.root).toEqual([]);
    expect(current.cardInstances[CORP_ASSET]).toMatchObject({
      faceup: false,
      rezzed: false,
      zone: { side: "corp", zone: "hq" },
    });
    expect(current.cardInstances[CORP_ASSET]?.counters).toBeUndefined();
    expect(current.corpDevelopment.continuouslyInstalledCardIds).toEqual([]);
  });

  it("applies rezzed Nevinyrral leave-play loss to uninstall as well as trash", () => {
    const current = state();
    current.cardInstances[CORP_ASSET] = {
      ...current.cardInstances[CORP_ASSET]!,
      definitionId: 543,
      rezzed: true,
    };

    uninstallCorpInstalledCardToHq(current, CORP_ASSET);

    expect(current.winner).toBe("runner");
    expect(current.gameEndReason).toBe("nevinyrral_left_play");
    expect(current.phase).toBe("game_over");
  });

  it("revokes only an unused source-bound action when its source leaves play", () => {
    const current = state();
    current.activeSide = "corp";
    current.phase = "corp_action_phase";
    current.turnSerial = 2;
    current.corp.clicks = 4;
    current.actionEconomy = {
      grants: [
        {
          side: "corp",
          sourceCardInstanceId: CORP_ASSET,
          sourceDefinitionId: 547,
          restriction: "any_action",
          optional: true,
          remaining: 1,
          oncePerTurnPerSource: true,
          createdAtStateVersion: 1,
          createdDuringTurnSerial: 2,
        },
      ],
    };

    removeFromAllZones(current, CORP_ASSET);

    expect(current.corp.clicks).toBe(3);
    expect(current.actionEconomy.grants?.[0]?.remaining).toBe(0);
  });

  it("manages hosted card links and rejects cycles with existing errors", () => {
    const current = state();

    setHostedOn(current, CORP_ASSET, RUNNER_PROGRAM);

    expect(current.cardInstances[CORP_ASSET]?.hostedOn).toBe(RUNNER_PROGRAM);
    expect(hostedCardsOn(current, RUNNER_PROGRAM)).toEqual([CORP_ASSET]);
    expect(hasHostingCycle(current, CORP_ASSET)).toBe(false);
    expect(() => setHostedOn(current, RUNNER_PROGRAM, CORP_ASSET)).toThrow(
      "Hosting-Zyklus ist nicht erlaubt.",
    );
    expect(() => setHostedOn(current, RUNNER_PROGRAM, RUNNER_PROGRAM)).toThrow(
      "Eine Karte kann nicht auf sich selbst gehostet werden.",
    );
    expect(() =>
      setHostedOn(current, RUNNER_PROGRAM, "missing" as CardInstanceId),
    ).toThrow("Host-Karte fehlt.");
    current.cardInstances[RUNNER_PROGRAM]!.hostedOn = RUNNER_PROGRAM;
    expect(() => setHostedOn(current, CORP_ASSET, RUNNER_PROGRAM)).toThrow(
      "Hosting-Zyklus ist nicht erlaubt.",
    );
  });

  it("creates remotes and removes only empty inactive remotes", () => {
    const current = state();

    const created = createRemote(current);
    expect(created).toMatchObject({
      id: "r2",
      kind: "remote",
      label: "Remote 2",
      ice: [],
      root: [],
    });
    expect(current.corp.servers).toContain(created);

    current.run = {
      runId: 1,
      attackedServerId: "r2",
      brokenSubroutineIndexes: [],
      phase: "approach_server",
      position: "approach_server",
      resolvedSubroutineIndexes: [],
      successful: false,
    } as unknown as NonNullable<GameState["run"]>;
    cleanupEmptyRemotes(current);
    expect(current.corp.servers.map((server) => server.id)).toContain("r2");

    delete current.run;
    current.spyCountersByServer = { r2: 1 };
    cleanupEmptyRemotes(current);
    expect(current.corp.servers.map((server) => server.id)).not.toContain("r2");
    expect(current.corp.servers.map((server) => server.id)).toContain("r1");
    expect(current.spyCountersByServer?.r2).toBeUndefined();
  });

  it.each(["both", "pox", "fait", "none"] as const)(
    "expires only the removed fort's Pox/Fait buckets (%s)",
    (pool) => {
      // Controlled lifecycle fixture; the native run integration is tested separately.
      const current = state();
      current.corp.servers.unshift({
        id: "hq",
        kind: "hq",
        label: "HQ",
        ice: [],
        root: [],
      });
      const empty = createRemote(current);
      const withPox = pool === "both" || pool === "pox";
      const withFait = pool === "both" || pool === "fait";
      if (withPox)
        current.poxCountersByServer = { hq: 3, r1: 4, [empty.id]: 2 };
      if (withFait)
        current.serverAgendaCostCountersByServer = {
          hq: 1,
          r1: 5,
          [empty.id]: 2,
        };
      current.spyCountersByServer = { hq: 3, r1: 4, [empty.id]: 2 };
      const type = PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES[0]!;
      current.purgeableRunnerVirusCounters = {
        corp: { [type]: 4 },
        servers: { r1: { [type]: 3 }, [empty.id]: { [type]: 2 } },
        effects: {
          global: { counterType: type, amount: 1 },
          preserved: { counterType: type, amount: 2, serverId: "r1" },
          removed: { counterType: type, amount: 2, serverId: empty.id },
        },
      };
      current.run = { attackedServerId: empty.id } as NonNullable<
        GameState["run"]
      >;
      cleanupEmptyRemotes(current);
      expect(
        current.corp.servers.some((server) => server.id === empty.id),
      ).toBe(true);
      expect(current.poxCountersByServer?.[empty.id]).toBe(
        withPox ? 2 : undefined,
      );
      expect(current.serverAgendaCostCountersByServer?.[empty.id]).toBe(
        withFait ? 2 : undefined,
      );
      delete current.run;
      current.runnerRunDestinationLock = { serverId: empty.id } as NonNullable<
        GameState["runnerRunDestinationLock"]
      >;
      cleanupEmptyRemotes(current);
      expect(
        current.corp.servers.some((server) => server.id === empty.id),
      ).toBe(true);
      expect(current.poxCountersByServer?.[empty.id]).toBe(
        withPox ? 2 : undefined,
      );
      expect(current.serverAgendaCostCountersByServer?.[empty.id]).toBe(
        withFait ? 2 : undefined,
      );
      delete current.runnerRunDestinationLock;
      current.corpUpgradeExchange = {
        serverId: empty.id,
        stage: "install",
      } as NonNullable<GameState["corpUpgradeExchange"]>;
      cleanupEmptyRemotes(current);
      expect(
        current.corp.servers.some((server) => server.id === empty.id),
      ).toBe(true);
      expect(current.poxCountersByServer?.[empty.id]).toBe(
        withPox ? 2 : undefined,
      );
      expect(current.serverAgendaCostCountersByServer?.[empty.id]).toBe(
        withFait ? 2 : undefined,
      );
      delete current.corpUpgradeExchange;
      cleanupEmptyRemotes(current);
      cleanupEmptyRemotes(current);
      expect(
        current.corp.servers.some((server) => server.id === empty.id),
      ).toBe(false);
      expect(current.poxCountersByServer).toEqual(
        withPox ? { hq: 3, r1: 4 } : undefined,
      );
      expect(current.serverAgendaCostCountersByServer).toEqual(
        withFait ? { hq: 1, r1: 5 } : undefined,
      );
      expect(current.spyCountersByServer).toEqual({ hq: 3, r1: 4 });
      expect(current.purgeableRunnerVirusCounters).toEqual({
        corp: { [type]: 4 },
        servers: { r1: { [type]: 3 } },
        effects: {
          global: { counterType: type, amount: 1 },
          preserved: { counterType: type, amount: 2, serverId: "r1" },
        },
      });
      expect(createRemote(current).id).toBe(empty.id);
      expect(current.poxCountersByServer?.[empty.id]).toBeUndefined();
      expect(
        current.serverAgendaCostCountersByServer?.[empty.id],
      ).toBeUndefined();
    },
  );

  it.each([0, 2])(
    "removes only collapsed-fort virus pools and effects, including a %i-counter bucket",
    (amount) => {
      const current = state();
      const counterType = PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES[0]!;
      const retained = current.corp.servers[0]!;
      const empty = createRemote(current);
      current.purgeableRunnerVirusCounters = {
        corp: { [counterType]: 4 },
        servers: {
          [empty.id]: { [counterType]: amount },
          [retained.id]: { [counterType]: 3 },
        },
        effects: {
          collapsed: { counterType, amount: 2, serverId: empty.id },
          retained: { counterType, amount: 3, serverId: retained.id },
          global: { counterType, amount: 1 },
        },
      };
      current.run = { attackedServerId: empty.id } as NonNullable<
        GameState["run"]
      >;
      cleanupEmptyRemotes(current);
      expect(current.purgeableRunnerVirusCounters?.servers?.[empty.id]).toEqual(
        { [counterType]: amount },
      );
      expect(
        current.purgeableRunnerVirusCounters?.effects?.collapsed,
      ).toBeDefined();
      delete current.run;
      cleanupEmptyRemotes(current);
      expect(current.corp.servers.some((s) => s.id === empty.id)).toBe(false);
      expect(current.purgeableRunnerVirusCounters).toEqual({
        corp: { [counterType]: 4 },
        servers: { [retained.id]: { [counterType]: 3 } },
        effects: {
          retained: { counterType, amount: 3, serverId: retained.id },
          global: { counterType, amount: 1 },
        },
      });
    },
  );
});
