import { currentOffer } from "../test-fixtures/current-offer.test-support";
import { afterEach, expect, it } from "vitest";
import type { DeckDefinition, GameState, LegalAction } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { toRunnerTurnFromCorpMain } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import {
  buildAiDecisionInput,
  selectAiDecisionSideForState,
} from "../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../input-dto";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import type { AiDeckStrategyDeckSnapshot } from "../deck-strategy-snapshot";
import decks from "../runner/hand-development/fixtures/wartungsfenster-test-decks.json";
import { currentCorpDeckRecoveryImpact } from "./corp-deck-recovery-impact";
import { evaluateRunnerRunTargets } from "../runner-run-target-evaluation";
import { projectKnownRemoteTrashCommitment } from "../decision/known-remote-access-commitment";

const matches = new Set<string>();
afterEach(() => {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
});
function apply(
  state: GameState,
  action: LegalAction,
  selectedChoices?: Record<string, unknown>,
) {
  expect(action).toBeDefined();
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error(JSON.stringify(result.error));
  expect(validateGameState(result.state).ok).toBe(true);
  return result.state;
}
function inputFor(state: GameState, side: "corp" | "runner" = "runner") {
  const input = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot: decks.snapshots[side] as AiDeckStrategyDeckSnapshot,
  });
  Object.assign(input, buildAiDecisionInputDto(input));
  expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
  return input;
}
function fixture(label: string) {
  const matchId = `native-deck-recovery-${label}`;
  matches.add(matchId);
  let state = createGameAfterSetup({
    matchId,
    seed: matchId,
    runnerDeck: decks.decks.runner as DeckDefinition,
    corpDeck: decks.decks.corp as DeckDefinition,
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  const b = RealEngineFixtureBuilder.forState(state)
    .withCorpCredits(80)
    .withCorpHqSize(0)
    .withCorpRemoteRoot("r1", 675);
  for (const id of [622, 635, 655]) b.withRezzedCorpIceOnServer("hq", id);
  for (const id of [645, 654, 659, 642, 670])
    b.withRezzedCorpIceOnServer("rd", id);
  const source = state.corp.servers.find((s) => s.id === "r1")!.root[0]!;
  state = apply(
    state,
    getLegalActions(state, "corp").find(
      (a) => a.type === "rez_card" && a.source === source,
    )!,
  );
  state = toRunnerTurnFromCorpMain(state);
  RealEngineFixtureBuilder.forState(state)
    .withRunnerCredits(10)
    .withRunnerGripSize(0)
    .withRunnerProgramInstalled(665)
    .withRunnerProgramInstalled(630)
    .withRunnerProgramInstalled(631);
  state.runner.memoryUsed = 4;
  for (const id of [651, 644, 625, 647, 640])
    RealEngineFixtureBuilder.forState(state).withRunnerCardInGrip(id);
  // Current legal fixture zones: all remaining agendas stay private in HQ;
  // only non-agendas become public recovery targets. HQ may exceed its limit
  // outside its own discard window, as with a genuine opponent-turn draw.
  for (const id of [...state.corp.rd]) {
    if (
      planningCardByDefinitionId(state.cardInstances[id]!.definitionId)
        ?.cardType !== "agenda"
    )
      continue;
    state.corp.rd.splice(state.corp.rd.indexOf(id), 1);
    state.corp.hq.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "hq" },
      faceup: false,
      rezzed: false,
    });
  }
  for (const id of state.corp.rd.splice(2)) {
    state.corp.archives.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "archives" },
      faceup: true,
      rezzed: false,
    });
  }
  expect(validateGameState(state).ok).toBe(true);
  expect(state.corp.rd).toHaveLength(2);
  return { state, source };
}
it("admits the real denial goal and natively trashes its active source with actual payment and replay", () => {
  let { state, source } = fixture("positive");
  const before = structuredClone(state),
    beforeHash = hashState(state);
  const input = inputFor(state),
    visible = input.playerView.servers.find((s) => s.id === "r1")!.root[0]!;
  expect(currentCorpDeckRecoveryImpact(input, visible)).toMatchObject({
    strategicImpactRating: 3,
  });
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toMatchObject({
    type: "start_run",
    payload: { serverId: "r1" },
  });
  expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
    selectedPlan: { moduleId: "runner.contest_remote" },
    route: { actionId: action.actionId, stateVersion: state.stateVersion },
  });
  expect(hashState(state)).toBe(beforeHash);
  state = apply(state, action, decision.selectedChoices);
  let trashed = false;
  for (let steps = 0; state.run && steps < 40; steps++) {
    const side = selectAiDecisionSideForState(state).side;
    expect(side).toBeDefined();
    const current = inputFor(state, side!),
      selected = chooseAiAction(current);
    expect(selected).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const next = current.legalActions.find(
      (a) => a.actionId === selected.actionId,
    )!;
    const credits = state.runner.credits;
    const accessed = state.run?.accessedCardId;
    const breach = state.run?.breach;
    const deniesSource = next.type === "trash_accessed_card" && accessed === source;
    if (deniesSource) {
      const sourceRef = state.cardInstances[source]!.publicInstallation;
      expect(sourceRef).toBeDefined();
      expect(sourceRef).not.toBe(source);
      expect(next.source).toBe(sourceRef);
      expect(breach?.queue[breach.currentIndex]).toMatchObject({
        cardInstanceId: source,
        status: "accessed",
      });
    }
    state = apply(state, next, selected.selectedChoices);
    if (deniesSource) {
      expect(state.runner.credits).toBe(credits - 3);
      expect(state.corp.archives).toContain(source);
      trashed = true;
    }
  }
  expect(trashed).toBe(true);
  const replay = replayEvents(
    before,
    state.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
});
it.each(["many_cards", "unrezzed", "maintained", "no_public_target"])(
  "does not invent a current recovery threat: %s",
  (mode) => {
    const { state, source } = fixture(mode);
    if (mode === "many_cards")
      for (const id of state.corp.archives.splice(0, 5)) {
        state.corp.rd.push(id);
        Object.assign(state.cardInstances[id]!, {
          zone: { side: "corp", zone: "rd" },
          faceup: false,
          rezzed: false,
        });
      }
    if (mode === "unrezzed") state.cardInstances[source]!.rezzed = false;
    if (mode === "maintained") state.cardInstances[source]!.maintenance = true;
    if (mode === "no_public_target")
      for (const id of state.corp.archives)
        state.cardInstances[id]!.faceup = false;
    expect(validateGameState(state).ok).toBe(true);
    const input = inputFor(state),
      visible = input.playerView.servers.find((s) => s.id === "r1")!.root[0]!;
    expect(currentCorpDeckRecoveryImpact(input, visible)).toBeUndefined();
  },
);
it("uses a known face-up target without learning concealed Archives identities", () => {
  const { state } = fixture("mixed-public");
  for (const id of state.corp.archives.slice(1))
    state.cardInstances[id]!.faceup = false;
  const input = inputFor(state),
    visible = input.playerView.servers.find((s) => s.id === "r1")!.root[0]!;
  const archives = input.playerView.servers.find((s) => s.id === "archives")!.root;
  expect(archives.length).toBeLessThan(input.playerView.opponent.discardCount);
  const faceup = state.corp.archives[0]!;
  // Only the single face-up Archives card has a public position; the
  // concealed physical cards must not supply identifiers for this view.
  const known = archives.filter((card) => card.known);
  expect(known).toMatchObject([
    { instanceId: "archives-1", definitionId: state.cardInstances[faceup]!.definitionId },
  ]);
  for (const id of state.corp.archives)
    expect(archives.some((card) => card.instanceId === id)).toBe(false);
  for (const hidden of archives.filter((card) => !card.known))
    expect(hidden.definitionId).toBeUndefined();
  const fact = currentCorpDeckRecoveryImpact(input, visible);
  expect(fact?.evidenceCodes).toContain(
    "deck_recovery_known_faceup_nonagenda_targets:1",
  );
});
it("keeps actual trash cost and reserve checks when the denial source is valuable", () => {
  const { state } = fixture("poor");
  state.runner.credits = 2;
  const input = inputFor(state),
    visible = input.playerView.servers.find((s) => s.id === "r1")!.root[0]!;
  const target = projectKnownRemoteTrashCommitment(input, {
    serverId: "r1",
    definitionId: 675,
    rootType: "asset",
    trashCost: 3,
    creditsAfterPath: 2,
    visibleCard: visible,
  });
  expect(target).toMatchObject({
    payoff: "trash_unaffordable",
    technicallyAffordable: false,
    accessDecision: "defer_until_funded",
  });
});
it("publishes the actual prerun reserve gap to the existing funding owner", () => {
  const { state } = fixture("funding");
  RealEngineFixtureBuilder.forState(state).withCorpIceOnServer("r1", 622);
  const remoteTarget = () => {
    const input = inputFor(state);
    const run = currentOffer(input, "start_run", "r1");
    return evaluateRunnerRunTargets({
      input,
      deckCapabilities: input.ownDeckCapabilities!,
    }).find((t) => t.targetServerId === "r1" && t.actionId === run.actionId)!;
  };
  let target = remoteTarget();
  expect(target.prerunReserveQuote).toBeDefined();
  state.runner.credits =
    target.pathCost + target.prerunReserveQuote!.requiredCredits - 1;
  target = remoteTarget();
  expect(target.prerunReserveQuote?.creditGap).toBe(1);
  expect(target.fundingNeed.postRunFloorGap).toBeGreaterThanOrEqual(1);
  expect(target.fundingNeed.protectedLiquidReserve).toBeGreaterThanOrEqual(
    target.prerunReserveQuote!.requiredCredits,
  );
});
it("fails visibly when a recognized observed recovery source has no identity", () => {
  const { state } = fixture("missing-identity");
  const input = inputFor(state);
  expect(() =>
    currentCorpDeckRecoveryImpact(input, { known: true, definitionId: 675 }),
  ).toThrow(/invalid_player_view_card_projection/);
});
it("distinguishes a missing Archives view from intentionally concealed cards", () => {
  const { state } = fixture("missing-archives");
  const input = inputFor(state),
    source = input.playerView.servers.find((s) => s.id === "r1")!.root[0]!;
  const context = {
    side: input.side,
    playerView: {
      ...input.playerView,
      servers: input.playerView.servers.filter((s) => s.id !== "archives"),
    },
  };
  expect(() => currentCorpDeckRecoveryImpact(context, source)).toThrow(
    /invalid_player_view_card_projection/,
  );
});
