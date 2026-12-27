import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import {
  runnerRunLockReleaseScoreComponent,
  runnerRunLockReleaseProjection,
  runnerSpeculativeRunLockReleaseScoreComponent,
} from "./runner-run-lock-release-score";
import { runnerTerminalContestThreat } from "./runner-terminal-contest-threat";
import { withEffectiveRunQuote } from "../effective-run-quote.test-support";

describe("runnerRunLockReleaseScoreComponent", () => {
  it("converts a payable matchpoint lock into a plausible HQ follow-up", () => {
    const current = input();
    const action = releaseAction();
    const component = runnerRunLockReleaseScoreComponent(current, action);

    expect(component).toMatchObject({
      key: "runner_matchpoint_run_lock_release",
      value: 4100,
    });
    const projection = runnerRunLockReleaseProjection(current, action);
    expect(projection?.serverId).toBe("hq");
  });

  it("does not pay to unlock a follow-up that its target already prohibits", () => {
    const current = input();
    current.playerView.servers[0]!.statuses = [
      {
        id: "run-restriction",
        kind: "run_prohibited",
        scope: "target_server",
        reason: "required_corp_activity_during_latest_corp_turn_missing",
        targetServerId: "hq",
        sourceCardInstanceId: "restriction-source",
        sourceAbilityId: "run-restriction",
        sourceTitle: "Run restriction",
        sourceSide: "corp",
      },
    ];

    expect(
      runnerRunLockReleaseScoreComponent(current, releaseAction()),
    ).toBeUndefined();
  });

  it("does not release without a click for the follow-up run", () => {
    const current = input();
    current.playerView.own.clicks = 1;

    expect(
      runnerRunLockReleaseScoreComponent(current, releaseAction()),
    ).toBeUndefined();
  });

  it("does not release into an unaffordable unknown path", () => {
    const current = input();
    current.playerView.own.credits = 2;

    expect(
      runnerRunLockReleaseScoreComponent(current, releaseAction()),
    ).toBeUndefined();
  });

  it("does not release into a known rezzed ETR path without breaker coverage", () => {
    const current = input();
    current.playerView.servers[0]!.ice = [
      withEffectiveRunQuote(
        {
          instanceId: "known-data-wall",
          definitionId: 449,
          title: "Data Wall",
          type: "ice",
          known: true,
          rezzed: true,
        },
        {
          effectiveStrength: 7,
          subroutines: [
            {
              id: "known-data-wall-end-the-run",
              type: "end_the_run",
              sourceDefinitionId: 449,
              sourceTitle: "Data Wall",
            },
          ],
        },
      ),
    ];
    current.playerView.own.rig = [];

    expect(
      runnerRunLockReleaseScoreComponent(current, releaseAction()),
    ).toBeUndefined();
  });

  it("does not mistake icebreaker support for an installed breaker", () => {
    const current = input();
    current.playerView.opponent.agendaPoints = 4;
    current.playerView.own.credits = 12;
    current.playerView.own.rig = [
      {
        instanceId: "cortical-cybermodem",
        definitionId: 192,
        known: true,
      },
    ];

    expect(
      runnerRunLockReleaseScoreComponent(current, releaseAction()),
    ).toBeUndefined();
  });

  it("does not release for a thin speculative path below Corp matchpoint", () => {
    const current = input();
    current.playerView.opponent.agendaPoints = 4;

    expect(
      runnerRunLockReleaseScoreComponent(current, releaseAction()),
    ).toBeUndefined();
  });

  it("releases below matchpoint for a well-funded credible follow-up", () => {
    const current = input(1);
    current.playerView.opponent.agendaPoints = 4;
    current.playerView.own.credits = 12;

    const component = runnerRunLockReleaseScoreComponent(
      current,
      releaseAction(1),
    );

    expect(component).toMatchObject({
      key: "runner_viable_followup_run_lock_release",
      value: 1800,
    });
    const projection = runnerRunLockReleaseProjection(current, releaseAction(1));
    expect(projection).toMatchObject({ terminal: false, reserveAfterProbe: 10 });
  });

  it("pays a two-credit lock when the concrete path still preserves the required reserve", () => {
    const current = input();
    current.playerView.opponent.agendaPoints = 4;
    current.playerView.own.credits = 12;

    expect(
      runnerRunLockReleaseScoreComponent(current, releaseAction(2)),
    ).toMatchObject({
      key: "runner_viable_followup_run_lock_release",
      value: 1800,
    });
  });

  it("does not depend on a blanket twelve-credit post-payment threshold", () => {
    const current = input();
    current.playerView.opponent.agendaPoints = 4;
    current.playerView.own.credits = 18;

    const component = runnerRunLockReleaseScoreComponent(
      current,
      releaseAction(2),
    );

    expect(component).toMatchObject({
      key: "runner_viable_followup_run_lock_release",
      value: 1800,
    });
    const projection = runnerRunLockReleaseProjection(current, releaseAction(2));
    expect(projection?.targetCredits).toBe(7);
  });

  it("releases for a reachable public two-point terminal remote", () => {
    const current = input();
    current.playerView.opponent.agendaPoints = 5;
    current.playerView.servers = [
      {
        id: "r1",
        label: "Remote 1",
        ice: [],
        root: [
          {
            instanceId: "unknown-advanced-root",
            known: false,
            advancementCounters: 2,
          },
        ],
      },
    ];

    const component = runnerRunLockReleaseScoreComponent(
      current,
      releaseAction(),
    );

    expect(component).toMatchObject({
      key: "runner_matchpoint_run_lock_release",
      value: 4100,
    });
    expect(runnerTerminalContestThreat(current)?.kind).toBe("visible_two_point_remote");
    const projection = runnerRunLockReleaseProjection(current, releaseAction());
    expect(projection?.serverId).toBe("r1");
  });

  it("does not release at five points for an unadvanced unknown remote", () => {
    const current = input();
    current.playerView.opponent.agendaPoints = 5;
    current.playerView.servers = [
      {
        id: "r1",
        label: "Remote 1",
        ice: [],
        root: [
          {
            instanceId: "unknown-unadvanced-root",
            known: false,
            advancementCounters: 0,
          },
        ],
      },
    ];

    expect(
      runnerRunLockReleaseScoreComponent(current, releaseAction()),
    ).toBeUndefined();
  });

  it("penalizes a release with no credible follow-up path", () => {
    const current = input();
    current.playerView.own.credits = 2;

    expect(
      runnerSpeculativeRunLockReleaseScoreComponent(current, releaseAction()),
    ).toMatchObject({
      key: "runner_speculative_run_lock_release",
      value: -120,
    });
  });
});

function input(releaseCredits = 2): AiDecisionInput {
  return {
    side: "runner",
    eventTail: [],
    legalActions: [releaseAction(releaseCredits)],
    playerView: {
      rulesFormatId: "unlimited",
      rulesFormatRevision: "classic-2026-12-06",
      stateVersion: 10,
      timingPoint: "runner_action.main",
      publicEvents: [],
      agendaPointsToWin: 7,
      own: {
        credits: 4,
        clicks: 4,
        gripOrHq: [],
        rig: [
          {
            instanceId: "test-breaker",
            known: true,
            subtypes: ["icebreaker"],
          },
        ],
      },
      opponent: { agendaPoints: 6, handCount: 5, deckCount: 20 },
      servers: [
        {
          id: "hq",
          root: [],
          ice: [{ instanceId: "hidden_hq_ice", known: false, rezzed: false }],
        },
      ],
    },
  } as unknown as AiDecisionInput;
}

function releaseAction(credits = 2): LegalAction {
  return {
    actionId: "rx",
    side: "runner",
    type: "trigger_ability",
    timingPoint: "runner_action.main",
    expiresAtStateVersion: 10,
    costs: [{ clicks: 1, credits }],
    payload: {
      abilityId: "pay_to_remove_run_lock",
      v1920RunnerRunLockAbility: "pay_to_remove_run_lock",
    },
  } as unknown as LegalAction;
}
