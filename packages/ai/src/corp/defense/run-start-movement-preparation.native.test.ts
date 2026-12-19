import {
  printedRez,
  moveFee,
} from "../../test-fixtures/printed-card.test-support";
import { assessCorpBoardProtectionDelta } from "./board-protection-delta";
import { afterEach, expect, it } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  applyAction,
  hashState,
  replayEvents,
  buildMatchPlayerOffer,
  getPlayerView,
  validateGameState,
} from "@netgrid/engine";
import type { GameState, LegalAction } from "@netgrid/shared";
import {
  corpDeck as moveDeck,
  runnerDeck,
} from "../../../../../tests/maintenance-window/switchyard/fixture";
import { corpDeck as swapDeck } from "../../../../../tests/maintenance-window/cross-coupling/fixture";
import { toRunnerTurnFromCorpMain } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addRezzedCorpIceForTest,
  addInstalledRunnerProgramForTest,
} from "../../../../engine/src/test-fixtures/index-test-helpers";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { currentRootRezPreparationFacts } from "../../actions/root-rez-preparation-facts";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);
function execute(
  s: GameState,
  a: LegalAction,
  selectedChoices?: Record<string, unknown>,
) {
  const r = applyAction(s, {
    matchId: s.matchId,
    side: a.side,
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!r.ok) throw Error(JSON.stringify(r.error));
  return r.state;
}
function input(s: GameState) {
  const counts = new Map<number, number>();
  for (const c of Object.values(s.cardInstances))
    if (c.owner === "corp" && c.instanceId !== s.corp.identity)
      counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(s, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "native-mobile-root-preparation",
      side: "corp",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
function fixture(
  kind: "move" | "swap",
  mode: "useful" | "blocked" | "budget",
  donorDefinition = 622,
) {
  const id = kind === "move" ? 652 : 709;
  const baseDeck = kind === "move" ? moveDeck : swapDeck;
  const corpDeck = {
    ...baseDeck,
    cards: [
      ...baseDeck.cards.filter((c) => c.id !== 28),
      { id: 28, quantity: 1 },
    ],
  };
  let s = createGameAfterSetup({
    seed: "native-mobile-root-" + kind + mode,
    corpDeck,
    runnerDeck,
  });
  s = execute(
    s,
    getLegalActions(s, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCardInHq(id)
    .withCorpRemoteRoot("r1", 28, 0)
    .withCorpCredits(mode === "budget" ? printedRez(id) + moveFee(id) - 1 : 20)
    .withRunnerCredits(2);
  const local = addRezzedCorpIceForTest(s, 491, "r1", "prep_local"),
    donor = addRezzedCorpIceForTest(s, donorDefinition, "r2", "prep_donor");
  for (const server of ["hq", "rd", "archives"] as const)
    addRezzedCorpIceForTest(s, 622, server, "prep_blocked_" + server);
  if (mode !== "blocked")
    addInstalledRunnerProgramForTest(s, 710, "prep_breaker");
  const asset = s.corp.servers.find((s) => s.id === "r1")!.root[0]!;
  Object.assign(s.cardInstances[asset]!, { rezzed: true, faceup: true });
  s.corp.clicks = 1;
  const source = s.corp.hq.find(
    (card) => s.cardInstances[card]!.definitionId === id,
  )!;
  expect(validateGameState(s)).toEqual({ ok: true, errors: [] });
  return { state: s, source, local, donor };
}
function inactiveOuter(f: ReturnType<typeof fixture>) {
  const id = addRezzedCorpIceForTest(f.state, 705, "r1", "optional_outer");
  Object.assign(f.state.cardInstances[id]!, { rezzed: false, faceup: false });
  expect(validateGameState(f.state).ok).toBe(true);
}
it("does not count the outermost strength bonus of an ICE swapped behind an inactive layer", () => {
  const f = fixture("swap", "useful");
  inactiveOuter(f);
  const current = input(f.state);
  const install = current.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.payload?.serverId === "r1" &&
      a.source === f.source,
  )!;
  const q = currentRootRezPreparationFacts(current, install)!.quote;
  if (q.kind !== "run_start_ice_move" || !q.projection.complete)
    throw Error("Missing swap projection");
  const route = q.projection.routes.find(
    (r) => r.target.iceInstanceId === f.donor,
  )!;
  const moved = route.after.servers
    .find((s) => s.id === q.sourceServerId)!
    .ice.find((c) => c.instanceId === f.donor)!;
  expect(moved.strength).toBe(1);
  expect(
    moved.effectiveRunQuote?.subroutines.filter(
      (s) => s.type === "end_the_run",
    ),
  ).toHaveLength(2);
  const delta = assessCorpBoardProtectionDelta(
    current,
    q.projection.before,
    route.after,
    q.sourceServerId,
    "swap_active_layers",
  );
  // Crowbar can overload once to break both stops and the loss together.
  expect(delta).toMatchObject({ known: true, gain: 0 });
  expect(chooseAiAction(current).actionId).not.toBe(install.actionId);
});
it.each([
  ["move", false],
  ["swap", false],
  ["swap", true],
] as const)(
  "prepares a funded useful %s from HQ through native install, rez and actual movement (inactive outer ICE: %s)",
  (kind, outer) => {
    const f = fixture(kind, "useful", outer ? 691 : 622);
    if (outer) {
      inactiveOuter(f);
    }
    const before = structuredClone(f.state),
      current = input(f.state),
      d = chooseAiAction(current);
    const head = current.legalActions.find((a) => a.actionId === d.actionId)!;
    expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
    expect({
      type: head.type,
      source: head.source,
      serverId: head.payload?.serverId,
    }).toEqual({ type: "install_card", source: f.source, serverId: "r1" });
    expect(d.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
      "corp.defend_servers",
    );
    const facts = currentRootRezPreparationFacts(current, head)!;
    expect(facts.quote.kind).toBe("run_start_ice_move");
    if (facts.quote.kind !== "run_start_ice_move")
      throw Error("Missing shared preparation quote");
    expect(facts.quote.projection.complete).toBe(true);
    expect(hashState(f.state)).toBe(hashState(before));
    expect(
      buildAiDecisionInputDto(current).legalActions.find(
        (a) => a.actionId === head.actionId,
      )?.payload?.corpRootRezPreparationQuoteJson,
    ).toBe(head.payload?.corpRootRezPreparationQuoteJson);
    for (const view of [
      getPlayerView(f.state, "runner"),
      buildMatchPlayerOffer(getPlayerView(f.state, "corp")),
    ])
      expect(JSON.stringify(view)).not.toContain(
        "corpRootRezPreparationQuoteJson",
      );
    let state = execute(f.state, head, d.selectedChoices);
    if (kind === "swap") {
      const next = input(state),
        rez = chooseAiAction(next),
        a = next.legalActions.find((a) => a.actionId === rez.actionId)!;
      expect(a).toMatchObject({ type: "rez_card", source: f.source });
      expect(rez.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
        "corp.defend_servers",
      );
      state = execute(state, a, rez.selectedChoices);
    }
    expect(state.cardInstances[f.source]!.rezzed).toBe(true);
    state = toRunnerTurnFromCorpMain(state);
    state = execute(
      state,
      getLegalActions(state, "runner").find(
        (a) => a.type === "start_run" && a.payload?.serverId === "r1",
      )!,
    );
    const runInput = input(state),
      move = chooseAiAction(runInput);
    expect(move.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
      "corp.defend_servers",
    );
    const ids = move.selectedChoices?.selectedOptionIds;
    expect(ids).toEqual([expect.stringMatching(/^ice_move_/)]);
    const selectedIds = move.selectedChoices!.selectedOptionIds as string[];
    const selected = runInput.playerView.pendingChoice!.options.find(
      (o) => o.id === selectedIds[0],
    )!;
    const movedId = selected.metadata!.targetCardInstanceId!;
    if (!facts.quote.projection.complete)
      throw Error("Unproven prepared route");
    expect(
      facts.quote.projection.routes.some(
        (r) => r.target.iceInstanceId === movedId,
      ),
    ).toBe(true);
    state = execute(
      state,
      runInput.legalActions.find((a) => a.actionId === move.actionId)!,
      move.selectedChoices,
    );
    expect(state.corp.credits).toBe(
      before.corp.credits -
        (printedRez(kind === "move" ? 652 : 709) +
          moveFee(kind === "move" ? 652 : 709)),
    );
    expect(state.cardInstances[movedId]!.zone).toMatchObject({
      zone: "serverIce",
      serverId: "r1",
    });
    expect(
      replayEvents(before, state.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
  },
);
it.each(["move", "swap"] as const)(
  "holds %s setup when the same legal install has no protection gain or funded activation",
  (kind) => {
    for (const mode of ["blocked", "budget"] as const) {
      resetResidentPlanPortfolioMemory();
      const f = fixture(kind, mode),
        current = input(f.state);
      expect(
        current.legalActions.some(
          (a) =>
            a.type === "install_card" &&
            a.source === f.source &&
            a.payload?.serverId === "r1",
        ),
      ).toBe(true);
      const d = chooseAiAction(current),
        head = current.legalActions.find((a) => a.actionId === d.actionId)!;
      expect(head.source).not.toBe(f.source);
      expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
    }
  },
);
