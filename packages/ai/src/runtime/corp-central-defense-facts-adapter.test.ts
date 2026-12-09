import { describe, expect, it } from "vitest";
import type { AiDecisionInput, StateHash, VisibleCard } from "@netgrid/shared";
import { buildAiDecisionInputDto } from "../input-dto.js";
import { allocateCorpCentralDefenseFromAiFacts } from "../corp/defense/corp-central-defense-facts-adapter.js";
import type { AiDeckStrategyDeckSnapshot } from "../deck-strategy-snapshot";

const agenda = (id: string): VisibleCard => ({
  instanceId: id,
  definitionId: 408,
  type: "agenda",
  known: true,
  title: "ignored",
});
const twoPointAgenda = (id: string): VisibleCard => ({
  instanceId: id,
  definitionId: 406,
  type: "agenda",
  known: true,
  title: "ignored",
});
const asset = (id: string): VisibleCard => ({
  instanceId: id,
  definitionId: 594,
  type: "asset",
  known: true,
  title: "ignored",
});
function input(): AiDecisionInput {
  return {
    side: "corp",
    playerView: {
      rulesFormatId: "unlimited",
      rulesFormatRevision: "classic-2026-12-06",
      side: "corp",
      stateVersion: 8,
      turnSerial: 3,
      activeSide: "corp",
      timingPoint: "corp_action.main",
      phase: "action",
      own: {
        identity: asset("id"),
        credits: 5,
        clicks: 3,
        agendaPoints: 0,
        gripOrHq: [agenda("a")],
        stackOrRdCount: 1,
        heapOrArchives: [],
        scoreArea: [],
        maxHandSize: 5,
        tags: 0,
      },
      opponent: {
        identity: asset("rid"),
        credits: 4,
        clicks: 3,
        agendaPoints: 0,
        tags: 0,
        handCount: 1,
        maxHandSize: 5,
        deckCount: 1,
        discardCount: 0,
        scoreArea: [],
        rig: [],
      },
      servers: ["hq", "rd", "archives"].map((id) => ({
        id: id as "hq" | "rd" | "archives",
        label: id,
        ice: [],
        root: [],
      })),
      corpCentralAccessQuotes: ["hq", "rd"].map((serverId) => ({
        serverId: serverId as "hq" | "rd",
        stateVersion: 8,
        complete: true as const,
        effectiveAccessCount: 1,
        isMultiaccess: false,
        sourceDefinitionIds: [],
        serverBoundEffects: [],
      })),
      specialZones: {
        setAside: [],
        removedFromGame: [],
        setAsideCount: 0,
        removedFromGameCount: 0,
      },
      publicEvents: [],
      legalActions: [],
      winner: null,
      agendaPointsToWin: 7,
    },
    eventTail: [],
    legalActions: [],
    difficulty: "normal",
    seed: "s",
    decisionId: "d",
    actionNumber: 8,
    profileId: "p",
  } as unknown as AiDecisionInput;
}
function withSnapshot(value: AiDecisionInput) {
  const ownDeckSnapshot: AiDeckStrategyDeckSnapshot = {
    deckSnapshotId: "deck",
    side: "corp",
    cards: [{ cardId: 408, quantity: 2 }],
  };
  return Object.assign(value, { ownDeckSnapshot });
}
describe("allocateCorpCentralDefenseFromAiFacts", () => {
  it("does not subtract Runner-owned scored cards from the Corp snapshot", () => {
    const value = withSnapshot(input());
    value.playerView.opponent.scoreArea.push({
      instanceId: "runner-bonus",
      definitionId: 295,
      known: true,
      type: "event",
      owner: "runner",
      controller: "runner",
    });
    expect(
      allocateCorpCentralDefenseFromAiFacts({ input: value }),
    ).toMatchObject({ status: "known" });
  });
  it.each(["scoreArea", "rig"] as const)(
    "subtracts Corp-owned cards in the Runner %s exactly once",
    (zone) => {
      const value = withSnapshot(input());
      value.ownDeckSnapshot.cards[0]!.quantity = 3;
      value.playerView.opponent[zone]!.push({
        ...agenda("transferred"),
        owner: "corp",
        controller: "runner",
      });
      expect(
        allocateCorpCentralDefenseFromAiFacts({ input: value }),
      ).toMatchObject({ status: "known" });
      value.playerView.own.scoreArea.push({
        ...agenda("transferred"),
        owner: "corp",
      });
      expect(
        allocateCorpCentralDefenseFromAiFacts({ input: value }),
      ).toMatchObject({ status: "unknown" });
    },
  );
  it("adapts complete HQ agendas and exact R&D residual inventory", () => {
    const value = withSnapshot(input());
    expect(
      allocateCorpCentralDefenseFromAiFacts({ input: value }),
    ).toMatchObject({
      status: "known",
      evidence: {
        hq: {
          installedIceCount: 0,
          expectedAgendaLoss: { numerator: 3, denominator: 1 },
        },
        rd: {
          installedIceCount: 0,
          expectedAgendaLoss: { numerator: 3, denominator: 1 },
        },
      },
    });
  });
  it.each(["hq", "rd"] as const)(
    "treats an exactly empty %s as zero exposure",
    (emptyServer) => {
      const value = withSnapshot(input());
      const populatedServer = emptyServer === "hq" ? "rd" : "hq";
      if (emptyServer === "hq") {
        value.playerView.own.gripOrHq.length = 0;
        value.playerView.own.stackOrRdCount = 2;
      } else {
        value.playerView.own.gripOrHq.push(agenda("b"));
        value.playerView.own.stackOrRdCount = 0;
      }

      expect(
        allocateCorpCentralDefenseFromAiFacts({ input: value }),
      ).toMatchObject({
        status: "known",
        selectedServerId: populatedServer,
        canonicalNearTieCandidateServerIds: [],
        evidence: {
          [emptyServer]: {
            threat: "none",
            accessibleCardCount: 0,
            expectedAgendaLoss: { numerator: 0, denominator: 1 },
            expectedTrashableLoss: { numerator: 0, denominator: 1 },
          },
          [populatedServer]: {
            expectedAgendaLoss: { numerator: 3, denominator: 1 },
          },
        },
      });
    },
  );
  it("rejects a reported empty R&D when the deck inventory does not reconcile", () => {
    const value = withSnapshot(input());
    value.playerView.own.stackOrRdCount = 0;
    expect(
      allocateCorpCentralDefenseFromAiFacts({ input: value }),
    ).toMatchObject({ status: "unknown" });
  });
  it("uses visible installed ICE depth for symmetric first central coverage", () => {
    const value = withSnapshot(input());
    value.playerView.servers
      .find((server) => server.id === "rd")!
      .ice.push({
        instanceId: "rd-data-wall",
        definitionId: 449,
        type: "ice",
        known: true,
        owner: "corp",
        controller: "corp",
        rezzed: false,
      });
    value.ownDeckSnapshot.cards.push({
      cardId: 449,
      quantity: 1,
    });

    expect(
      allocateCorpCentralDefenseFromAiFacts({ input: value }),
    ).toMatchObject({
      status: "known",
      selectedServerId: "hq",
      canonicalNearTieCandidateServerIds: [],
      evidence: {
        hq: { installedIceCount: 0 },
        rd: { installedIceCount: 1 },
      },
    });
  });
  it("counts one visible Archives instance only once when the PlayerView exposes it through both Archives projections", () => {
    const value = withSnapshot(input());
    const archived = asset("archived");
    value.playerView.own.heapOrArchives.push(archived);
    value.playerView.servers
      .find((server) => server.id === "archives")!
      .root.push(archived);
    value.ownDeckSnapshot.cards.push({
      cardId: 594,
      quantity: 1,
    });

    expect(
      allocateCorpCentralDefenseFromAiFacts({ input: value }),
    ).toMatchObject({ status: "known" });
  });
  it("does not subtract a Runner-owned set-aside card from the Corp deck inventory", () => {
    const value = withSnapshot(input());
    value.playerView.specialZones!.setAside.push({
      instanceId: "runner-set-aside",
      definitionId: 356,
      type: "hardware",
      known: true,
      owner: "runner",
    });
    value.playerView.specialZones!.setAsideCount = 1;

    expect(
      allocateCorpCentralDefenseFromAiFacts({ input: value }),
    ).toMatchObject({ status: "known" });
  });
  it("still subtracts a Corp-owned set-aside card from the Corp deck inventory", () => {
    const value = withSnapshot(input());
    value.playerView.specialZones!.setAside.push({
      ...agenda("corp-set-aside"),
      owner: "corp",
    });
    value.playerView.specialZones!.setAsideCount = 1;
    value.ownDeckSnapshot.cards[0]!.quantity = 3;

    expect(
      allocateCorpCentralDefenseFromAiFacts({ input: value }),
    ).toMatchObject({ status: "known" });
  });
  it("fails closed when the two Corp Archives projections contain different instances", () => {
    const value = withSnapshot(input());
    value.playerView.own.heapOrArchives.push(asset("archived-a"));
    value.playerView.servers
      .find((server) => server.id === "archives")!
      .root.push(asset("archived-b"));
    value.ownDeckSnapshot.cards.push({
      cardId: 594,
      quantity: 2,
    });

    expect(
      allocateCorpCentralDefenseFromAiFacts({ input: value }),
    ).toMatchObject({ status: "unknown" });
  });
  it("fails closed when an Archives instance is missing from the server mirror", () => {
    const value = withSnapshot(input());
    value.playerView.own.heapOrArchives.push(asset("archived"));
    value.ownDeckSnapshot.cards.push({
      cardId: 594,
      quantity: 1,
    });

    expect(
      allocateCorpCentralDefenseFromAiFacts({ input: value }),
    ).toMatchObject({ status: "unknown" });
  });
  it("fails closed when one Archives instance has conflicting visible facts", () => {
    const value = withSnapshot(input());
    value.playerView.own.heapOrArchives.push(asset("archived"));
    value.playerView.servers
      .find((server) => server.id === "archives")!
      .root.push(agenda("archived"));

    expect(
      allocateCorpCentralDefenseFromAiFacts({ input: value }),
    ).toMatchObject({ status: "unknown" });
  });
  it("fails closed when one instance appears in two distinct canonical zones", () => {
    const value = withSnapshot(input());
    value.playerView.own.scoreArea.push(agenda("a"));

    expect(
      allocateCorpCentralDefenseFromAiFacts({ input: value }),
    ).toMatchObject({ status: "unknown" });
  });
  it("uses Highlighter/Vienna quote facts without inspecting Runner text", () => {
    const value = withSnapshot(input());
    value.playerView.corpCentralAccessQuotes![1] = {
      ...value.playerView.corpCentralAccessQuotes![1]!,
      effectiveAccessCount: 3,
      isMultiaccess: true,
      sourceDefinitionIds: [148],
      serverBoundEffects: [
        {
          id: "corp:highlighter",
          kind: "purgeable_runner_virus_counter_access_modifier",
          serverId: "rd",
          counterKind: "highlighter",
          formula: "per_counter_after_first",
          sourceDefinitionId: 148,
          counterCount: 3,
          additionalAccessCount: 2,
        },
      ],
    };
    expect(
      allocateCorpCentralDefenseFromAiFacts({ input: value }),
    ).toMatchObject({ status: "known", selectedServerId: "rd" });
  });
  it("fails closed for a server-bound effect attached to the wrong central", () => {
    const value = withSnapshot(input());
    value.playerView.corpCentralAccessQuotes![0] = {
      ...value.playerView.corpCentralAccessQuotes![0]!,
      effectiveAccessCount: 2,
      isMultiaccess: true,
      sourceDefinitionIds: [148],
      serverBoundEffects: [
        {
          id: "corp:highlighter",
          kind: "purgeable_runner_virus_counter_access_modifier",
          serverId: "rd",
          counterKind: "highlighter",
          formula: "per_counter_after_first",
          sourceDefinitionId: 148,
          counterCount: 2,
          additionalAccessCount: 1,
        },
      ],
    };
    expect(
      allocateCorpCentralDefenseFromAiFacts({ input: value }),
    ).toMatchObject({ status: "unknown" });
  });
  it("classifies known Asset/Upgrade plan roles without trash-cost or text fallbacks", () => {
    const value = withSnapshot(input());
    value.playerView.own.gripOrHq.push(asset("critical-asset"));
    value.playerView.own.stackOrRdCount = 1;
    value.ownDeckSnapshot.cards.push({
      cardId: 594,
      quantity: 1,
    });
    expect(
      allocateCorpCentralDefenseFromAiFacts({ input: value }),
    ).toMatchObject({
      status: "known",
      evidence: {
        hq: { expectedTrashableLoss: { numerator: 1, denominator: 2 } },
      },
    });
  });
  it("marks an exact central agenda potential terminal at Runner matchpoint", () => {
    const value = withSnapshot(input());
    value.playerView.opponent.agendaPoints = 4;
    expect(
      allocateCorpCentralDefenseFromAiFacts({ input: value }),
    ).toMatchObject({
      status: "known",
      evidence: { hq: { threat: "terminal" } },
    });
  });
  it("does not call aggregate agenda points terminal when one access cannot steal enough", () => {
    const value = withSnapshot(input());
    value.playerView.own.gripOrHq = [
      twoPointAgenda("two-a"),
      twoPointAgenda("two-b"),
    ];
    value.playerView.opponent.agendaPoints = 4;
    value.ownDeckSnapshot.cards = [{ cardId: 406, quantity: 3 }];
    expect(
      allocateCorpCentralDefenseFromAiFacts({ input: value }),
    ).toMatchObject({
      status: "known",
      evidence: { hq: { threat: "material" } },
    });
  });
  it.each(["missing", "stale", "duplicate"])(
    "fails closed for %s quotes",
    (kind) => {
      const value = withSnapshot(input());
      if (kind === "missing") delete value.playerView.corpCentralAccessQuotes;
      if (kind === "stale")
        value.playerView.corpCentralAccessQuotes![0] = {
          ...value.playerView.corpCentralAccessQuotes![0]!,
          stateVersion: 7,
        };
      if (kind === "duplicate")
        value.playerView.corpCentralAccessQuotes![1] = {
          ...value.playerView.corpCentralAccessQuotes![1]!,
          serverId: "hq",
        };
      expect(
        allocateCorpCentralDefenseFromAiFacts({ input: value }),
      ).toMatchObject({ status: "unknown" });
    },
  );
  it("fails closed without a complete deck snapshot or known zones", () => {
    expect(
      allocateCorpCentralDefenseFromAiFacts({ input: input() }),
    ).toMatchObject({ status: "unknown" });
    const value = withSnapshot(input());
    value.playerView.own.gripOrHq[0] = {
      ...value.playerView.own.gripOrHq[0]!,
      known: false,
    };
    expect(
      allocateCorpCentralDefenseFromAiFacts({ input: value }),
    ).toMatchObject({ status: "unknown" });
  });
  it("fails closed for malformed or future structured pressure events", () => {
    const value = withSnapshot(input());
    value.eventTail = [
      {
        eventId: 10,
        stateVersionBefore: 8,
        stateVersionAfter: 9,
        turnSerial: 3,
        stateHashAfter: "future-state-hash" as StateHash,
        type: "access_card",
        publicPayload: { actor: "runner", serverId: "hq" },
      },
    ];
    expect(
      allocateCorpCentralDefenseFromAiFacts({ input: value }),
    ).toMatchObject({ status: "unknown" });
  });
  it.each([
    { hqCardType: "ice", runnerRunReward: false, threat: "none" },
    { hqCardType: "asset", runnerRunReward: false, threat: "acute" },
    { hqCardType: "ice", runnerRunReward: true, threat: "acute" },
  ] as const)(
    "evaluates recent HQ access with $hqCardType and Runner reward $runnerRunReward",
    ({ hqCardType, runnerRunReward, threat }) => {
      const value = withSnapshot(input());
      const hqCard: VisibleCard =
        hqCardType === "asset"
          ? asset("hq-economy")
          : {
              instanceId: "hq-ice",
              definitionId: 449,
              type: "ice",
              known: true,
            };
      value.playerView.own.gripOrHq = [hqCard];
      value.ownDeckSnapshot.cards[0]!.quantity = 1;
      value.ownDeckSnapshot.cards.push({
        cardId: hqCard.definitionId!,
        quantity: 1,
      });
      if (runnerRunReward) {
        value.playerView.opponent.rig = [
          {
            instanceId: "butcher-boy",
            definitionId: 221,
            type: "program",
            known: true,
            rezzed: true,
          },
        ];
      }
      value.eventTail = [
        {
          eventId: 8,
          stateVersionBefore: 6,
          stateVersionAfter: 7,
          turnSerial: 2,
          stateHashAfter: "hq-access-state-hash" as StateHash,
          type: "access_card",
          publicPayload: { actor: "runner", serverId: "hq" },
        },
      ];

      expect(
        allocateCorpCentralDefenseFromAiFacts({ input: value }),
      ).toMatchObject({
        status: "known",
        evidence: {
          hq: {
            threat,
            recentSuccessfulAccessRunnerTurns: 1,
            expectedAgendaLoss: { numerator: 0 },
            expectedTrashableLoss: {
              numerator: hqCardType === "asset" ? 1 : 0,
            },
          },
        },
      });
    },
  );
  it("binds a side-visible access event through the Engine server label when no server id is published", () => {
    const value = withSnapshot(input());
    value.playerView.servers.find((server) => server.id === "rd")!.label =
      "R&D";
    value.eventTail = [
      {
        eventId: 8,
        stateVersionBefore: 6,
        stateVersionAfter: 7,
        turnSerial: 2,
        stateHashAfter: "rd-access-state-hash" as StateHash,
        type: "access_card",
        publicPayload: {
          actor: "runner",
          actionType: "access_card",
          serverLabel: "R&D",
          targets: { serverLabel: "R&D" },
        },
      },
    ];

    expect(
      allocateCorpCentralDefenseFromAiFacts({ input: value }),
    ).toMatchObject({
      status: "known",
      selectedServerId: "rd",
      evidence: {
        rd: {
          recentRunOrAccessEvents: 1,
          recentSuccessfulAccessRunnerTurns: 1,
        },
      },
    });
  });
  it("keeps the actor-private match, turn, and central quotes in the Corp DTO only", () => {
    const raw = input();
    const corpDto = buildAiDecisionInputDto({
      matchId: "match-central",
      side: "corp",
      playerView: raw.playerView,
      eventTail: [],
      legalActions: [],
      difficulty: "normal",
      seed: "s",
      decisionId: "dto-corp",
      actionNumber: 8,
      profileId: "p",
    });
    expect(corpDto).toMatchObject({
      matchId: "match-central",
      playerView: {
        turnSerial: 3,
        corpCentralAccessQuotes: [
          { serverId: "hq", stateVersion: 8, complete: true },
          { serverId: "rd", stateVersion: 8, complete: true },
        ],
      },
    });

    const runnerDto = buildAiDecisionInputDto({
      side: "runner",
      playerView: { ...raw.playerView, side: "runner" },
      eventTail: [],
      legalActions: [],
      difficulty: "normal",
      seed: "s",
      decisionId: "dto-runner",
      actionNumber: 8,
      profileId: "p",
    });
    expect(runnerDto.playerView.corpCentralAccessQuotes).toBeUndefined();
  });
  it("keeps the Engine marker for a concealed Runner resource in the Corp AI DTO", () => {
    const raw = input();
    raw.playerView.opponent.rig = [
      {
        instanceId: "hidden-runner-resource",
        known: false,
        type: "resource",
        subtypes: ["hidden_runner_resource"],
        concealed: true,
        hiddenRunnerResource: true,
        rezzed: false,
        owner: "runner",
        controller: "runner",
      },
    ];

    const dto = buildAiDecisionInputDto({
      side: "corp",
      playerView: raw.playerView,
      eventTail: [],
      legalActions: [],
      difficulty: "normal",
      seed: "s",
      decisionId: "dto-hidden-runner-resource",
      actionNumber: 8,
      profileId: "p",
    });

    expect(dto.playerView.opponent.rig?.[0]).toMatchObject({
      known: false,
      type: "resource",
      subtypes: ["hidden_runner_resource"],
      concealed: true,
      hiddenRunnerResource: true,
      rezzed: false,
      owner: "runner",
    });
  });
});
