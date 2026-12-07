import { afterEach, expect, it } from "vitest";
import { corpGuaranteedOnPlayAdvancementCountersPerTarget } from "../../runtime/corp-canonical-card-facts";
import {
  placementRetentionFixture,
  releasePlacementRetentionFixtures,
} from "./meta-590-placement-retention.test-support";

afterEach(releasePlacementRetentionFixtures);

it.each([
  { credits: 5, keep: false, restored: false },
  { credits: 6, keep: true, restored: false },
  { credits: 7, keep: true, restored: false },
  { credits: 8, keep: true, restored: false },
  { credits: 6, keep: true, restored: true },
])(
  "retains placement support for the remaining score cost at $credits credits (restored: $restored)",
  ({ credits, keep, restored }) => {
    const f = placementRetentionFixture(credits);
    let chosen = f.decide();
    if (restored) chosen = f.restart(chosen);
    const choice = chosen.input.playerView.pendingChoice!;
    const overflow =
      chosen.input.playerView.own.gripOrHq.length -
      chosen.input.playerView.own.maxHandSize;
    expect(overflow).toBeGreaterThan(0);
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

it("does not treat distinct-target counters or generated actions as unrestricted counters", () => {
  expect(corpGuaranteedOnPlayAdvancementCountersPerTarget(516)).toBe(2);
  expect(corpGuaranteedOnPlayAdvancementCountersPerTarget(504)).toBe(3);
  expect(corpGuaranteedOnPlayAdvancementCountersPerTarget(517)).toBe(1);
  expect(corpGuaranteedOnPlayAdvancementCountersPerTarget(509)).toBe(0);
  expect(corpGuaranteedOnPlayAdvancementCountersPerTarget(524)).toBe(0);
});
