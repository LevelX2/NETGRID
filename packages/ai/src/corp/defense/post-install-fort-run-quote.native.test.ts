import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
} from "@netgrid/engine";
import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import type {
  GameState,
  LegalAction,
  VisibleCorpIcePostInstallFortRunQuote,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import {
  readPostInstallFortRunQuote,
  readPostInstallFortForRezPlanning,
} from "./post-install-fort-run-quote";

function fixture(
  existingDefinitionId = 622,
  target = "hq",
  existingRezzed = true,
) {
  let state = createGameAfterSetup({
    seed: "post-install-fort-reader",
    corpDeck: {
      ...ONR_V1_1_2K_CORP_DECK,
      cards: [
        { id: 622, quantity: 1 },
        { id: 590, quantity: 1 },
        ...(existingDefinitionId === 622 || existingDefinitionId === 590
          ? []
          : [{ id: existingDefinitionId, quantity: 1 }]),
        ...ONR_V1_1_2K_CORP_DECK.cards.filter(
          (card) => ![622, 590, existingDefinitionId].includes(card.id),
        ),
      ],
    },
    runnerDeck: ONR_V1_1_2K_RUNNER_DECK,
  });
  const mandatory = getLegalActions(state, "corp").find(
    (action) => action.type === "mandatory_draw",
  )!;
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: mandatory.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  state = result.state;
  const builder = RealEngineFixtureBuilder.forState(state)
    .withCorpCredits(20)
    .withCorpCardInHq(491);
  if (existingRezzed)
    builder.withRezzedCorpIceOnServer("hq", existingDefinitionId);
  else builder.withCorpIceOnServer("hq", existingDefinitionId);
  const view = getPlayerView(state, "corp");
  const source = view.own.gripOrHq.find((card) => card.definitionId === 491)!;
  const action = getLegalActions(state, "corp").find(
    (action) =>
      action.type === "install_card" &&
      action.source === source.instanceId &&
      action.payload?.placement === "ice" &&
      action.payload.serverId === target,
  )!;
  if (!action) throw new Error("missing_fort_install_offer");
  const currentIce =
    target === "new_remote"
      ? []
      : view.servers.find((server) => server.id === target)!.ice;
  const params = {
    action,
    source,
    currentIce,
    targetServerId: target,
    stateVersion: state.stateVersion,
  };
  return { state, params };
}

function payloadQuote(
  action: LegalAction,
): VisibleCorpIcePostInstallFortRunQuote {
  return JSON.parse(action.payload!.postInstallFortRunQuoteJson as string);
}

function withQuote(action: LegalAction, quote: unknown): LegalAction {
  return {
    ...action,
    payload: {
      ...action.payload,
      postInstallFortRunQuoteJson: JSON.stringify(quote),
    },
  };
}

describe("bound native post-install fort facts", () => {
  it("preserves negative strength on the actual after-install board", () => {
    const { state, params } = fixture();
    state.cardInstances[params.currentIce[0]!.instanceId]!.strengthModifier =
      -5;
    const action = getLegalActions(state, "corp").find(
      (offer) => offer.actionId === params.action.actionId,
    )!;
    const view = getPlayerView(state, "corp");
    const read = readPostInstallFortRunQuote({
      ...params,
      action,
      currentIce: view.servers.find((server) => server.id === "hq")!.ice,
    });
    expect(read.status).toBe("known");
    if (read.status !== "known") throw new Error(JSON.stringify(read));
    expect(read.quote.ice[0]!.strength).toBe(-4);
    expect(read.quote.ice[0]!.effectiveRunQuote).toMatchObject({
      effectiveStrength: -4,
      encounterStrength: -4,
    });
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!applied.ok) throw new Error(JSON.stringify(applied.error));
    expect(
      getPlayerView(applied.state, "corp").servers.find(
        (server) => server.id === "hq",
      )!.ice[0]!.effectiveRunQuote,
    ).toEqual(read.quote.ice[0]!.effectiveRunQuote);
  });

  it("reads Boreas at strength one on the actual after-install board", () => {
    const { state, params } = fixture();
    expect(params.currentIce[0]!.effectiveRunQuote!.effectiveStrength).toBe(4);
    const read = readPostInstallFortRunQuote(params);
    expect(read.status).toBe("known");
    if (read.status !== "known") throw new Error(JSON.stringify(read));
    expect(read.quote.ice[0]!.effectiveRunQuote!.effectiveStrength).toBe(1);
    expect(read.quote.iceOrder).toEqual([
      ...params.currentIce.map((ice) => ice.instanceId),
      params.source.instanceId,
    ]);
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: params.action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!applied.ok) throw new Error(JSON.stringify(applied.error));
    const actual = getPlayerView(applied.state, "corp").servers.find(
      (server) => server.id === "hq",
    )!;
    expect(actual.ice[0]!.effectiveRunQuote).toEqual(
      read.quote.ice[0]!.effectiveRunQuote,
    );
  });

  it("preserves ordinary ICE and binds a newly created remote to its projected server", () => {
    const ordinary = fixture(590);
    const read = readPostInstallFortRunQuote(ordinary.params);
    expect(read.status).toBe("known");
    if (read.status !== "known") throw new Error(JSON.stringify(read));
    expect(read.quote.ice[0]!.effectiveRunQuote!.effectiveStrength).toBe(
      ordinary.params.currentIce[0]!.effectiveRunQuote!.effectiveStrength,
    );
    const remote = fixture(622, "new_remote");
    const newRemote = readPostInstallFortRunQuote(remote.params);
    expect(newRemote.status).toBe("known");
    if (newRemote.status !== "known")
      throw new Error(JSON.stringify(newRemote));
    const applied = applyAction(remote.state, {
      matchId: remote.state.matchId,
      side: "corp",
      actionId: remote.params.action.actionId,
      clientKnownStateVersion: remote.state.stateVersion,
    });
    if (!applied.ok) throw new Error(JSON.stringify(applied.error));
    const actual = getPlayerView(applied.state, "corp").servers.find(
      (server) =>
        server.ice.some((ice) => ice.instanceId === remote.params.source.instanceId),
    )!;
    expect(actual.id).toBe(newRemote.quote.projectedServerId);
    expect(actual.ice.map((ice) => ice.instanceId)).toEqual([
      remote.params.source.instanceId,
    ]);
    expect(newRemote.quote.ice.map((ice) => ice.instanceId)).toEqual([
      remote.params.source.instanceId,
    ]);
    expect(actual.ice[0]!.rezzed).toBe(false);
    expect(newRemote.quote.ice[0]!.rezzed).toBe(false);
  });

  it("fails closed without complete after-board facts, even with a source minimum quote", () => {
    const { params } = fixture();
    const action = { ...params.action, payload: { ...params.action.payload } };
    expect(action.payload.postInstallEffectiveRunQuoteJson).toBeDefined();
    delete action.payload.postInstallFortRunQuoteJson;
    expect(readPostInstallFortRunQuote({ ...params, action })).toEqual({
      status: "unknown",
      reason: "post_install_fort_quote_missing",
    });
    const complete = payloadQuote(params.action);
    const {
      ice: _ice,
      rezComposition: _composition,
      ...binding
    } = complete as Extract<typeof complete, { complete: true }>;
    const incomplete = {
      ...binding,
      complete: false,
      reason: "variable_rez_choice_required",
      unavailableIceId: params.source.instanceId,
    };
    expect(
      readPostInstallFortRunQuote({
        ...params,
        action: withQuote(action, incomplete),
      }),
    ).toEqual({
      status: "unknown",
      reason: "post_install_fort_quote_incomplete",
      engineReason: "variable_rez_choice_required",
    });
  });

  it("keeps an actual relative-ICE snapshot readable without certifying joint rez planning", () => {
    const relative = listPlanningCardsWithFacts().find(
      (entry) =>
        entry.facts.side === "corp" &&
        entry.facts.strengthModel.kind === "fixed" &&
        (entry.planning.engine.relativeIce?.strengthBonusPerCount ?? 0) > 0,
    );
    if (!relative) throw new Error("missing_relative_ice_control");
    const { params } = fixture(relative.facts.id, "hq", false);
    expect(readPostInstallFortRunQuote(params)).toMatchObject({
      status: "known",
    });
    expect(readPostInstallFortForRezPlanning(params)).toMatchObject({
      status: "unknown",
      reason: "post_install_rez_composition_not_certified",
      engineReason: "relative_ice_dependency",
    });
  });

  it.each([
    "action",
    "source",
    "definition",
    "target",
    "projected_server",
    "state",
    "order",
    "missing_layer",
    "duplicate_layer",
    "layer_definition",
    "layer_run_identity",
    "layer_cost_state",
  ])("rejects native quote %s drift", (field) => {
    const { params } = fixture();
    expect(readPostInstallFortRunQuote(params)).toMatchObject({ status: "known" });
    const quote = payloadQuote(params.action) as Extract<
      VisibleCorpIcePostInstallFortRunQuote,
      { complete: true }
    >;
    if (field === "action") quote.actionId = "foreign_action";
    if (field === "source") quote.cardId = "foreign_source";
    if (field === "definition") quote.iceDefinitionId = 100;
    if (field === "target") quote.targetServerId = "rd";
    if (field === "projected_server") quote.projectedServerId = "rd";
    if (field === "state") quote.expiresAtStateVersion++;
    if (field === "order") quote.iceOrder.reverse();
    if (field === "missing_layer") quote.ice.pop();
    if (field === "duplicate_layer") quote.ice[1] = quote.ice[0]!;
    if (field === "layer_definition") quote.ice[0]!.definitionId = 100;
    if (field === "layer_run_identity")
      quote.ice[0]!.effectiveRunQuote!.iceInstanceId = "foreign_ice";
    if (field === "layer_cost_state") {
      const source = quote.ice.at(-1)!;
      if (source.rezzed) throw new Error("unexpected_rezzed_source");
      source.effectiveRezCostQuote.expiresAtStateVersion++;
    }
    expect(
      readPostInstallFortRunQuote({
        ...params,
        action: withQuote(params.action, quote),
      }),
    ).toMatchObject({
      status: "unknown",
      reason: "post_install_fort_quote_drift",
    });
  });
});
