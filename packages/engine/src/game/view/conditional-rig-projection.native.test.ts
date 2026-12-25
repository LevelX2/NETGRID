import { expect, it } from "vitest";
import { getPlayerView } from "../../index";
import { projectVisibleConditionalStrengthForRig } from "../../ability-engine/conditional-icebreaker-strength-projection";
import { conditionalRigProjectionFixture } from "../../test-fixtures/conditional-rig-projection-fixture";
import { apply } from "../../test-fixtures/mechanic-smoke-fixtures";

it.each([
  [0, 1],
  [1, 1],
  [1, 2],
])(
  "matches the native installed rig: wear %i, sources %i",
  (strain, copies) => {
    const { state, targetId } = conditionalRigProjectionFixture(strain, copies);
    const view = getPlayerView(state, "runner");
    const before = JSON.stringify(view);
    const corpBefore = getPlayerView(state, "corp");
    expect(JSON.stringify(corpBefore)).not.toContain(JSON.stringify(targetId));
    expect(corpBefore.opponent).not.toHaveProperty("gripOrHq");
    const card = view.own.gripOrHq.find((c) => c.instanceId === targetId)!;
    const result = projectVisibleConditionalStrengthForRig(
      view.own.rig!,
      [...view.own.rig!, { ...card, rezzed: true }],
      view.servers.flatMap((s) => s.ice),
      view.stateVersion,
    );
    expect(result.status).toBe("complete");
    if (result.status !== "complete") throw Error(result.reason);
    const applied = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === targetId,
    );
    const after = getPlayerView(applied, "runner");
    const corpAfter = getPlayerView(applied, "corp");
    // The owner retains the native physical identity; the opponent sees
    // the reference issued for this exact installed card, not the grip ID.
    const installedRef = applied.cardInstances[targetId]!.publicInstallation;
    expect(installedRef).toMatch(/^installed-position-v2:\d+$/);
    expect(after.own.rig!.find((c) => c.instanceId === targetId)).toMatchObject(
      {
        known: true,
        definitionId: card.definitionId,
      },
    );
    const installed = corpAfter.opponent.rig!.filter(
      (c) => c.instanceId === installedRef,
    );
    expect(installed).toHaveLength(1);
    expect(installed[0]).toMatchObject({
      known: true,
      definitionId: card.definitionId,
    });
    expect(JSON.stringify(corpAfter)).not.toContain(JSON.stringify(targetId));
    expect(corpAfter.opponent.handCount).toBe(
      corpBefore.opponent.handCount - 1,
    );
    expect(corpAfter.opponent).not.toHaveProperty("gripOrHq");
    const actual = after.servers.find((s) => s.id === "hq")!.ice[0]!
      .effectiveRunQuote!.conditionalIcebreakerStrength!;
    const quoted =
      result.ice[0]!.effectiveRunQuote!.conditionalIcebreakerStrength!;
    expect(quoted.sourceCardInstanceIds).toEqual(actual.sourceCardInstanceIds);
    expect(quoted.contributions).toEqual(actual.contributions);
    expect(
      quoted.contributions
        .filter((c) => c.targetCardInstanceId === targetId)
        .reduce((n, c) => n + c.amount, 0),
    ).toBe(strain ? 2 * copies : 0);
    expect(
      result.rig.find((c) => c.instanceId === targetId)!
        .conditionalEncounterStrength,
    ).toBe(0);
    expect(JSON.stringify(view)).toBe(before);
  },
);

it.each(["missing", "stale", "source"] as const)(
  "keeps a damaged current quote unknown: %s",
  (change) => {
    const { state, targetId } = conditionalRigProjectionFixture();
    const view = getPlayerView(state, "runner");
    const ice = view.servers.find((s) => s.id === "hq")!.ice;
    const q = ice[0]!.effectiveRunQuote!;
    if (change === "missing") delete q.conditionalIcebreakerStrength;
    else if (change === "stale")
      q.conditionalIcebreakerStrength!.stateVersion--;
    else q.conditionalIcebreakerStrength!.sourceCardInstanceIds = [targetId];
    const card = view.own.gripOrHq.find((c) => c.instanceId === targetId)!;
    expect(
      projectVisibleConditionalStrengthForRig(
        view.own.rig!,
        [...view.own.rig!, card],
        ice,
        view.stateVersion,
      ),
    ).toEqual({
      status: "unknown",
      reason: "unbound_current_conditional_strength",
    });
  },
);
