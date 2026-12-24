import type {
  CardDefinition,
  CardDefinitionId,
  CardInstance,
  CardInstanceId,
  CorpServer,
  GameState,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  accessQueueEntries,
  buildBreachState,
  installedAccessBonusForServer,
  runnerHqAccessBonus,
  type BreachStateHost,
} from "./breach-state";

function definition(id: number, type: CardDefinition["type"]): CardDefinition {
  return {
    id: id as CardDefinitionId,
    title: String(id),
    type,
  } as CardDefinition;
}

function instance(
  id: string,
  definitionId: number,
  zone: CardInstance["zone"],
  faceup = false,
  rezzed = false,
): CardInstance {
  return {
    id: id as CardInstanceId,
    definitionId: definitionId as CardDefinitionId,
    owner: "corp",
    controller: "corp",
    zone,
    faceup,
    rezzed,
  } as unknown as CardInstance;
}

function makeHost(): BreachStateHost {
  const definitions = {
    agenda: definition(2855245605, "agenda"),
    asset: definition(1151438755, "asset"),
    upgrade: definition(1848640239, "upgrade"),
    operation: definition(3983278954, "operation"),
  };
  const servers = [
    { id: "rd", ice: [], root: [] },
    { id: "hq", ice: [], root: ["hq_upgrade"] },
    { id: "archives", ice: [], root: [] },
    { id: "r1", ice: [], root: ["remote_asset", "remote_upgrade"] },
  ] as unknown as CorpServer[];
  const cardInstances: Record<string, CardInstance> = {
    rd_top: instance("rd_top", 3983278954, { side: "corp", zone: "rd" }),
    rd_second: instance("rd_second", 2855245605, {
      side: "corp",
      zone: "rd",
    }),
    hq_card_a: instance("hq_card_a", 3983278954, {
      side: "corp",
      zone: "hq",
    }),
    hq_card_b: instance("hq_card_b", 2855245605, {
      side: "corp",
      zone: "hq",
    }),
    hq_upgrade: instance(
      "hq_upgrade",
      1848640239,
      {
        side: "corp",
        zone: "serverRoot",
        serverId: "hq",
      } as CardInstance["zone"],
      true,
      true,
    ),
    archive_face_down: instance("archive_face_down", 3983278954, {
      side: "corp",
      zone: "archives",
    }),
    archive_face_up: instance(
      "archive_face_up",
      2855245605,
      { side: "corp", zone: "archives" },
      true,
    ),
    remote_asset: instance("remote_asset", 1151438755, {
      side: "corp",
      zone: "serverRoot",
      serverId: "r1",
    } as CardInstance["zone"]),
    remote_upgrade: instance(
      "remote_upgrade",
      1848640239,
      {
        side: "corp",
        zone: "serverRoot",
        serverId: "r1",
      } as CardInstance["zone"],
      true,
      true,
    ),
  };
  const state = {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    runner: {
      rig: { programs: [], hardware: [], resources: [] },
    },
    corp: {
      rd: ["rd_top", "rd_second"],
      hq: ["hq_card_a", "hq_card_b"],
      archives: ["archive_face_down", "archive_face_up"],
      servers,
    },
    cardInstances,
    randomCounter: 0,
    randomDrawRecords: [],
  } as unknown as GameState;
  const randomValues = [0.75, 0.1];
  return {
    state,
    cards: {
      definitionFor: (cardId) => {
        const instance = cardInstances[cardId];
        if (!instance) throw new Error(`missing ${cardId}`);
        const found = Object.values(definitions).find(
          (candidate) => candidate.id === instance.definitionId,
        );
        if (!found)
          throw new Error(`missing definition ${instance.definitionId}`);
        return found;
      },
      cardInstanceFor: (cardId) => cardInstances[cardId]!,
    },
    servers: {
      mustServer: (serverId) => {
        const server = servers.find((candidate) => candidate.id === serverId);
        if (!server) throw new Error(`missing server ${serverId}`);
        return server;
      },
    },
    rng: {
      nextRandom: () => randomValues.shift() ?? 0,
    },
  };
}

describe("breach state builder", () => {
  it("builds R&D queue in current R&D order and marks hidden entries", () => {
    const host = makeHost();
    host.state.cardInstances.rd_second!.definitionId = host.state.cardInstances.rd_top!.definitionId;
    const before = structuredClone(host.state);
    const breach = buildBreachState(host, {
      runId: 1,
      attackedServerId: "rd",
      accessCount: 2,
    } as NonNullable<GameState["run"]>);

    expect(breach).toMatchObject({
      breachId: "1.breach",
      serverId: "rd",
      accessMode: "multi",
      currentIndex: 0,
      completed: false,
    });
    expect(breach.queue.map((entry) => entry.cardInstanceId)).toEqual([
      "rd_top",
      "rd_second",
    ]);
    expect(breach.queue.map((entry) => entry.zone)).toEqual(["rd", "rd"]);
    expect(breach.queue.every((entry) => entry.hiddenInfo)).toBe(true);
    expect(host.state).toEqual(before);
    host.state.corp.rd.reverse();
    const reordered = buildBreachState(host, {
      runId: 2, attackedServerId: "rd", accessCount: 1,
    } as NonNullable<GameState["run"]>);
    expect(reordered.queue.map(({ cardInstanceId, zone, hiddenInfo }) => ({ cardInstanceId, zone, hiddenInfo }))).toEqual([
      { cardInstanceId: "rd_second", zone: "rd", hiddenInfo: true },
    ]);
    expect(host.state.corp.hq).toEqual(["hq_card_a", "hq_card_b"]);
  });

  it("queues HQ root upgrades before deterministic HQ stored-card access", () => {
    const host = makeHost();
    const server = host.servers.mustServer("hq");
    const queue = accessQueueEntries(
      host,
      server,
      {
        runId: 709564,
        attackedServerId: "hq",
        accessCount: 1,
      } as NonNullable<GameState["run"]>,
      1,
    );

    expect(queue).toEqual([
      { cardInstanceId: "hq_upgrade", zone: "remote_root" },
      { cardInstanceId: "hq_card_b", zone: "hq" },
    ]);
  });

  it("queues R&D root upgrades before stored R&D access without revealing stored cards", () => {
    const host = makeHost();
    const server = host.servers.mustServer("rd");
    server.root.push("rd_upgrade" as CardInstanceId);
    host.state.cardInstances["rd_upgrade"] = instance(
      "rd_upgrade",
      1848640239,
      {
        side: "corp",
        zone: "serverRoot",
        serverId: "rd",
      } as CardInstance["zone"],
      true,
      true,
    );

    const breach = buildBreachState(host, {
      runId: 576477,
      attackedServerId: "rd",
      accessCount: 1,
    } as NonNullable<GameState["run"]>);

    expect(breach.queue.map((entry) => entry.cardInstanceId)).toEqual([
      "rd_upgrade",
      "rd_top",
    ]);
    expect(breach.queue.map((entry) => entry.zone)).toEqual([
      "remote_root",
      "rd",
    ]);
    expect(breach.queue.map((entry) => entry.hiddenInfo)).toEqual([
      false,
      true,
    ]);
  });

  it("applies Proteus Highlighter and Vienna counters with central roots outside stored-card count", () => {
    const host = makeHost();
    host.state.purgeableRunnerVirusCounters = {
      corp: { highlighter: 3, vienna: 1 },
    };

    expect(installedAccessBonusForServer(host, "rd")).toBe(2);
    expect(runnerHqAccessBonus(host)).toBe(1);

    const rd = buildBreachState(host, {
      runId: 726617,
      attackedServerId: "rd",
      accessCount: 3,
    } as NonNullable<GameState["run"]>);
    const hq = buildBreachState(host, {
      runId: 850294,
      attackedServerId: "hq",
      accessCount: 1,
    } as NonNullable<GameState["run"]>);

    expect(rd.queue.map((entry) => entry.zone)).toEqual(["rd", "rd"]);
    expect(hq.queue.map((entry) => entry.zone)).toEqual([
      "remote_root",
      "hq",
      "hq",
    ]);
  });

  it("builds full Archives and remote-root queues with stable zones", () => {
    const host = makeHost();

    const archives = buildBreachState(host, {
      runId: 335396,
      attackedServerId: "archives",
    } as NonNullable<GameState["run"]>);
    const remote = buildBreachState(host, {
      runId: 342749,
      attackedServerId: "r1",
    } as unknown as NonNullable<GameState["run"]>);

    expect(archives.queue.map((entry) => entry.cardInstanceId)).toEqual([
      "archive_face_down",
      "archive_face_up",
    ]);
    expect(archives.queue.map((entry) => entry.hiddenInfo)).toEqual([
      true,
      false,
    ]);
    expect(remote.queue.map((entry) => entry.zone)).toEqual([
      "remote_root",
      "remote_root",
    ]);
  });
});
