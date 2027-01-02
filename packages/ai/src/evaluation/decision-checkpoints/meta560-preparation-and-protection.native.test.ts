import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashGameState,
  replayEvents,
  validateGameState,
  visibleRunnerInitialProgramInstallCredits,
} from "@netgrid/engine";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { runnerCoverageInstallCreditPreparation } from "../../runner/rig-coverage/coverage-install-credit-preparation";
import { corpInstalledIceHasFreeFullBreak } from "../../corp/defense/corp-free-full-break";
import { buildCorpDefenseTurnPlanningSlice } from "../../corp/defense/corp-defense-turn-planning";
import { corpTerminalCentralRezReserveSignals } from "../../corp/defense/defense-discovery-support";
import { corpGlobalIceSupportAssetInstallSignal } from "../../corp/defense/defense-install-discovery";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { removeEverywhere } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { spendCorpAgendaPoints } from "../../../../engine/src/game/state/corp-agenda-point-cost";
import { trashRunnerInstalledProgram } from "../../../../engine/src/game/state/runner-program-trash";
import { allocateCorpCentralDefenseFromAiFacts } from "../../corp/defense/corp-central-defense-facts-adapter";

const matches = new Set<string>();
function inputFor(state: any, context: any) {
  return buildAiDecisionInput(state, context.side, {
    difficulty: context.difficulty,
    profileId: context.profileId,
    ownDeckSnapshot: context.ownDeckSnapshot,
  });
}

function position(stem: string) {
  const model = JSON.parse(
    readFileSync(
      new URL("./fixtures/meta560-" + stem + ".model.json", import.meta.url),
      "utf8",
    ),
  );
  const { state, actorContext } = model;
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  matches.add(state.matchId);
  const stateHash = hashGameState(state);
  const input = inputFor(state, actorContext);
  expect(hashGameState(state)).toBe(stateHash);
  return { native: { input, stateHash }, state };
}
function choose(native: any, dto = false) {
  const input = dto
    ? { ...native.input, ...buildAiDecisionInputDto(native.input) }
    : structuredClone(native.input);
  input.planningStateIdentity = buildPlanningStateIdentity(input);
  const before = JSON.stringify(input),
    result = chooseAiAction(input);
  expect(JSON.stringify(input)).toBe(before);
  expect(result.fallbackUsed).toBe(false);
  expect(result.timeoutUsed).toBe(false);
  expect(
    input.legalActions.some((a: any) => a.actionId === result.actionId),
  ).toBe(true);
  return { input, result, portfolio: residentPlanPortfolioSnapshot(input)! };
}
function candidates(input: any) {
  return buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: Object.fromEntries(
      input.playerView.own.gripOrHq.map((c: any) => [
        c.instanceId,
        c.definitionId,
      ]),
    ),
  });
}
function apply(state: any, actionId: string, side: "corp" | "runner") {
  expect(getLegalActions(state, side)).toContainEqual(
    expect.objectContaining({
      actionId,
      expiresAtStateVersion: state.stateVersion,
    }),
  );
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error(JSON.stringify(result.error));
  expect(validateGameState(result.state)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    state,
    result.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.errors).toEqual([]);
  expect(hashGameState(replay.state)).toBe(hashGameState(result.state));
  return result.state;
}
afterEach(() => {
  for (const matchId of matches) releaseAiMatchRuntime(matchId);
  matches.clear();
});
describe("pairing 560: purpose-bound preparation and honest protection facts", () => {
  it.each([false, true])(
    "installs the credit source before its exact Coverage answer through DTO=%s",
    (dto) => {
      const f = position("r1-g10-d9-installer-order"),
        { input, result, portfolio } = choose(f.native, dto);
      const action = input.legalActions.find(
        (a: any) => a.actionId === result.actionId,
      );
      expect(f.state.cardInstances[action.source]?.definitionId).toBe(287);
      const plan = result.decisionDebug!.planFirstDecision!;
      expect(plan.selectedPlan?.moduleId).toBe("runner.rig_and_coverage");
      expect(plan.route).toMatchObject({
        actionId: action.actionId,
        stateVersion: f.state.stateVersion,
        planInstanceId: plan.leafExecutorInstanceId,
      });
      const gap = (
        portfolio.instances.find(
          (p: any) =>
            p.moduleId === "runner.rig_and_coverage" &&
            (p.moduleState as any).phase === "prepare_coverage",
        )!.moduleState as any
      ).gap;
      expect(gap.installCreditPreparation).toMatchObject({
        actionId: action.actionId,
        savedLiquidCredits: 2,
        targetDefinitionId: 226,
        stateVersion: f.state.stateVersion,
      });
      const installed = apply(f.state, action.actionId, "runner");
      const nextInput = inputFor(installed, input);
      const next = chooseAiAction(nextInput);
      const answer = nextInput.legalActions.find(
        (a: any) => a.actionId === next.actionId,
      )!;
      expect(answer).toMatchObject({
        type: "install_card",
        source: gap.installCreditPreparation.targetCardInstanceId,
        payload: { runnerInstallPaymentHostedCredits: 2 },
      });
      expect(
        next.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
      ).toBe("runner.rig_and_coverage");
      expect(next.fallbackUsed).toBe(false);
      const paid = apply(installed, answer.actionId, "runner");
      expect(paid.runner.credits).toBe(f.state.runner.credits);
      expect(paid.runner.clicks).toBe(f.state.runner.clicks - 2);
      expect(hashGameState(f.state)).toBe(f.native.stateHash);
    },
  );
  it.each([
    "last_click",
    "urgent",
    "conversion",
    "memory",
    "no_saving",
    "other_answer",
  ])(
    "keeps direct Coverage without profitable safe preparation: %s",
    (variant) => {
      const { native } = position("r1-g10-d9-installer-order"),
        { input, portfolio } = choose(native);
      const gap = structuredClone(
        (
          portfolio.instances.find(
            (p: any) =>
              p.moduleId === "runner.rig_and_coverage" &&
              (p.moduleState as any).phase === "prepare_coverage",
          )!.moduleState as any
        ).gap,
      );
      delete gap.preparationActionIds;
      delete gap.installCreditPreparation;
      expect(
        runnerCoverageInstallCreditPreparation(input, gap)
          .installCreditPreparation,
      ).toMatchObject({ targetDefinitionId: 226, savedLiquidCredits: 2 });
      if (variant === "last_click") input.playerView.own.clicks = 1;
      if (variant === "urgent") gap.priorityClass = "P2";
      if (variant === "conversion") gap.sameTurnRunConversion = {};
      if (variant === "memory") input.playerView.own.memoryLimit = 1;
      if (variant === "other_answer") gap.handAnswerDefinitionId = "other";
      if (variant === "no_saving")
        for (const a of input.legalActions.filter((a: any) =>
          gap.installActionIds.includes(a.actionId),
        ))
          a.costs = [{ clicks: 1, credits: 1 }];
      expect(
        runnerCoverageInstallCreditPreparation(input, gap)
          .installCreditPreparation,
      ).toBeUndefined();
    },
  );
  it("takes initial restricted credits only from the canonical source lifecycle", () => {
    const { native } = position("r1-g10-d9-installer-order");
    const hand = native.input.playerView.own.gripOrHq;
    const installer = hand.find((c: any) => c.definitionId === 287);
    const program = hand.find((c: any) => c.definitionId === 226);
    assert.ok(installer);
    assert.ok(program);
    expect(visibleRunnerInitialProgramInstallCredits(installer)).toBe(2);
    expect(visibleRunnerInitialProgramInstallCredits(program)).toBe(0);
  });
  it("retains legal staging but does not claim Glacier ready without its mandatory point", () => {
    const { native, state } = position("r1-g1-d129-glacier-staging"),
      { input, portfolio } = choose(native);
    const signals = (
      portfolio.instances.find((p) => p.moduleId === "corp.defend_servers")!
        .moduleState as any
    ).signals;
    const staging = signals.filter(
      (s: any) => s.kind === "score_protection_staging_install",
    );
    expect(staging.length).toBeGreaterThan(0);
    expect(staging.some((s: any) => s.sourceDefinitionId === 15)).toBe(false);
    const source = input.playerView.own.gripOrHq.find(
      (c: any) => c.definitionId === 15,
    )!;
    const glacierAction = input.legalActions.find(
      (a: any) =>
        a.type === "install_card" &&
        a.source === source.instanceId &&
        a.payload.serverId === "new_remote",
    )!;
    expect(input.playerView.own.agendaPoints).toBe(0);
    expect(
      glacierAction.payload.postInstallRezQuoteMandatoryAgendaPointCost,
    ).toBe(1);
    expect(
      JSON.parse(glacierAction.payload.postInstallFortRunQuoteJson),
    ).toMatchObject({
      complete: true,
      rezComposition: { status: "not_certified" },
    });
    const params = {
      input,
      defenseNeeds: staging,
      economyNeeds: [],
      candidates: candidates(input),
      stateIdentity: buildPlanningStateIdentity(input),
    };
    const slice = buildCorpDefenseTurnPlanningSlice(params);
    expect(slice.lines.map((l) => l.currentActionId).sort()).toEqual(
      staging.map((s: { actionId: string }) => s.actionId).sort(),
    );
    expect(
      slice.lines.some((l) => l.currentActionId === glacierAction.actionId),
    ).toBe(false);
    // The point cost belongs to one source. Another affordable layer may
    // be ready in this same window without spending any agenda points.
    for (const line of slice.lines) {
      const offer = input.legalActions.find(
        (a: { actionId: string }) => a.actionId === line.currentActionId,
      )!;
      const ready =
        offer.payload!.postInstallRezQuoteMandatoryAgendaPointCost === 0 &&
        line.fundingGapAfter === 0;
      expect(line.rezReadyAfterLine).toBe(ready);
      expect(line.campaignQuote.nextMilestoneId).toBe(
        ready
          ? "score_remote_ice_staged_rez_ready"
          : "score_remote_ice_staged_for_later_rez",
      );
    }
    expect(slice.lines.some((l) => l.rezReadyAfterLine)).toBe(true);
    // Parallel one-point position: preserve the HQ agenda and regenerate all
    // dependent native facts before applying the same bound staging goals.
    const fundedState = structuredClone(state);
    const bankId = fundedState.corp.rd.find(
      (id: string) => fundedState.cardInstances[id].definitionId === 66,
    )!;
    expect(bankId).toBeDefined();
    removeEverywhere(fundedState, bankId);
    fundedState.corp.scoreArea.push(bankId);
    Object.assign(fundedState.cardInstances[bankId], {
      zone: { side: "corp", zone: "scoreArea" },
      faceup: true,
      rezzed: true,
    });
    spendCorpAgendaPoints(
      fundedState,
      getPlayerView(fundedState, "corp").own.agendaPoints - 1,
    );
    expect(validateGameState(fundedState)).toEqual({ ok: true, errors: [] });
    releaseAiMatchRuntime(input.matchId);
    const fundedInput = inputFor(fundedState, input);
    expect(fundedInput.playerView.own.agendaPoints).toBe(1);
    const funded = choose({ input: fundedInput });
    const fundedSignals = (
      funded.portfolio.instances.find(
        (p) => p.moduleId === "corp.defend_servers",
      )!.moduleState as any
    ).signals.filter((s: any) => s.kind === "score_protection_install");
    expect(fundedSignals).toContainEqual(
      expect.objectContaining({
        actionId: glacierAction.actionId,
        sourceDefinitionId: 15,
      }),
    );
    const fundedParams = {
      ...params,
      input: fundedInput,
      defenseNeeds: fundedSignals,
      candidates: candidates(fundedInput),
      stateIdentity: buildPlanningStateIdentity(fundedInput),
    };
    const fundedSlice = buildCorpDefenseTurnPlanningSlice(fundedParams);
    expect(
      fundedSlice.lines.find(
        (l) => l.currentActionId === glacierAction.actionId,
      ),
    ).toMatchObject({
      rezReadyAfterLine: true,
    });
    // Exercise the line builder separately with a controlled staging
    // request. Discovery already excludes this unfunded protection above.
    const request = {
      ...staging[0],
      defenseId: "controlled-glacier-staging",
      actionId: glacierAction.actionId,
      sourceCardInstanceId: glacierAction.source,
      sourceDefinitionId: 15,
    };
    const reprice = (context: typeof params) =>
      buildCorpDefenseTurnPlanningSlice({ ...context, defenseNeeds: [request] })
        .lines;
    expect(reprice(params)).toMatchObject([
      {
        currentActionId: glacierAction.actionId,
        rezReadyAfterLine: false,
        campaignQuote: {
          nextMilestoneId: "score_remote_ice_staged_for_later_rez",
        },
      },
    ]);
    expect(reprice(fundedParams)).toMatchObject([
      {
        currentActionId: glacierAction.actionId,
        rezReadyAfterLine: true,
        campaignQuote: { nextMilestoneId: "score_remote_ice_staged_rez_ready" },
      },
    ]);
    for (const a of fundedInput.legalActions)
      if (a.payload?.postInstallRezQuoteComplete)
        delete a.payload.postInstallRezQuoteMandatoryAgendaPointCost;
    expect(() => reprice(fundedParams)).toThrow();
  });
  it.each(["missing", "incomplete", "drift"])(
    "does not admit bounded score staging from a %s after-install snapshot",
    (variant) => {
      const { native, state } = position("r1-g1-d129-glacier-staging");
      const control = choose(native);
      expect(
        (
          control.portfolio.instances.find(
            (p) => p.moduleId === "corp.defend_servers",
          )!.moduleState as any
        ).signals.some(
          (signal: any) => signal.kind === "score_protection_staging_install",
        ),
      ).toBe(true);
      releaseAiMatchRuntime(state.matchId);
      for (const action of native.input.legalActions) {
        if (
          action.type !== "install_card" ||
          action.payload?.placement !== "ice"
        )
          continue;
        if (variant === "missing") {
          delete action.payload.postInstallFortRunQuoteJson;
        } else {
          const serialized = action.payload.postInstallFortRunQuoteJson;
          assert.ok(typeof serialized === "string");
          const quote = JSON.parse(serialized);
          if (variant === "incomplete") {
            quote.complete = false;
            quote.reason = "on_install_lifecycle_projection_required";
            quote.unavailableIceId = action.source;
            delete quote.ice;
            delete quote.rezComposition;
          } else {
            quote.expiresAtStateVersion += 1;
          }
          action.payload.postInstallFortRunQuoteJson = JSON.stringify(quote);
        }
      }
      const { portfolio } = choose(native);
      const signals = (
        portfolio.instances.find((p) => p.moduleId === "corp.defend_servers")!
          .moduleState as any
      ).signals;
      expect(
        signals.some(
          (signal: any) => signal.kind === "score_protection_staging_install",
        ),
      ).toBe(false);
    },
  );
  it.each([false, true])(
    "places global support outside its current scoring slot through DTO=%s",
    (dto) => {
      const { native, state } = position("r1-g28-d470-masons-overwrite"),
        { input, result, portfolio } = choose(native, dto);
      const action = input.legalActions.find(
        (a: any) => a.actionId === result.actionId,
      );
      expect(action).toMatchObject({
        type: "install_card",
        source: "c39p",
        payload: { serverId: "new_remote" },
      });
      expect(
        result.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
      ).toBe("corp.defend_servers");
      const projects = portfolio.instances
        .filter((p) => p.moduleId === "corp.score_agenda")
        .map((p) => (p.moduleState as any).signal)
        .filter(
          (p) =>
            p.protectionNeed?.observedAtStateVersion ===
            input.playerView.stateVersion,
        );
      const all = candidates(input),
        old = all.find(
          (c) =>
            c.sourceCardInstanceId === action.source &&
            input.legalActions.find((a: any) => a.actionId === c.actionId)
              ?.payload?.serverId === "r1",
        )!;
      expect(
        corpGlobalIceSupportAssetInstallSignal(input, old, projects, all),
      ).toBeUndefined();
      expect(
        corpGlobalIceSupportAssetInstallSignal(input, old, [], all),
      ).toMatchObject({ serverId: "r1" });
      let current = apply(state, action.actionId, "corp");
      for (let i = 0; i < 3 && current.activeSide === "corp"; i++) {
        const nextInput = inputFor(current, input);
        const next = chooseAiAction(nextInput);
        expect(next.fallbackUsed).toBe(false);
        current = apply(current, next.actionId!, "corp");
      }
      const support = getPlayerView(current, "corp")
        .servers.flatMap((s) => s.root)
        .find((c) => c.instanceId === action.source);
      expect(support?.rezzed).toBe(true);
      expect(
        getPlayerView(current, "corp").own.heapOrArchives.map(
          (c) => c.instanceId,
        ),
      ).not.toContain(action.source);
    },
  );
  it("removes only the certified free-break reserve and retains the independent terminal draw", () => {
    const { native, state } = position("r1-g33-d209-score-before-purge"),
      { input, result, portfolio } = choose(native);
    const defense = portfolio.instances.find(
      (p) => p.moduleId === "corp.defend_servers",
    )!.moduleState as any;
    const ice = input.playerView.servers.find((s: any) => s.id === "rd").ice[1];
    expect(corpInstalledIceHasFreeFullBreak(input, ice, "rd")).toBe(true);
    expect(
      defense.signals.some((s: any) =>
        s.defenseId.startsWith("terminal-central-rez-reserve:rd:"),
      ),
    ).toBe(false);
    expect(result.actionId).toBe(currentOffer(input, "draw_card").actionId);
    expect(
      result.decisionDebug!.planFirstDecision!.priority?.effectiveClass,
    ).toBe("P2");
    const withoutFreeBreaker = structuredClone(state);
    const removed = withoutFreeBreaker.runner.rig.programs.filter(
      (id: string) =>
        [31, 286, 321].includes(
          withoutFreeBreaker.cardInstances[id].definitionId,
        ),
    );
    expect(removed.length).toBeGreaterThan(0);
    for (const id of removed)
      trashRunnerInstalledProgram(withoutFreeBreaker, id);
    expect(validateGameState(withoutFreeBreaker)).toEqual({
      ok: true,
      errors: [],
    });
    releaseAiMatchRuntime(input.matchId);
    const counterInput = inputFor(withoutFreeBreaker, input);
    const counterIce = counterInput.playerView.servers
      .find((s) => s.id === "rd")!
      .ice.find((card) => card.instanceId === ice.instanceId)!;
    expect(
      corpInstalledIceHasFreeFullBreak(counterInput, counterIce, "rd"),
    ).toBe(false);
    expect(
      corpTerminalCentralRezReserveSignals(
        counterInput,
        allocateCorpCentralDefenseFromAiFacts({ input: counterInput }),
        candidates(counterInput), [],
      ),
    ).toContainEqual(
      expect.objectContaining({
        phase: "fund_rez_reserve",
        targetIceInstanceId: ice.instanceId,
      }),
    );
  });
  it.each(["stale", "target", "tax", "extra_effect", "insufficient_strength"])(
    "does not certify a free break from incomplete or costly facts: %s",
    (variant) => {
      const { native } = position("r1-g33-d209-score-before-purge"),
        input = native.input;
      const server = input.playerView.servers.find((s: any) => s.id === "rd");
      assert.ok(server);
      const ice = server.ice[1];
      assert.ok(ice);
      const post = ice.effectivePostRezRunQuote;
      assert.ok(post?.complete);
      expect(corpInstalledIceHasFreeFullBreak(input, ice, "rd")).toBe(true);
      if (variant === "stale") post.expiresAtStateVersion--;
      if (variant === "target") post.targetServerId = "hq";
      if (variant === "tax")
        post.effectiveRunQuote.breakSubroutineAdditionalCostPerSubroutine = 1;
      if (variant === "extra_effect")
        post.effectiveRunQuote.subroutines.push({
          id: "damage",
          type: "do_damage",
        });
      if (variant === "insufficient_strength")
        post.effectiveRunQuote.encounterStrength = 3;
      expect(corpInstalledIceHasFreeFullBreak(input, ice, "rd")).toBe(false);
    },
  );
});
