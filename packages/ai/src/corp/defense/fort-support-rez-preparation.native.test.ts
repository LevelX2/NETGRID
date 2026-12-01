import { afterEach, expect, it } from "vitest";
import type {
  DeckDefinition,
  GameState,
  LegalAction,
  Side,
} from "@netgrid/shared";
import {
  applyAction,
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { toRunnerTurnFromCorpMain } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import type { AiDeckStrategyDeckSnapshot } from "../../deck-strategy-snapshot";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { currentRootRezPreparationFacts } from "../../actions/root-rez-preparation-facts";
import fixture from "../../runner/hand-development/fixtures/wartungsfenster-test-decks.json";
const matches = new Set<string>();
afterEach(() => {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
});
function apply(
  state: GameState,
  action: LegalAction,
  choices?: Record<string, unknown>,
) {
  const r = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(choices ? { selectedChoices: choices } : {}),
  });
  expect(r.ok).toBe(true);
  if (!r.ok) throw Error(r.error.code);
  expect(validateGameState(r.state).ok).toBe(true);
  return r.state;
}
function initial(id: number) {
  const matchId = `native-fort-rez-${id}`;
  matches.add(matchId);
  let state = createGameAfterSetup({
    matchId,
    seed: `fort-rez-${id}`,
    corpDeck: fixture.decks.corp as DeckDefinition,
    runnerDeck: fixture.decks.runner as DeckDefinition,
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  const b = RealEngineFixtureBuilder.forState(state)
    .withCorpCredits(12)
    .withRunnerCredits(0)
    .withCorpHqSize(0)
    .withCorpRemoteRoot("r1", 638, 0)
    .withCorpCardInHq(id)
    .withRezzedCorpIceOnServer("hq", 636)
    .withRezzedCorpIceOnServer("rd", 654);
  for (const card of [628, 663, 669, 684, 627]) b.withCorpCardInHq(card);
  if (id === 672)
    b.withCorpIceOnServer("r1", 635).withCorpIceOnServer("r1", 622);
  else
    b.withRezzedCorpIceOnServer("r2", 635).withRezzedCorpIceOnServer("r2", 622);
  const source = state.corp.hq.find(
    (c) => state.cardInstances[c]!.definitionId === id,
  )!;
  state = apply(
    state,
    getLegalActions(state, "corp").find(
      (a) =>
        a.type === "install_card" &&
        a.source === source &&
        a.payload?.serverId === "r1",
    )!,
  );
  if (state.pendingChoice) {
    const s = choose(state);
    state = apply(state, s.action, s.decision.selectedChoices);
  }
  state.corp.clicks = 0;
  return { state, source };
}
function choose(state: GameState, side: Side = "corp") {
  const input = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot: fixture.snapshots[side] as AiDeckStrategyDeckSnapshot,
  });
  Object.assign(input, buildAiDecisionInputDto(input));
  expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
  const decision = chooseAiAction(input),
    action = input.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return { input, decision, action };
}
function replay(before: GameState, after: GameState) {
  const r = replayEvents(
    before,
    after.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
  );
  expect(r.ok).toBe(true);
  expect(r.actualFinalStateHash).toBe(hashState(after));
}
it("rezzes the fixed-subtype discount and pays the actual discounted ICE price in the following run", () => {
  const f = initial(672),
    before = structuredClone(f.state),
    s = choose(f.state);
  expect(s.action).toMatchObject({ type: "rez_card", source: f.source });
  expect(s.decision.decisionDebug?.planFirstDecision).toMatchObject({
    selectedPlan: { moduleId: "corp.defend_servers" },
    route: { actionId: s.action.actionId, stateVersion: f.state.stateVersion },
  });
  const facts = currentRootRezPreparationFacts(s.input, s.action)!;
  expect(facts.quote).toMatchObject({
    kind: "local_ice_rez_discount",
    sourceRezCredits: 2,
    receivers: expect.arrayContaining([
      expect.objectContaining({ beforeCredits: 5, afterCredits: 3 }),
      expect.objectContaining({ beforeCredits: 3, afterCredits: 1 }),
    ]),
  });
  let state = apply(f.state, s.action);
  expect(state.corp.credits).toBe(10);
  expect(state.cardInstances[f.source]!.selectedSubtype).toBe("wall");
  state = toRunnerTurnFromCorpMain(state);
  state = apply(
    state,
    getLegalActions(state, "runner").find(
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    )!,
  );
  const rez = choose(state);
  expect(rez.action.type).toBe("rez_ice");
  const receiver =
    facts.quote.kind === "local_ice_rez_discount"
      ? facts.quote.receivers.find(
          (r) => r.cardInstanceId === rez.action.source,
        )
      : undefined;
  expect(receiver).toBeDefined();
  const cash = state.corp.credits;
  state = apply(state, rez.action, rez.decision.selectedChoices);
  expect(state.corp.credits).toBe(cash - receiver!.afterCredits);
  replay(before, state);
});
it("rezzes the mobile defense before run start, then the same Defense owner executes a real move", () => {
  const f = initial(652),
    before = structuredClone(f.state),
    s = choose(f.state);
  expect(s.action).toMatchObject({ type: "rez_card", source: f.source });
  expect(
    s.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.defend_servers");
  let state = apply(f.state, s.action);
  state = toRunnerTurnFromCorpMain(state);
  state = apply(
    state,
    getLegalActions(state, "runner").find(
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    )!,
  );
  const move = choose(state);
  expect(move.action.type).toBe("resolve_choice");
  expect(
    move.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.defend_servers");
  const choice = state.pendingChoice!,
    selected = (
      move.decision.selectedChoices!.selectedOptionIds as string[]
    )[0]!,
    option = choice.options.find((o) => o.id === selected)!;
  expect(option.metadata?.optionKind).toBe(
    "move_rezzed_ice_from_other_fort_to_outermost_at_run_start",
  );
  const cash = state.corp.credits;
  state = apply(state, move.action, move.decision.selectedChoices);
  expect(state.corp.credits).toBe(cash - 2);
  expect(state.corp.servers.find((s) => s.id === "r1")!.ice.at(-1)).toBe(
    option.metadata!.targetCardInstanceId,
  );
  replay(before, state);
});
it.each(["wrong_subtype", "no_donors", "activation_unfunded"])(
  "holds preparation without its bounded consumer: %s",
  (mode) => {
    const f = initial(mode === "wrong_subtype" ? 672 : 652);
    if (mode === "wrong_subtype")
      f.state.cardInstances[f.source]!.selectedSubtype = "sentry";
    if (mode === "activation_unfunded") f.state.corp.credits = 2;
    if (mode === "no_donors")
      for (const server of f.state.corp.servers)
        for (const id of server.ice)
          Object.assign(f.state.cardInstances[id]!, {
            rezzed: false,
            faceup: false,
          });
    expect(choose(f.state).action.source).not.toBe(f.source);
  },
);
it("binds private preparation facts and keeps them out of ordinary offers and public events", () => {
  const f = initial(672),
    s = choose(f.state);
  expect(s.action.payload?.corpRootRezPreparationQuoteJson).toBeTypeOf(
    "string",
  );
  for (const side of ["corp", "runner"] as const)
    expect(
      JSON.stringify(buildMatchPlayerOffer(getPlayerView(f.state, side))),
    ).not.toContain("corpRootRezPreparationQuoteJson");
  const after = apply(f.state, s.action);
  expect(
    JSON.stringify(after.eventLog.map((e) => e.publicPayload)),
  ).not.toContain("corpRootRezPreparationQuoteJson");
  const changed = structuredClone(s.input),
    a = changed.legalActions.find((a) => a.actionId === s.action.actionId)!;
  const q = JSON.parse(String(a.payload!.corpRootRezPreparationQuoteJson));
  q.receivers[0].beforeCredits++;
  a.payload!.corpRootRezPreparationQuoteJson = JSON.stringify(q);
  expect(() => currentRootRezPreparationFacts(changed, a)).toThrow(
    expect.objectContaining({ code: "engine_quote_contract_failed" }),
  );
  delete a.payload!.corpRootRezPreparationQuoteJson;
  expect(() => currentRootRezPreparationFacts(changed, a)).toThrow(
    expect.objectContaining({ code: "engine_quote_contract_failed" }),
  );
});

it.each([true, false])(
  "prepares the static trash tax only with a currently active useful receiver: %s",
  (active) => {
    const f = initial(626);
    RealEngineFixtureBuilder.forState(f.state).withCorpRemoteRoot(
      "r1",
      671,
      0,
      {
        rezzed: active,
        faceup: active,
      },
    );
    const before = structuredClone(f.state),
      selected = choose(f.state),
      rez = selected.input.legalActions.find(
        (a) => a.type === "rez_card" && a.source === f.source,
      )!;
    const facts = currentRootRezPreparationFacts(selected.input, rez)!;
    expect(facts.quote).toMatchObject({
      kind: "local_root_trash_tax",
      receivers: [
        expect.objectContaining({ beforeCredits: 3, afterCredits: 6 }),
      ],
    });
    if (active) {
      expect(selected.action.actionId).toBe(rez.actionId);
      expect(selected.decision.decisionDebug?.planFirstDecision).toMatchObject({
        selectedPlan: { moduleId: "corp.defend_servers" },
        route: { actionId: rez.actionId, stateVersion: f.state.stateVersion },
      });
      const after = apply(f.state, selected.action);
      expect(after.cardInstances[f.source]!.rezzed).toBe(true);
      expect(after.corp.credits).toBe(before.corp.credits - 3);
      replay(before, after);
    } else expect(selected.action.actionId).not.toBe(rez.actionId);
  },
);

it.each([4, 8])(
  "evaluates Lastregler against the actually approached outer ICE at multilayer HQ with %s Runner credits",
  (runnerCredits) => {
    const matchId = `native-lastregler-central-${runnerCredits}`;
    matches.add(matchId);
    let state = createGameAfterSetup({
      matchId,
      seed: matchId,
      corpDeck: fixture.decks.corp as DeckDefinition,
      runnerDeck: fixture.decks.runner as DeckDefinition,
    });
    state = apply(
      state,
      getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
    );
    RealEngineFixtureBuilder.forState(state)
      .withCorpCredits(12)
      .withRunnerCredits(runnerCredits)
      .withCorpHqSize(0)
      .withCorpCardInHq(638)
      .withCorpRemoteRoot("hq", 624)
      .withCorpRemoteRoot("r1", 637, 0, { rezzed: true, faceup: true })
      .withRezzedCorpIceOnServer("hq", 622)
      .withRezzedCorpIceOnServer("hq", 635)
      .withRunnerProgramInstalled(630);
    state.runner.memoryUsed = 1;
    state = toRunnerTurnFromCorpMain(state);
    state = apply(
      state,
      getLegalActions(state, "runner").find(
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      )!,
    );
    const before = structuredClone(state),
      selected = choose(state),
      source = state.corp.servers
        .find((s) => s.id === "hq")!
        .root.find((id) => state.cardInstances[id]!.definitionId === 624)!,
      rez = selected.input.legalActions.find(
        (a) => a.type === "rez_card" && a.source === source,
      )!,
      q = JSON.parse(
        String(rez.payload!.corpEncounterStrengthPreparationQuoteJson),
      );
    expect(q).toMatchObject({
      complete: true,
      context: "rez",
      targetServerId: "hq",
      targetDefinitionId: 635,
      iceOrder: expect.any(Array),
    });
    expect(q.iceOrder).toHaveLength(2);
    if (runnerCredits === 4) {
      expect(selected.action.actionId).toBe(rez.actionId);
      expect(selected.decision.evidence).toContain(
        `plan_assessment_evidence:corp_encounter_strength_preparation_conditional_visible_break_denial:hq:${rez.actionId}`,
      );
      expect(selected.decision.decisionDebug?.planFirstDecision).toMatchObject({
        selectedPlan: { moduleId: "corp.defend_servers" },
        route: { actionId: rez.actionId, stateVersion: state.stateVersion },
      });
      state = apply(state, selected.action);
      expect(state.cardInstances[source]!.rezzed).toBe(true);
      replay(before, state);
    } else {
      expect(selected.action.actionId).not.toBe(rez.actionId);
    }
  },
);
