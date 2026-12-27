import assert from "node:assert/strict";
import { afterEach, describe, expect, it } from "vitest";
import { getPlayerView, hashGameState } from "@netgrid/engine";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { readCorpIceInstallFacts } from "../../corp/defense/ice-install-facts";
import { RealEngineFixtureBuilder } from "../real-engine-fixture-builder";
import {
  applyMeta557Step,
  expectMeta557Replay,
  meta557Window,
  releaseMeta557Windows,
  restoreMeta557Window,
} from "./meta557-current-window.test-support";

afterEach(releaseMeta557Windows);

function minotaurOffer(input: ReturnType<typeof meta557Window>["input"]) {
  const source = input.playerView.own.gripOrHq.find(
    (c) => c.definitionId === 89,
  );
  assert.ok(source);
  const action = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === source.instanceId &&
      a.payload?.serverId === "hq",
  );
  assert.ok(action?.payload);
  return { source, action };
}

describe("pairing 557 qualitative install uses actual current Engine effects", () => {
  it.each([
    ["empty-install", false, false],
    ["empty-install", false, true],
    ["empty-install", true, false],
    ["empty-install", true, true],
    ["empty-install-second-half", false, false],
    ["empty-install-second-half", false, true],
    ["empty-install-second-half", true, false],
    ["empty-install-second-half", true, true],
  ] as const)(
    "does not select an empty current encounter: %s DTO=%s restored=%s",
    (kind, dto, restored) => {
      const f = meta557Window(kind),
        initial = structuredClone(f.state);
      const input = dto
        ? { ...f.input, ...buildAiDecisionInputDto(f.input) }
        : f.input;
      const warm = restored ? restoreMeta557Window(input) : undefined;
      const before = JSON.stringify(input),
        initialHash = hashGameState(initial);
      const result = chooseAiAction(input),
        pf = result.decisionDebug?.planFirstDecision;
      expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
      assert.ok(pf?.selectedStep);
      const action = input.legalActions.find(
        (a) => a.actionId === result.actionId,
      );
      assert.ok(action);
      const empty = input.legalActions.filter((a) => {
        if (a.type !== "install_card" || a.payload?.placement !== "ice")
          return false;
        const encoded = a.payload.postInstallEffectiveRunQuoteJson;
        assert.equal(typeof encoded, "string");
        const quote = JSON.parse(encoded as string);
        return (
          quote.subroutines.length === 0 &&
          !quote.conditionalEncounterEffects?.length
        );
      });
      expect(empty.length).toBeGreaterThan(0);
      for (const offer of empty) {
        expect(action.actionId).not.toBe(offer.actionId);
        expect(pf.dispositions).toContainEqual(
          expect.objectContaining({
            actionId: offer.actionId,
            ownerModuleId: "corp.defend_servers",
            disposition: "explicitly_nonproductive",
          }),
        );
      }
      expect(pf.turnPlanning?.coverage).toMatchObject({
        status: "pass",
        coveragePercent: 100,
      });
      expect(pf.route).toMatchObject({
        actionId: action.actionId,
        stateVersion: f.state.stateVersion,
        planInstanceId: pf.selectedStep.planInstanceId,
        stepId: pf.selectedStep.stepId,
      });
      if (warm) {
        expect(result.actionId).toBe(warm.actionId);
        expect(pf.rootPlanInstanceId).toBe(
          warm.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
        );
        expect(pf.leafExecutorInstanceId).toBe(
          warm.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
        );
      }
      expect(JSON.stringify(input)).toBe(before);
      const next = applyMeta557Step(f.state, action, result.selectedChoices);
      expect(hashGameState(initial)).toBe(initialHash);
      expectMeta557Replay(initial, next);
    },
  );

  it.each(["stale", "wrong_source", "missing_quote", "malformed_quote"])(
    "does not derive a current profile from incomplete binding: %s",
    (kind) => {
      const f = meta557Window("empty-install");
      const { source, action } = minotaurOffer(f.input);
      expect(
        readCorpIceInstallFacts(f.input, action, source, "hq").profile,
      ).toMatchObject({ isVisibleIce: true, hasImmediateStop: false });
      if (kind === "stale") action.expiresAtStateVersion--;
      if (kind === "wrong_source") action.source = "other";
      if (kind === "missing_quote")
        delete action.payload!.postInstallEffectiveRunQuoteJson;
      if (kind === "malformed_quote")
        action.payload!.postInstallEffectiveRunQuoteJson = "{";
      expect(
        readCorpIceInstallFacts(f.input, action, source, "hq").profile,
      ).toBeUndefined();
    },
  );

  it("recognizes a controlled conditional paid stop without asserting it is funded", () => {
    const f = meta557Window("empty-install"),
      { source, action } = minotaurOffer(f.input);
    expect(
      readCorpIceInstallFacts(f.input, action, source, "hq").profile
        ?.hasImmediateStop,
    ).toBe(false);
    const encoded = action.payload!.postInstallEffectiveRunQuoteJson;
    assert.equal(typeof encoded, "string");
    const quote = JSON.parse(encoded as string);
    quote.conditionalEncounterEffects = [
      { kind: "corp_paid_add_end_the_run_subroutine", creditCost: 1 },
    ];
    action.payload!.postInstallEffectiveRunQuoteJson = JSON.stringify(quote);
    expect(
      readCorpIceInstallFacts(f.input, action, source, "hq").profile
        ?.hasImmediateStop,
    ).toBe(true);
  });

  it("retains the native Minotaur toll supplied by Tesseract after installation", () => {
    const f = meta557Window("tesseract-install"),
      { source, action } = minotaurOffer(f.input);
    const encoded = action.payload!.postInstallEffectiveRunQuoteJson;
    assert.equal(typeof encoded, "string");
    expect(JSON.parse(encoded as string).subroutines).toContainEqual(
      expect.objectContaining({
        type: "end_the_run_unless_runner_pays",
        amount: 1,
      }),
    );
    expect(
      readCorpIceInstallFacts(f.input, action, source, "hq").profile,
    ).toMatchObject({ isVisibleIce: true, hasMeaningfulTaxOrDamage: true });
    const next = applyMeta557Step(f.state, action);
    expect(next.corp.servers.find((s) => s.id === "hq")?.ice).toContain(
      source.instanceId,
    );
    const installed = getPlayerView(next, "corp")
      .servers.find((s) => s.id === "hq")
      ?.ice.find((c) => c.instanceId === source.instanceId);
    assert.ok(installed?.effectivePostRezRunQuote?.complete);
    expect(
      installed.effectivePostRezRunQuote.effectiveRunQuote.subroutines,
    ).toContainEqual(
      expect.objectContaining({
        type: "end_the_run_unless_runner_pays",
        amount: 1,
      }),
    );
    expectMeta557Replay(f.state, next);
  });

  it("preserves the actual Mastermind stop without an outer layer", () => {
    const f = meta557Window("hard-stop-install");
    const card = f.input.playerView.own.gripOrHq.find(
      (c) => c.definitionId === 88,
    );
    assert.ok(card);
    const action = f.input.legalActions.find(
      (a) =>
        a.type === "install_card" &&
        a.source === card.instanceId &&
        a.payload?.serverId === "hq",
    );
    assert.ok(action);
    expect(
      readCorpIceInstallFacts(f.input, action, card, "hq").profile,
    ).toMatchObject({ isVisibleIce: true, hasImmediateStop: true });
    const next = applyMeta557Step(f.state, action);
    const installed = getPlayerView(next, "corp")
      .servers.find((s) => s.id === "hq")
      ?.ice.find((c) => c.instanceId === card.instanceId);
    assert.ok(installed?.effectivePostRezRunQuote?.complete);
    expect(
      installed.effectivePostRezRunQuote.effectiveRunQuote.subroutines,
    ).toContainEqual(expect.objectContaining({ type: "end_the_run" }));
    expectMeta557Replay(f.state, next);
  });

  it("selects funded Mastermind protection for an actually threatened agenda", () => {
    const f = meta557Window("hard-stop-install"),
      builder = RealEngineFixtureBuilder.forState(f.state);
    builder.withCorpCardInHq(408);
    const input = f.inputFor(f.state),
      initial = structuredClone(f.state);
    const warm = restoreMeta557Window(input),
      result = chooseAiAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === result.actionId,
    );
    assert.ok(action?.source);
    expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(result.actionId).toBe(warm.actionId);
    expect(f.state.cardInstances[action.source]?.definitionId).toBe(88);
    const encoded = action.payload?.postInstallEffectiveRunQuoteJson;
    assert.equal(typeof encoded, "string");
    expect(JSON.parse(encoded as string).subroutines).toContainEqual(
      expect.objectContaining({ type: "end_the_run" }),
    );
    expect(
      result.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.defend_servers");
    const next = applyMeta557Step(f.state, action, result.selectedChoices);
    expect(next.cardInstances[action.source]?.zone.zone).toBe("serverIce");
    expectMeta557Replay(initial, next);
  });
});
