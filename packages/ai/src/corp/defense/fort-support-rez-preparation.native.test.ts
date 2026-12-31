import { printedRez } from "../../test-fixtures/printed-card.test-support";
import { afterEach, expect, it, vi } from "vitest";
import * as registry from "../../../../engine/src/card-implementations/registry";
import type {
  DeckDefinition,
  GameState,
  LegalAction,
  Side,
} from "@netgrid/shared";
import {
  applyAction,
  buildMatchPlayerOffer,
  createGame,
  createGameAfterSetup,
  playerRuleQueries,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { scoreRunnerAgendaForTest, toRunnerTurnFromCorpMain } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import type { AiDeckStrategyDeckSnapshot } from "../../deck-strategy-snapshot";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { currentRootRezPreparationFacts } from "../../actions/root-rez-preparation-facts";
import { ORIGINALSET_DEFAULT_DECKS } from "@netgrid/shared";
import { corpCentralRezShortfall } from "./corp-defense-domain-signals";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { corpContext } from "../../runtime/plan-first/corp";
import type { CorpPlanDomain } from "../../plans/corp-tactical-plan-contracts";
import { corpDefenseSignalOwnsAction } from "./defense-discovery-support";
import fixture from "../../runner/hand-development/fixtures/wartungsfenster-test-decks.json";
const matches = new Set<string>();
afterEach(() => {
  vi.restoreAllMocks();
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
function initial(id: number, installed = true, scoring = true) {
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
    .withCorpCardInHq(id)
    .withRezzedCorpIceOnServer("hq", 636)
    .withRezzedCorpIceOnServer("rd", 654);
  if (scoring) b.withCorpRemoteRoot("r1", 638, 0);
  for (const card of [628, 669, 684, 627]) b.withCorpCardInHq(card);
  if (id === 672)
    b.withCorpIceOnServer(scoring ? "r1" : "rd", 635).withCorpIceOnServer(
      scoring ? "r1" : "rd",
      622,
    );
  else
    b.withRezzedCorpIceOnServer("r2", 635).withRezzedCorpIceOnServer("r2", 622);
  const source = state.corp.hq.find(
    (c) => state.cardInstances[c]!.definitionId === id,
  )!;
  if (!installed) return { state, source };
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
it.each([2, 3])(
  "builds a subtype discount of %s from its real HQ install through rez, choice and ICE payment",
  (amount) => {
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const impl = original(id);
        return id !== 672 || !impl?.modifiers
          ? impl
          : {
              ...impl,
              modifiers: impl.modifiers.map((m) =>
                m.kind === "rez_cost" ? { ...m, amount } : m,
              ),
            };
      },
    );
    const f = initial(672, false, false);
    // Three unpaid walls yield a net saving even with the smaller discount.
    RealEngineFixtureBuilder.forState(f.state).withCorpIceOnServer("rd", 635);
    f.state.corp.clicks = 1;
    const before = structuredClone(f.state);
    const head = choose(f.state);
    expect(head.action).toMatchObject({
      type: "install_card",
      source: f.source,
      payload: { serverId: "rd" },
    });
    expect(
      head.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.defend_servers");
    expect(
      currentRootRezPreparationFacts(head.input, head.action)?.quote,
    ).toMatchObject({
      stage: "prepare_source_install",
      sourceInstallCost: { clicks: 1, credits: 0 },
      sourceRezCredits: printedRez(672),
      kind: "local_ice_rez_discount",
    });
    let state = apply(f.state, head.action);
    const rez = choose(state);
    expect(rez.action).toMatchObject({ type: "rez_card", source: f.source });
    expect(
      rez.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.defend_servers");
    state = apply(state, rez.action);
    const setting = choose(state);
    expect(setting.decision.selectedChoices?.selectedOptionIds).toEqual([
      "wall",
    ]);
    state = apply(state, setting.action, setting.decision.selectedChoices);
    state = toRunnerTurnFromCorpMain(state);
    state = apply(
      state,
      getLegalActions(state, "runner").find(
        (a) => a.type === "start_run" && a.payload?.serverId === "rd",
      )!,
    );
    const ice = choose(state);
    expect(ice.action.type).toBe("rez_ice");
    expect(ice.action.source).toBe(state.run?.approachedIceId);
    const printed = state.cardInstances[ice.action.source]!.definitionId;
    const receiverQuote = currentRootRezPreparationFacts(
      head.input,
      head.action,
    )!.quote;
    if (receiverQuote.kind !== "local_ice_rez_discount")
      throw Error("Missing subtype quote");
    const receiver = receiverQuote.subtypeOptions
      .find((o) => o.subtype === "wall")!
      .receivers.find((r) => r.cardInstanceId === ice.action.source)!;
    expect(receiver.definitionId).toBe(printed);
    expect(ice.action.costs.reduce((n, c) => n + (c.credits ?? 0), 0)).toBe(
      receiver.afterCredits,
    );
    expect(receiver.beforeCredits - receiver.afterCredits).toBe(amount);
    const credits = state.corp.credits;
    state = apply(state, ice.action, ice.decision.selectedChoices);
    expect(state.corp.credits).toBe(
      credits - ice.action.costs.reduce((n, c) => n + (c.credits ?? 0), 0),
    );
    replay(before, state);
  },
);
it.each(["no_receivers", "unfunded"])(
  "declines HQ preparation without its funded conditional purpose (%s)",
  (mode) => {
    const f = initial(672, false, false);
    f.state.corp.clicks = 1;
    if (mode === "unfunded") f.state.corp.credits = 2;
    else
      for (const id of f.state.corp.servers.find((s) => s.id === "rd")!.ice)
        Object.assign(f.state.cardInstances[id]!, {
          rezzed: true,
          faceup: true,
        });
    const chosen = choose(f.state);
    expect(
      chosen.action.source === f.source &&
        chosen.decision.decisionDebug?.planFirstDecision?.selectedPlan
          ?.moduleId === "corp.defend_servers",
    ).toBe(false);
  },
);
it.each(["missing", "state", "source", "geometry", "install_cost", "rez_cost"])(
  "rejects drift in the current HQ preparation (%s)",
  (drift) => {
    const f = initial(672, false, false),
      actor = buildAiDecisionInput(f.state, "corp", {
        difficulty: "hard",
        ownDeckSnapshot: fixture.snapshots.corp as AiDeckStrategyDeckSnapshot,
      });
    const action = actor.legalActions.find(
      (a) =>
        a.type === "install_card" &&
        a.source === f.source &&
        a.payload?.serverId === "rd",
    )!;
    const q = JSON.parse(
      String(action.payload!.corpRootRezPreparationQuoteJson),
    );
    if (drift === "state") q.stateVersion++;
    if (drift === "source") q.sourceCardInstanceId = "foreign";
    if (drift === "geometry") q.iceOrder.reverse();
    if (drift === "install_cost") q.sourceInstallCost.credits++;
    if (drift === "rez_cost") q.sourceRezCredits = -1;
    action.payload!.corpRootRezPreparationQuoteJson = JSON.stringify(q);
    if (drift === "missing")
      delete action.payload!.corpRootRezPreparationQuoteJson;
    expect(() => currentRootRezPreparationFacts(actor, action)).toThrow(
      /engine_quote_contract_failed/,
    );
  },
);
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
it("rezzes the subtype discount, chooses the actual current setting and pays the following ICE price", () => {
  const f = initial(672);
  f.state.cardInstances[f.source]!.selectedSubtype = "sentry";
  const before = structuredClone(f.state),
    s = choose(f.state);
  expect(s.action).toMatchObject({ type: "rez_card", source: f.source });
  expect(s.decision.decisionDebug?.planFirstDecision).toMatchObject({
    selectedPlan: { moduleId: "corp.defend_servers" },
    route: { actionId: s.action.actionId, stateVersion: f.state.stateVersion },
  });
  const facts = currentRootRezPreparationFacts(s.input, s.action)!;
  expect(facts.quote).toMatchObject({
    kind: "local_ice_rez_discount",
    sourceRezCredits: printedRez(672),
    subtypeOptions: expect.arrayContaining([
      expect.objectContaining({
        subtype: "wall",
        receivers: expect.arrayContaining([
          ...[635, 622].map((definitionId) =>
            expect.objectContaining({
              definitionId,
              beforeCredits: printedRez(definitionId),
              afterCredits: Math.max(0, printedRez(definitionId) - 2),
            }),
          ),
        ]),
      }),
    ]),
  });
  let state = apply(f.state, s.action);
  expect(state.corp.credits).toBe(before.corp.credits - printedRez(672));
  expect(state.cardInstances[f.source]!.selectedSubtype).toBeUndefined();
  expect(state.pendingChoice?.source).toBe("corp.rez_ice_subtype");
  const setting = choose(state);
  expect(setting.decision.decisionDebug?.planFirstDecision).toMatchObject({
    selectedPlan: { moduleId: "corp.defend_servers" },
    route: {
      actionId: setting.action.actionId,
      stateVersion: state.stateVersion,
    },
  });
  expect(setting.decision.selectedChoices?.selectedOptionIds).toEqual(["wall"]);
  state = apply(state, setting.action, setting.decision.selectedChoices);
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
      ? facts.quote.subtypeOptions
          .find((o) => o.subtype === "wall")!
          .receivers.find((r) => r.cardInstanceId === rez.action.source)
      : undefined;
  expect(receiver).toBeDefined();
  const cash = state.corp.credits;
  state = apply(state, rez.action, rez.decision.selectedChoices);
  expect(state.corp.credits).toBe(cash - receiver!.afterCredits);
  replay(before, state);
});
it("keeps preparation and the actual subtype choice on unpaid receivers rather than already paid ICE", () => {
  const f = initial(672);
  RealEngineFixtureBuilder.forState(f.state)
    .withRezzedCorpIceOnServer("r1", 654)
    .withRezzedCorpIceOnServer("r1", 670);
  const before = structuredClone(f.state),
    head = choose(f.state);
  expect(head.action).toMatchObject({ type: "rez_card", source: f.source });
  let state = apply(f.state, head.action);
  const setting = choose(state);
  expect(setting.decision.selectedChoices?.selectedOptionIds).toEqual(["wall"]);
  state = apply(state, setting.action, setting.decision.selectedChoices);
  expect(state.cardInstances[f.source]!.selectedSubtype).toBe("wall");
  replay(before, state);
});
it("binds the currently approached ICE ahead of larger conditional savings on other subtypes", () => {
  const f = initial(672),
    server = f.state.corp.servers.find((s) => s.id === "r1")!;
  const wall = server.ice.find(
    (id) => f.state.cardInstances[id]!.definitionId === 622,
  )!;
  for (const id of server.ice)
    if (id !== wall)
      Object.assign(f.state.cardInstances[id]!, { rezzed: true, faceup: true });
  RealEngineFixtureBuilder.forState(f.state)
    .withCorpIceOnServer("r1", 636)
    .withCorpIceOnServer("r1", 642)
    .withCorpIceOnServer("r1", 659);
  server.ice = server.ice.filter((id) => id !== wall).concat(wall);
  let state = toRunnerTurnFromCorpMain(f.state);
  state = apply(
    state,
    getLegalActions(state, "runner").find(
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    )!,
  );
  const before = structuredClone(state);
  expect(state.run?.approachedIceId).toBe(wall);
  state = apply(
    state,
    getLegalActions(state, "corp").find(
      (a) => a.type === "rez_card" && a.source === f.source,
    )!,
  );
  const setting = choose(state);
  expect(setting.decision.selectedChoices?.selectedOptionIds).toEqual(["wall"]);
  state = apply(state, setting.action, setting.decision.selectedChoices);
  const head = choose(state);
  const cash = state.corp.credits;
  const inner = server.ice.find(
    (id) => state.cardInstances[id]!.definitionId === 636,
  )!;
  // The subtype applies to the approaching wall. The cheaper inner stop
  // is a separate choice made only after the actual prices are known.
  const offered = head.input.legalActions.find(
    (a) => a.type === "rez_ice" && a.source === wall,
  )!;
  expect(offered.costs).toEqual([{ credits: printedRez(622) - 2 }]);
  expect(printedRez(636)).toBeLessThan(printedRez(622) - 2);
  expect(head.action.type).toBe("decline_rez");
  expect(
    head.decision.decisionDebug?.planFirstDecision?.assessmentEvidenceCodes.flatMap(
      (code) => code.split(";"),
    ),
  ).toContain(`corp_ice_rez_cheaper_inner_stop:${inner}:${printedRez(636)}`);
  // Exercise the alternate legal payment independently of the AI choice.
  const paid = apply(state, offered);
  expect(paid.corp.credits).toBe(cash - (printedRez(622) - 2));
  replay(before, paid);
  state = apply(state, head.action, head.decision.selectedChoices);
  expect(state.corp.credits).toBe(cash);
  replay(before, state);
});
it("binds all actual subtype options privately and fails closed on a missing or incomplete choice quote", () => {
  const f = initial(672),
    head = choose(f.state),
    state = apply(f.state, head.action),
    setting = choose(state);
  const facts = currentRootRezPreparationFacts(setting.input, setting.action)!;
  expect(facts.quote).toMatchObject({
    stage: "select_rez_subtype",
    sourceRezCredits: 0,
    kind: "local_ice_rez_discount",
  });
  for (const side of ["corp", "runner"] as const)
    expect(
      JSON.stringify(buildMatchPlayerOffer(getPlayerView(state, side))),
    ).not.toContain("corpRootRezPreparationQuoteJson");
  const changed = structuredClone(setting.input),
    action = changed.legalActions.find(
      (a) => a.actionId === setting.action.actionId,
    )!;
  const quote = JSON.parse(
    String(action.payload!.corpRootRezPreparationQuoteJson),
  );
  quote.subtypeOptions.pop();
  action.payload!.corpRootRezPreparationQuoteJson = JSON.stringify(quote);
  expect(() => currentRootRezPreparationFacts(changed, action)).toThrow(
    expect.objectContaining({ code: "engine_quote_contract_failed" }),
  );
  delete action.payload!.corpRootRezPreparationQuoteJson;
  expect(() => currentRootRezPreparationFacts(changed, action)).toThrow(
    expect.objectContaining({ code: "engine_quote_contract_failed" }),
  );
});
it("keeps the automatic Region rez and lets the same Defense owner execute a real move", () => {
  const f = initial(652),
    before = structuredClone(f.state);
  expect(f.state.cardInstances[f.source]!.rezzed).toBe(true);
  expect(f.state.eventLog.at(-1)?.publicPayload.resolvedEffects).toContainEqual(
    expect.objectContaining({
      kind: "rez_card",
      reason: "region_install",
      cardDefinitionId: 652,
    }),
  );
  expect(
    getLegalActions(f.state, "corp").some(
      (a) => a.type === "rez_card" && a.source === f.source,
    ),
  ).toBe(false);
  let state = toRunnerTurnFromCorpMain(f.state);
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
it.each(["no_discount_receivers", "no_donors", "activation_unfunded"])(
  "holds preparation without its bounded consumer: %s",
  (mode) => {
    const f = initial(mode === "no_discount_receivers" ? 672 : 652);
    if (mode === "no_discount_receivers")
      for (const id of f.state.corp.servers.find((s) => s.id === "r1")!.ice)
        Object.assign(f.state.cardInstances[id]!, {
          rezzed: true,
          faceup: true,
        });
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
  q.subtypeOptions.find((o: { subtype: string }) => o.subtype === "wall")
    .receivers[0].beforeCredits++;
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
      expect(after.corp.credits).toBe(before.corp.credits - printedRez(626));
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
    expect(q.targetIceInstanceId).toBe(state.run?.approachedIceId);
    expect(q.iceOrder).toEqual(
      state.corp.servers.find((server) => server.id === "hq")!.ice,
    );
    expect(q.beforeExchange).toMatchObject({
      complete: true,
      runnerBreak: { canPayFromCurrentCredits: true },
    });
    expect(q.afterExchange).toMatchObject({ complete: true });
    const canStillBreak =
      !q.afterExchange.runnerBreakUnavailable &&
      q.afterExchange.runnerBreak?.canPayFromCurrentCredits === true;
    expect(canStillBreak).toBe(runnerCredits === 8);
    if (runnerCredits === 4) {
      expect(selected.action.actionId).toBe(rez.actionId);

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


// A fresh synthetic closing window: two unpaid sentries can receive a future
// discount, but the currently funded terminal HQ reserve is not pre-paid.
it.each([9, 11])("keeps the terminal HQ reserve at a conditional root rez with %i credits", (credits) => {
  const matchId = `conditional-hq-reserve-${credits}`;
  matches.add(matchId);
  const corpDeck: DeckDefinition = {
    id: "conditional-hq-reserve", name: "Conditional HQ reserve", side: "corp",
    identity: ORIGINALSET_DEFAULT_DECKS.corp.identity,
    cards: [
      ...[703, 654, 691, 672, 624, 709, 656, 638, 702, 699, 704, 405, 432, 695, 567].map((id) => ({ id, quantity: 1 })),
      { id: 493, quantity: 8 }, { id: 502, quantity: 8 },
    ],
  };
  const state = createGame({
    matchId, seed: `conditional-${credits}`, setupMode: "completed",
    rulesFormatId: "revised_constructed", traceRulesProfile: "modern_open", corpDeck,
    runnerDeck: {
      id: "conditional-hq-runner", name: "Conditional HQ runner", side: "runner",
      identity: ORIGINALSET_DEFAULT_DECKS.runner.identity,
      cards: [{ id: 148, quantity: 1 }, { id: 141, quantity: 1 }, { id: 226, quantity: 1 }, { id: 251, quantity: 12 }],
    },
  });
  const board = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withRezzedCorpIceOnServer("hq", 703)
    .withCorpIceOnServer("hq", 654)
    .withCorpIceOnServer("hq", 691)
    .withCorpRemoteRoot("hq", 672)
    .withCorpRemoteRoot("hq", 624)
    .withCorpRemoteRoot("hq", 709, 0, { rezzed: true, faceup: true })
    .withRezzedCorpIceOnServer("rd", 699)
    .withRezzedCorpIceOnServer("rd", 704)
    .withRunnerProgramInstalled(148)
    .withRunnerProgramInstalled(141)
    .withRunnerProgramInstalled(226)
    .withRunnerProgramInstalled(251)
    .withRunnerCredits(10)
    .withRunnerGripSize(5)
    .withCorpCredits(credits);
  scoreRunnerAgendaForTest(state, 656);
  scoreRunnerAgendaForTest(state, 638);
  for (const id of [702, 405, 432, 695, 567]) board.withCorpCardInHq(id);
  state.phase = "corp_action_phase";
  state.timingPoint = "corp_action.main";
  state.corp.clicks = 0;
  state.runner.memoryUsed = 4;
  state.turnSerial = 30;
  state.corpDevelopment.turnSerial = 30;
  expect(validateGameState(state).ok).toBe(true);
  const before = hashState(state);
  const makeInput = (s: GameState) => buildAiDecisionInput(s, "corp", {
    difficulty: "normal",
    ownDeckSnapshot: { side: "corp", deckSnapshotId: corpDeck.id,
      cards: corpDeck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })) },
  });
  const input = makeInput(state);
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions, observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(input.playerView),
    cardSemanticProfilesByDefinitionId: buildActionCardSemanticProfilesByDefinitionId(),
  });
  const domain = corpContext(input, candidates, undefined, undefined).domain as CorpPlanDomain;
  const rez = input.legalActions.find((a) => a.type === "rez_card" && state.cardInstances[a.source]?.definitionId === 672)!;
  const close = input.legalActions.find((a) => a.type === "end_turn")!;
  expect(rez.costs).toEqual([{ credits: 4 }]);
  const loss = corpCentralRezShortfall(input, domain.centralDefenseAllocation,
    { credits: credits - 4, clicks: 0, corpCreditGainDebt: 0 },
    { kind: "discretionary_head", protectTax: false, paidIceInstanceId: rez.source });
  const signals = domain.defenseNeeds.filter((x) => corpDefenseSignalOwnsAction(x, rez.actionId));
  if (credits === 9) expect(loss).toMatchObject({ server: "hq", claimCredits: 7, gap: 2 });
  else expect(loss).toBeUndefined();
  const decision = chooseAiAction(input, playerRuleQueries(state, "corp"));
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(hashState(state)).toBe(before);
  if (credits === 9) {
    expect(signals).toHaveLength(0);
    expect(decision.actionId).toBe(close.actionId);
    const after = apply(state, close);
    expect(after.corp.credits).toBe(9);
    expect(after.cardInstances[rez.source]!.rezzed).toBe(false);
    replay(state, after);
  } else {
    expect(signals.some((x) => x.evidenceCode.startsWith("corp_root_preparation:"))).toBe(true);
    expect(decision.actionId).toBe(rez.actionId);
    let after = apply(state, rez);
    expect(after.corp.credits).toBe(7);
    expect(after.pendingChoice?.source).toBe("corp.rez_ice_subtype");
    const settingInput = makeInput(after);
    const setting = chooseAiAction(settingInput, playerRuleQueries(after, "corp"));
    expect(setting.selectedChoices?.selectedOptionIds).toEqual(["sentry"]);
    const choice = settingInput.legalActions.find((a) => a.actionId === setting.actionId)!;
    after = apply(after, choice, setting.selectedChoices);
    expect(after.cardInstances[rez.source]!.selectedSubtype).toBe("sentry");
    expect(after.corp.credits).toBe(7);
    replay(state, after);
  }
});
