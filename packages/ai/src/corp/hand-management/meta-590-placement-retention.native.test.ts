import { afterEach, expect, it } from "vitest";
import type { AiDecisionInput } from "@netgrid/shared";
import { corpGuaranteedOnPlayAdvancementCountersPerTarget } from "../../runtime/corp-canonical-card-facts";
import { assessBestFundedCorpScoreProtection } from "../../runtime/corp-funded-score-protection";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { corpPlannedHqAccessCount } from "../defense/corp-central-defense-facts-adapter";
import { handReleaseCapacity, heldPlacementCost } from "./hand-reserve";
import { prepareMatchpointPlacement } from "../score/score-matchpoint-support";
import { prepareDiscardAgendaExposure } from "../defense/discard-agenda-exposure";
import { scoreProtectionRunnerFacts } from "../defense/score-protection-runner-facts";
import {
  placementRetentionFixture,
  releasePlacementRetentionFixtures,
} from "./meta-590-placement-retention.test-support";

afterEach(releasePlacementRetentionFixtures);

it.each([
  { credits: 5, keep: false, restored: false, hqAccess: "two_cards" },
  { credits: 6, keep: true, restored: false, hqAccess: "two_cards" },
  { credits: 7, keep: true, restored: false, hqAccess: "two_cards" },
  { credits: 8, keep: true, restored: false, hqAccess: "two_cards" },
  { credits: 6, keep: true, restored: true, hqAccess: "two_cards" },
  { credits: 5, keep: false, restored: false, hqAccess: "blocked" },
  { credits: 6, keep: true, restored: false, hqAccess: "blocked" },
  { credits: 6, keep: true, restored: true, hqAccess: "blocked" },
] as const)(
  "prices placement support at $credits credits with $hqAccess HQ access (restored: $restored)",
  ({ credits, keep, restored, hqAccess }) => {
    const f = placementRetentionFixture(credits, hqAccess);
    let chosen = f.decide();
    if (restored) chosen = f.restart(chosen);
    const choice = chosen.input.playerView.pendingChoice!;
    const overflow =
      chosen.input.playerView.own.gripOrHq.length -
      chosen.input.playerView.own.maxHandSize;
    expect(overflow).toBeGreaterThan(0);
    expectPositionRisk(chosen.input, overflow, hqAccess);
    expectCurrentPlanBinding(chosen.input, chosen.decision, {
      root: "corp.hand_and_agenda_management",
      executor: "corp.hand_and_agenda_management",
    });
    expect(chosen.action.type).toBe("resolve_choice");
    expect(chosen.decision.selectedChoices).toMatchObject({
      choiceId: choice.choiceId,
    });
    expect(chosen.decision.selectedChoices?.selectedOptionIds).toHaveLength(
      overflow,
    );
    expect(chosen.decision.decisionDebug?.planFirstDecision).toMatchObject({
      selectedPlan: {
        moduleId: "corp.hand_and_agenda_management",
        phase: "discard_window",
      },
      route: {
        actionId: chosen.action.actionId,
        stateVersion: f.state.stateVersion,
      },
    });
    const originalHand = [...f.state.corp.hq];
    f.applyDecision(chosen);
    expect(f.state.corp.hq).toHaveLength(
      chosen.input.playerView.own.maxHandSize,
    );
    expect(f.state.corp.hq.includes(f.operation)).toBe(keep);
    expect(f.state.corp.archives.includes(f.operation)).toBe(!keep);
    const discarded = originalHand.filter(
      (id) => !f.state.corp.hq.includes(id),
    );
    expect(discarded).toHaveLength(overflow);
    for (const id of discarded) expect(f.state.corp.archives).toContain(id);
    f.replay();
    if (keep) f.finishMatchpoint();
  },
);

it.each([5, 6])(
  "reserves the unique usable tool before the final draw and checks its actual fate at %i credits",
  (credits) => {
    const f = placementRetentionFixture(credits, "blocked", 418, true);
    const input = f.beforeDraw!;
    const before = input.playerView.own.gripOrHq;
    expect(before).toHaveLength(6);
    const free = before.filter((card) => card.type !== "agenda").length;
    const capacity = handReleaseCapacity(input, new Set());
    expect(heldPlacementCost(input, input.playerView, credits)).toBe(
      credits === 6 ? 6 : null,
    );
    const withoutTool = {
      ...input.playerView,
      own: {
        ...input.playerView.own,
        gripOrHq: before.filter((card) => card.instanceId !== f.operation),
      },
    };
    expect(heldPlacementCost(input, withoutTool, 6)).toBeNull();
    const reserve = Number(credits === 6);
    expect(capacity()).toEqual({
      available: free - reserve,
      retained: !!reserve,
      reserve,
    });
    expect(capacity(f.operation)).toEqual({
      available: free - 1,
      retained: false,
      reserve: 0,
    });
    // The same card can already be claimed, or the payment can cross the deadline.
    const claimed = handReleaseCapacity(input, new Set([f.operation]));
    expect(claimed().available).toBe(free - 1);
    expect(claimed(f.operation).available).toBe(free - 1);
    expect(capacity(undefined, credits === 6 ? -1 : 1).reserve).toBe(
      1 - reserve,
    );
    const decision = f.decide();
    expect(decision.input.playerView.own.gripOrHq).toHaveLength(7);
    f.applyDecision(decision);
    expect(f.state.corp.hq.includes(f.operation)).toBe(!!reserve);
    f.replay();
    if (reserve) f.finishMatchpoint();
  },
);

it("does not replace a retained win with an agenda blocked on the install turn", () => {
  const f = placementRetentionFixture(6, "blocked", 1110);
  const { input } = f.decide();
  const preserve = prepareMatchpointPlacement(input)?.survives;
  const cards = input.playerView.own.gripOrHq;
  const other = cards.find((card) => card.definitionId === 79)!.instanceId;
  const copy = cards.find((card) => card.definitionId === 65)!.instanceId;
  expect(preserve?.(new Set([other, copy]))).toBe(true);
  // Synthetic Intelligence would otherwise appear to need just three clicks.
  expect(preserve?.(new Set([other, f.operation]))).toBe(false);
});

function expectPositionRisk(
  input: AiDecisionInput,
  overflow: number,
  hqAccess: "two_cards" | "blocked",
) {
  const { own, servers } = input.playerView;
  const agendaPoints = own.gripOrHq
    .filter((card) => card.type === "agenda")
    .reduce((sum, card) => sum + card.agendaPoints!, 0);
  const duplicateAgendas = own.gripOrHq.filter(
    (card) => card.definitionId === 65,
  );
  expect(duplicateAgendas).toHaveLength(2);
  expect(own.heapOrArchives).toEqual([]);
  const discardedPoints = duplicateAgendas[0]!.agendaPoints!;
  const forecast = prepareDiscardAgendaExposure(
    input,
    overflow,
    agendaPoints,
    0,
  );
  expect(forecast).toBeDefined();
  const allAgendasKept = forecast!(0);
  const duplicateDiscarded = forecast!(discardedPoints);
  expect(allAgendasKept.archives).toBe(0);
  expect(duplicateDiscarded.archives).toBe(discardedPoints);
  if (hqAccess === "two_cards") {
    expect(corpPlannedHqAccessCount(input)).toBe(2);
    expect(allAgendasKept.hq).toBe((agendaPoints * 2) / own.maxHandSize);
    expect(duplicateDiscarded.hq).toBeGreaterThan(duplicateDiscarded.archives);
    expect(duplicateDiscarded.hq).toBeLessThan(allAgendasKept.hq);
    expect(duplicateDiscarded.archivesThenHq).toBeDefined();
  } else {
    // With blocked HQ, keeping the winning route costs real Archives exposure.
    // The missing sixth credit must still reverse that tradeoff.
    expect(corpPlannedHqAccessCount(input)).toBe(1);
    expect(allAgendasKept.hq).toBe(0);
    expect(duplicateDiscarded.hq).toBe(0);
    expect(duplicateDiscarded.archives).toBeGreaterThan(allAgendasKept.hq);
  }
  for (const serverId of ["r1", "rd"] as const) {
    const server = servers.find((candidate) => candidate.id === serverId)!;
    expect(server.ice).toHaveLength(1);
    expect(server.ice[0]).toMatchObject({
      known: true,
      rezzed: true,
      definitionId: serverId === "r1" ? 449 : 457,
    });
    const protection = assessBestFundedCorpScoreProtection({
      ...scoreProtectionRunnerFacts(input),
      serverIce: server.ice,
      serverRoot: server.root,
      targetServerId: serverId,
      observedAtStateVersion: input.playerView.stateVersion,
      availableCorpCredits: own.credits,
      availableCorpClicks: 0,
      availableCorpAgendaPoints: own.agendaPoints,
      scoreReserve: { creditBreakdown: [], hardClickReserve: 0 },
      maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
    });
    expect(protection).toMatchObject({
      knowledge: "known",
      fundedProtection: true,
      protection: {
        protectsScore: true,
        runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
      },
    });
  }
}

it("does not treat distinct-target counters or generated actions as unrestricted counters", () => {
  expect(corpGuaranteedOnPlayAdvancementCountersPerTarget(516)).toBe(2);
  expect(corpGuaranteedOnPlayAdvancementCountersPerTarget(504)).toBe(3);
  expect(corpGuaranteedOnPlayAdvancementCountersPerTarget(517)).toBe(1);
  expect(corpGuaranteedOnPlayAdvancementCountersPerTarget(509)).toBe(0);
  expect(corpGuaranteedOnPlayAdvancementCountersPerTarget(524)).toBe(0);
});
