import { describe, expect, it } from "vitest";
import type {
  AiDecisionInput,
  LegalAction,
  PlayerView,
  PublicGameEvent,
  Side,
  VisibleCard,
} from "@netgrid/shared";
import {
  accessOutcomeMemoryPlanEvidence,
  deriveObservedRemoteNoProgressAccessMemory,
} from "./access-outcome-memory";
import { createProjectedAccessOutcome } from "./access-outcome-projection";

describe("access outcome memory", () => {
  it("only reports a suppressed plan bonus when the observed memory applies", () => {
    const status = { applies: true, suppressesPlanBonus: true, evidence: [] };
    expect(accessOutcomeMemoryPlanEvidence(status)).toEqual([
      "access_outcome_memory_no_plan_bonus:true",
      "access_outcome_memory_applied:declined_access",
    ]);
    expect(
      accessOutcomeMemoryPlanEvidence({ ...status, applies: false }),
    ).toEqual([]);
  });

  it("derives no-progress remote access memory from side-safe public events", () => {
    const access = publicEvent(9, "access_card", {
      actor: "runner",
      actionType: "access_card",
      serverId: "r1",
      cardDefinitionId: 529,
      accessedCardPositionKey: "root:0",
      accessedArea: "root",
    });
    const input = aiInput({
      eventTail: [access],
      servers: [
        server("r1", [
          visibleCard("remote-root", {
            definitionId: 529,
            title: "Data Masons",
            type: "asset",
            trashCost: 1,
          }),
        ]),
      ],
    });

    const status = deriveObservedRemoteNoProgressAccessMemory(input, "r1");

    expect(status).toMatchObject({
      applies: true,
      suppressesPlanBonus: true,
    });
    expect(status?.evidence).toEqual(
      expect.arrayContaining([
        "remote_access_outcome_source:observed_public_access",
        "remote_access_outcome_decision:access_only",
        "remote_access_outcome_no_progress:true",
        "known_remote_no_current_payoff",
        "repeated_remote_no_progress_suppressed",
        `remote_access_outcome_source_event:${access.eventId}`,
        "access_outcome_memory_match:access-outcome-memory-match",
      ]),
    );
    expect(status?.evidence.join("\n")).not.toMatch(
      /privatePayload|cardInstances|decklist/i,
    );
  });

  it("only derives memory for a Runner input bound to its own match", () => {
    const eventTail = [
      publicEvent(9, "access_card", {
        actor: "runner",
        actionType: "access_card",
        serverId: "r1",
        cardDefinitionId: 529,
      }),
    ];
    const servers = [
      server("r1", [
        visibleCard("remote-root", {
          definitionId: 529,
          type: "asset",
          trashCost: 1,
        }),
      ]),
    ];
    const input = aiInput({ eventTail, servers });
    expect(
      deriveObservedRemoteNoProgressAccessMemory(input, "r1")?.evidence,
    ).toContain(`access_outcome_memory_match:${input.matchId}`);

    const { matchId: _matchId, ...withoutMatchId } = input;
    expect(
      deriveObservedRemoteNoProgressAccessMemory(withoutMatchId, "r1"),
    ).toBeUndefined();
    expect(
      deriveObservedRemoteNoProgressAccessMemory(
        {
          ...input,
          side: "corp",
          playerView: { ...input.playerView, side: "corp" },
        },
        "r1",
      ),
    ).toBeUndefined();

    // A separate match with the same visible board but no observed access
    // must not inherit the original match's memory.
    const otherMatch = {
      ...aiInput({ eventTail: [], servers }),
      matchId: "other-access-outcome-match",
    };
    expect(
      deriveObservedRemoteNoProgressAccessMemory(otherMatch, "r1"),
    ).toBeUndefined();
  });

  it("does not convert a projected decline or a failed probe into access memory", () => {
    const input = aiInput({
      eventTail: [
        publicEvent(8, "start_run", { actor: "runner", serverId: "r1" }),
        publicEvent(9, "end_run", { actor: "runner", serverId: "r1" }),
      ],
      servers: [
        server("r1", [
          visibleCard("remote-root", {
            definitionId: 529,
            type: "asset",
            trashCost: 1,
          }),
        ]),
      ],
    });
    const projection = createProjectedAccessOutcome({
      serverId: "r1",
      knownRootDefinitionId: 529,
      projectedIntent: "decline",
      reason: "reserve_would_break",
      stateVersion: input.playerView.stateVersion,
    });
    expect(projection).toMatchObject({
      kind: "projected_access_outcome",
      projectedIntent: "decline",
    });
    expect(
      deriveObservedRemoteNoProgressAccessMemory(input, projection.serverId),
    ).toBeUndefined();
    expect(accessOutcomeMemoryPlanEvidence(undefined)).toEqual([]);
  });

  it("derives no-progress memory from visible remote labels", () => {
    const input = aiInput({
      eventTail: [
        publicEvent(8, "start_run", {
          actor: "runner",
          actionType: "start_run",
          serverLabel: "Remote 1",
        }),
        publicEvent(9, "access_card", {
          actor: "runner",
          actionType: "access_card",
          targets: { serverLabel: "Remote 1" },
          cardDefinitionId: 529,
        }),
      ],
      servers: [
        server("r1", [
          visibleCard("remote-root", {
            definitionId: 529,
            type: "asset",
            trashCost: 1,
          }),
        ]),
      ],
    });

    expect(
      deriveObservedRemoteNoProgressAccessMemory(input, "r1"),
    ).toMatchObject({
      applies: true,
      suppressesPlanBonus: true,
    });
  });

  it("retains the latest observed no-progress access across later failed runs on the unchanged remote", () => {
    const observed = publicEvent(9, "access_card", {
      actor: "runner",
      actionType: "access_card",
      serverId: "r1",
      cardDefinitionId: 529,
    });
    const input = aiInput({
      eventTail: [
        publicEvent(8, "start_run", {
          actor: "runner",
          actionType: "start_run",
          serverId: "r1",
        }),
        observed,
        publicEvent(10, "start_run", {
          actor: "runner",
          actionType: "start_run",
          serverId: "r1",
        }),
        publicEvent(11, "end_run", {
          actor: "runner",
          actionType: "end_run",
          serverId: "r1",
        }),
      ],
      servers: [
        server("r1", [
          visibleCard("remote-root", {
            definitionId: 529,
            type: "asset",
            trashCost: 1,
          }),
        ]),
      ],
    });

    expect(
      deriveObservedRemoteNoProgressAccessMemory(input, "r1"),
    ).toMatchObject({
      applies: true,
      suppressesPlanBonus: true,
      evidence: expect.arrayContaining([
        "remote_access_outcome_source_event:10",
        "repeated_remote_no_progress_suppressed",
      ]),
    });
  });

  it("remembers a declined trash without attributing an unobserved reason", () => {
    const decline = publicEvent(10, "decline_trash", {
      actor: "runner",
      actionType: "decline_trash",
      serverId: "r1",
    });
    const input = aiInput({
      eventTail: [
        publicEvent(8, "start_run", {
          actor: "runner",
          actionType: "start_run",
          serverId: "r1",
        }),
        publicEvent(9, "access_card", {
          actor: "runner",
          actionType: "access_card",
          serverId: "r1",
          cardDefinitionId: 529,
        }),
        decline,
      ],
      servers: [
        server("r1", [
          visibleCard("remote-root", {
            definitionId: 529,
            type: "asset",
            trashCost: 1,
          }),
        ]),
      ],
    });

    const memory = deriveObservedRemoteNoProgressAccessMemory(input, "r1");
    expect(memory).toMatchObject({
      applies: true,
      suppressesPlanBonus: true,
      suppressUntilInvalidated: true,
      evidence: expect.arrayContaining([
        "remote_access_outcome_decision:decline",
        "remote_access_outcome_reason:unknown",
        `remote_access_outcome_decline_event:${decline.eventId}`,
      ]),
    });
    expect(
      memory?.evidence
        .filter((line) =>
          /^(remote|observed)_access_outcome_reason:/.test(line),
        )
        .sort(),
    ).toEqual([
      "observed_access_outcome_reason:unknown",
      "remote_access_outcome_reason:unknown",
    ]);
  });

  it("compares the same observation on unchanged and visibly changed remote boards", () => {
    const access = publicEvent(9, "access_card", {
      actor: "runner",
      serverId: "r1",
      cardDefinitionId: 529,
    });
    const root = visibleCard("remote-root", {
      definitionId: 529,
      type: "asset",
      trashCost: 1,
    });
    const ownRemote = server("r1", [root]);
    const unrelated = publicEvent(10, "install_card", {
      actor: "corp",
      serverId: "r2",
    });
    const otherRemote = server("r2", [
      { instanceId: "unknown-other-root", known: false },
    ]);
    const unchanged = aiInput({
      eventTail: [access, unrelated],
      servers: [ownRemote, otherRemote],
    });
    const memory = deriveObservedRemoteNoProgressAccessMemory(unchanged, "r1");
    expect(memory).toMatchObject({ applies: true, suppressesPlanBonus: true });
    expect(accessOutcomeMemoryPlanEvidence(memory)).toContain(
      "access_outcome_memory_no_plan_bonus:true",
    );

    const newIce = { instanceId: "unknown-new-ice", known: false };
    const changed = aiInput({
      eventTail: [
        access,
        publicEvent(10, "install_card", { actor: "corp", serverId: "r1" }),
      ],
      servers: [{ ...ownRemote, ice: [newIce] }],
    });
    const stale = deriveObservedRemoteNoProgressAccessMemory(changed, "r1");
    expect(stale).toBeUndefined();
    expect(accessOutcomeMemoryPlanEvidence(stale)).toEqual([]);
  });
});

function aiInput(params: {
  eventTail: PublicGameEvent[];
  servers: PlayerView["servers"];
}): AiDecisionInput {
  const stateVersion = params.eventTail.at(-1)?.stateVersionAfter ?? 11;
  const legalActions = [runAction("run-remote-1", "r1", stateVersion)];
  const playerView: PlayerView = {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion,
    side: "runner",
    activeSide: "runner",
    phase: "runner_action_phase",
    timingPoint: "runner_action.main",
    own: {
      identity: visibleIdentity("runner"),
      credits: 6,
      clicks: 3,
      agendaPoints: 0,
      gripOrHq: [],
      stackOrRdCount: 20,
      heapOrArchives: [],
      scoreArea: [],
      rig: [],
      maxHandSize: 5,
      tags: 0,
    },
    opponent: {
      identity: visibleIdentity("corp"),
      credits: 5,
      clicks: 3,
      agendaPoints: 0,
      tags: 0,
      handCount: 5,
      maxHandSize: 5,
      deckCount: 20,
      discardCount: 0,
      scoreArea: [],
    },
    servers: params.servers,
    publicEvents: params.eventTail,
    legalActions,
    winner: null,
    agendaPointsToWin: 7,
  };
  return {
    matchId: "access-outcome-memory-match",
    side: "runner",
    playerView,
    eventTail: params.eventTail,
    legalActions,
    difficulty: "normal",
    variationKey: "access-outcome-memory-test",
    decisionId: "access-outcome-memory-test:1:runner",
    actionNumber: 1,
    profileId: "runner-ai-test",
  };
}

function publicEvent(
  stateVersionAfter: number,
  type: string,
  publicPayload: Record<string, unknown>,
): PublicGameEvent {
  return {
    eventId: stateVersionAfter + 1,
    type,
    stateVersionBefore: stateVersionAfter - 1,
    stateVersionAfter,
    stateHashAfter: `fnv1a:${stateVersionAfter}`,
    visibilityClass: "public",
    publicPayload,
  };
}

function server(
  id: PlayerView["servers"][number]["id"],
  root: VisibleCard[],
): PlayerView["servers"][number] {
  return { id, label: id, ice: [], root };
}

function runAction(
  actionId: string,
  serverId: string,
  stateVersion: number,
): LegalAction {
  return {
    actionId,
    side: "runner",
    type: "start_run",
    label: `Run ${serverId}`,
    source: "basic_action",
    timingPoint: "runner_action.main",
    costs: [{ clicks: 1 }],
    targetRequirements: [],
    visibility: "public",
    expiresAtStateVersion: stateVersion,
    payload: { serverId },
  };
}

function visibleIdentity(side: Side): VisibleCard {
  return {
    instanceId: `${side}-identity`,
    definitionId: side === "runner" ? 587 : 3,
    title: `${side} identity`,
    owner: side,
    controller: side,
    type: "identity",
    known: true,
  };
}

function visibleCard(
  instanceId: string,
  overrides: Omit<Partial<VisibleCard>, "instanceId">,
): VisibleCard {
  return { instanceId, known: true, ...overrides };
}
