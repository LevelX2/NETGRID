import { printedRez } from "../../test-fixtures/printed-card.test-support";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
  CARD_DEFINITIONS_BY_ID,
} from "@netgrid/engine";
import {
  juniperSetup,
  enterJuniper,
  apply,
} from "../../../../engine/src/test-fixtures/juniper-samurai-fixture";
import { toRunnerTurnFromCorpMain } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { addCorpCardToHqForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { requireEffectiveRunQuoteForKnownRezzedIce } from "../../run-analysis/visible-run-breaker-path";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { GameState, Side } from "@netgrid/shared";
import { CORP_DEFENSE_PORTFOLIO_INSTANCE_ID } from "../../plans/compact-plan-identity";

afterEach(resetResidentPlanPortfolioMemory);

it("preserves an explicitly unknown entry quote through the DTO and refuses a numeric path claim", () => {
  const f = juniperSetup(6);
  const s = apply(
    f.state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === f.ice &&
      a.payload?.serverId === "rd",
  );
  s.cardInstances[f.ice]!.rezzed = true;
  s.cardInstances[f.ice]!.faceup = true;
  s.cardInstances[f.rig[0]!]!.faceup = false;
  const input = decisionInput(s, "corp");
  const dto = buildAiDecisionInputDto(input);
  const ice = dto.playerView.servers.find((s) => s.id === "rd")!.ice[0]!;
  expect(ice.effectiveRunQuote).toBeUndefined();
  expect(ice.effectiveRunQuoteUnavailable).toEqual({
    status: "unknown",
    reason: "installed_card_visibility_unproven",
    stateVersion: s.stateVersion,
    iceInstanceId: f.ice,
    iceDefinitionId: 1026,
  });
  expect(() => requireEffectiveRunQuoteForKnownRezzedIce(ice)).toThrow(
    "ice_encounter_projection_unknown",
  );
  input.playerView.servers.find(
    (s) => s.id === "rd",
  )!.ice[0]!.effectiveRunQuoteUnavailable!.iceInstanceId = "foreign";
  expect(() => buildAiDecisionInputDto(input)).toThrow(
    "unavailable_ice_run_quote_binding_invalid",
  );
});

function decisionInput(s: GameState, side: Side) {
  const counts = new Map<number, number>();
  for (const card of Object.values(s.cardInstances))
    if (card.owner === side && card.instanceId !== s[side].identity)
      counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(s, side, {
    difficulty: "hard",
    eventTail: s.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "juniper-native-" + side,
      side,
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}

function decide(
  s: GameState,
  side: Side,
  expectedOwner = side === "corp"
    ? "corp.defend_servers"
    : "runner.convert_run_window",
) {
  const input = decisionInput(s, side);
  const dto = buildAiDecisionInputDto(input);
  const original =
    input.playerView.run?.encounteredIce?.effectiveRunQuote
      ?.installedCardEncounter;
  if (original)
    expect(
      dto.playerView.run!.encounteredIce!.effectiveRunQuote!
        .installedCardEncounter,
    ).toEqual(original);
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const action = getLegalActions(s, side).find(
    (a) => a.actionId === decision.actionId,
  );
  expect(action, JSON.stringify(decision.decisionDebug)).toBeDefined();
  const plan = decision.decisionDebug!.planFirstDecision!;
  if (
    s.pendingChoice &&
    action?.type === "resolve_choice" &&
    !plan.selectedPlan
  ) {
    expect(plan.executionOrigin).toMatchObject({
      rootPlanInstanceId: CORP_DEFENSE_PORTFOLIO_INSTANCE_ID,
      leafPlanInstanceId: CORP_DEFENSE_PORTFOLIO_INSTANCE_ID,
      windowId: s.pendingChoice!.choiceId,
      stateVersion: s.stateVersion,
    });
  } else {
    expect(
      plan.selectedPlan?.moduleId,
      JSON.stringify({
        action: action?.type,
        owner: plan.selectedPlan?.moduleId,
      }),
    ).toBe(expectedOwner);
    expect(plan.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: s.stateVersion,
    });
  }
  const result = applyAction(s, {
    matchId: s.matchId,
    side,
    actionId: decision.actionId!,
    clientKnownStateVersion: s.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return { state: result.state, action: action!, decision };
}

it("uses the native Defense installation head and later pays the regular rez cost using the conditional entry quote", () => {
  const f = juniperSetup(6);
  f.state.corp.clicks = 1;
  f.state.corp.credits = printedRez(1026);
  addCorpCardToHqForTest(f.state, 63, "defended-agenda");
  for (const id of [...f.state.corp.hq])
    if (
      id !== f.ice &&
      CARD_DEFINITIONS_BY_ID[f.state.cardInstances[id]!.definitionId]!.type !==
        "agenda"
    ) {
      removeFromAllZones(f.state, id);
      f.state.corp.rd.push(id);
      f.state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
  f.state.runner.credits = 1;
  const before = structuredClone(f.state);
  const installed = decide(f.state, "corp");
  expect(installed.action.type).toBe("install_card");
  expect(installed.action.source).toBe(f.ice);
  const serverId = String(installed.action.payload!.serverId);
  const installation = getLegalActions(f.state, "corp").find(
    (a) => a.actionId === installed.action.actionId,
  )!;
  expect(installation.payload?.serverId).toBe(serverId);
  const counted = f.state.runner.rig.programs.length + f.state.runner.rig.hardware.length;
  const entryStrength = Math.floor(counted / 2);
  const installQuote = JSON.parse(
    String(installation.payload!.postInstallFortRunQuoteJson),
  );
  expect(
    installQuote.ice[0].effectivePostRezRunQuote.effectiveRunQuote,
  ).toMatchObject({
    encounterStrength: entryStrength,
    installedCardEncounter: {
      assumption: "same_installed_cards_at_entry",
      value: entryStrength,
    },
  });
  const branches = JSON.parse(
    String(installation.payload!.postInstallSourceRezBranchesQuoteJson),
  );
  expect(branches.complete, JSON.stringify(branches)).toBe(true);
  expect(installed.state.corp.servers.find((fort) => fort.id === serverId)!.ice).toContain(f.ice);
  expect(installed.state.cardInstances[f.ice]!.rezzed).toBe(false);
  let s = toRunnerTurnFromCorpMain(installed.state);
  s = apply(
    s,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === serverId,
  );
  const credits = s.corp.credits;
  const rezzed = decide(s, "corp");
  expect(rezzed.action.type).toBe("rez_ice");
  expect(rezzed.action.source).toBe(f.ice);
  expect(rezzed.state.cardInstances[f.ice]!.rezzed).toBe(true);
  expect(rezzed.state.corp.credits).toBe(credits - printedRez(1026));
  expect(rezzed.state.run!.encounterInstalledCardSnapshot?.value).toBe(entryStrength);
  expect(getLegalActions(rezzed.state, "runner").some((a) => a.type === "break_subroutine")).toBe(false);
  const stopped = apply(rezzed.state, "runner", (a) => a.type === "continue_run");
  expect(stopped.run).toBeUndefined();
  const replay = replayEvents(
    before,
    stopped.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(stopped));
});

it("uses native Runner pumping and individual breaks through actual passage", () => {
  const f = enterJuniper(juniperSetup(6));
  let s = f.state;
  const before = structuredClone(s);
  for (let steps = 0; steps < 10 && s.run?.phase === "encounter_ice"; steps++) {
    const next = decide(s, "runner");
    expect(["pump_breaker", "break_subroutine", "continue_run"]).toContain(
      next.action.type,
    );
    s = next.state;
  }
  expect(s.run?.phase).toBe("movement");
  expect(s.run?.encounterInstalledCardSnapshot).toBeUndefined();
  expect(s.runner.credits).toBe(before.runner.credits - 8);
  const replay = replayEvents(before, s.eventLog.slice(before.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(s));
});

it.each([0, 6])(
  "evaluates Dr. Dreff's actual paid choice with %i counted cards, including affordable decline",
  (count) => {
    const f = juniperSetup(count, { temporary: true });
    for (const id of [...f.state.corp.hq])
      if (id !== f.ice) {
        removeFromAllZones(f.state, id);
        f.state.corp.rd.push(id);
        f.state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
      }
    f.state.runner.credits = 1;
    f.state.corp.clicks = 0;
    let s = decide(f.state, "corp", "corp.complete_turn").state;
    s = apply(
      s,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    );
    const option = s.pendingChoice!.options.find((o) => o.value === f.ice)!;
    const quote = JSON.parse(
      String(option.metadata!.temporaryEncounterBreakQuoteJson),
    );
    if (count)
      expect(quote).toMatchObject({
        status: "unaffordable",
        requiredCredits: 8,
      });
    const credits = s.corp.credits;
    const before = structuredClone(s);
    expect(credits).toBeGreaterThanOrEqual(2);
    const result = decide(s, "corp");
    expect(
      replayEvents(before, result.state.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(result.state),
    });
    expect(result.decision.selectedChoices?.selectedOptionIds).toEqual([
      count ? option.id : "decline",
    ]);
    expect(result.state.corp.credits).toBe(credits - (count ? 2 : 0));
    if (count) {
      expect(result.state.run!.encounterInstalledCardSnapshot?.value).toBe(3);
      const ended = apply(
        result.state,
        "runner",
        (a) => a.type === "continue_run",
      );
      expect(ended.run).toBeUndefined();
    } else expect(result.state.run?.encounteredIceId).not.toBe(f.ice);
  },
);
