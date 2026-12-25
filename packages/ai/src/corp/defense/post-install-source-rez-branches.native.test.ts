import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
} from "@netgrid/engine";
import type { VisibleCorpIcePostInstallSourceRezBranchesQuote } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  ONR_V1_1_2K_CORP_DECK,
  apply,
  moveCorpCardToHq,
  putCorpIceOnServer,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { readPostInstallSourceRezBranches } from "./post-install-source-rez-branches";

function fixture(
  sourceDefinitionId = 94,
  credits = 6,
  inner = true,
  innerRezzed = true,
  innerDefinitionId = 456,
) {
  const required = [94, 75, 83, 456, 491, 79];
  let state = createGameAfterSetup({
    seed: "source-branch-reader",
    corpDeck: {
      ...ONR_V1_1_2K_CORP_DECK,
      cards: [
        ...required.map((id) => ({ id, quantity: 1 })),
        ...ONR_V1_1_2K_CORP_DECK.cards.filter(
          (card) => !required.includes(card.id),
        ),
      ],
    },
  });
  state = apply(state, "corp", (action) => action.type === "mandatory_draw");
  state.corp.credits = credits;
  const sourceId = moveCorpCardToHq(state, sourceDefinitionId);
  if (inner) {
    state.corp.servers.push({
      id: "r1",
      kind: "remote",
      label: "Reader control",
      ice: [],
      root: [],
    });
    const iceId = putCorpIceOnServer(state, "r1", innerDefinitionId);
    state.cardInstances[iceId]!.rezzed = innerRezzed;
    state.cardInstances[iceId]!.faceup = innerRezzed;
  }
  const target = inner ? "r1" : "new_remote";
  const action = getLegalActions(state, "corp").find(
    (action) =>
      action.type === "install_card" &&
      action.source === sourceId &&
      action.payload?.placement === "ice" &&
      action.payload.serverId === target,
  )!;
  if (!action) throw new Error("missing_source_branch_install");
  const view = getPlayerView(state, "corp");
  const source = view.own.gripOrHq.find(
    (card) => card.instanceId === sourceId,
  )!;
  return {
    state,
    params: {
      action,
      source,
      currentIce: inner
        ? view.servers.find((server) => server.id === "r1")!.ice
        : [],
      targetServerId: target,
      stateVersion: state.stateVersion,
      availableCreditsAfterInstall:
        credits -
        action.costs.reduce((total, cost) => total + (cost.credits ?? 0), 0),
    },
  };
}

describe("exact native source-rez branch receipts", () => {
  it("preserves signed installed and source strengths from the actual Engine branches", () => {
    const { state, params } = fixture(491);
    for (const card of [params.currentIce[0]!, params.source]) {
      if (typeof card.strength !== "number")
        throw new Error("Missing native fixed ICE strength");
      state.cardInstances[card.instanceId]!.strengthModifier -=
        card.strength + 1;
    }
    const action = getLegalActions(state, "corp").find(
      (offer) => offer.actionId === params.action.actionId,
    )!;
    const view = getPlayerView(state, "corp");
    const current = {
      ...params,
      action,
      source: view.own.gripOrHq.find(
        (card) => card.instanceId === params.source.instanceId,
      )!,
      currentIce: view.servers.find((server) => server.id === "r1")!.ice,
    };
    const before = hashState(state);
    const read = readPostInstallSourceRezBranches(current);
    expect(read.status).toBe("known");
    if (read.status !== "known") throw new Error(JSON.stringify(read));
    const expectedLayers = [current.currentIce[0]!.instanceId, current.source.instanceId]
      .map((instanceId) => ({ instanceId, strength: -1 }));
    expect(read.quote.installedIce.map((ice) => ({
      instanceId: ice.instanceId, strength: ice.strength,
    }))).toEqual(expectedLayers);
    expect(
      read.quote.branches[0]!.ice.map((ice) => ({
        instanceId: ice.instanceId,
        strength: ice.effectiveRunQuote?.effectiveStrength,
      })),
    ).toEqual(expectedLayers);
    expect(hashState(state)).toBe(before);
  });

  it.each([-1.5, null])(
    "rejects a noninteger encounter strength %s in an otherwise current branch",
    (strength) => {
      const { params } = fixture(491);
      const quote = JSON.parse(
        String(params.action.payload!.postInstallSourceRezBranchesQuoteJson),
      );
      quote.branches[0].ice[0].effectiveRunQuote.encounterStrength = strength;
      const action = {
        ...params.action,
        payload: {
          ...params.action.payload,
          postInstallSourceRezBranchesQuoteJson: JSON.stringify(quote),
        },
      };
      expect(
        readPostInstallSourceRezBranches({ ...params, action }),
      ).toMatchObject({
        status: "unknown",
        reason: "post_install_source_rez_branches_drift",
      });
    },
  );

  it.each([
    {
      source: 491,
      credits: 6,
      inner: true,
      branches: 1,
      prices: [3],
      additional: 0,
    },
    {
      source: 94,
      credits: 6,
      inner: true,
      branches: 1,
      prices: [6],
      additional: 1,
    },
    {
      source: 75,
      credits: 7,
      inner: false,
      branches: 2,
      prices: [6, 7],
      additional: 0,
    },
    {
      source: 83,
      credits: 12,
      inner: false,
      branches: 1,
      prices: [4],
      additional: 0,
    },
  ])("reads real minimum choices and funding for $source", (scenario) => {
    const { state, params } = fixture(
      scenario.source,
      scenario.credits,
      scenario.inner,
    );
    const before = hashState(state);
    const result = readPostInstallSourceRezBranches(params);
    expect(result.status).toBe("known");
    if (result.status !== "known") throw new Error(JSON.stringify(result));
    expect(result.quote.branches).toHaveLength(scenario.branches);
    expect(
      result.quote.branches.map((branch) => ({
        price: branch.sourceRez.credits,
        additional: branch.funding.requiredAdditionalCredits,
      })).sort((a, b) => a.price - b.price),
    ).toEqual(scenario.prices.map((price) => ({
      price, additional: scenario.additional,
    })));
    expect(result.quote.installedIce.at(-1)!.rezzed).toBe(false);
    expect(state.cardInstances[params.source.instanceId]!.rezzed).toBe(false);
    expect(hashState(state)).toBe(before);
  });

  it("does not substitute the old source minimum for missing branches", () => {
    const { params } = fixture();
    const action = { ...params.action, payload: { ...params.action.payload } };
    expect(action.payload.postInstallEffectiveRunQuoteJson).toBeTypeOf(
      "string",
    );
    delete action.payload.postInstallSourceRezBranchesQuoteJson;
    expect(readPostInstallSourceRezBranches({ ...params, action })).toEqual({
      status: "unknown",
      reason: "post_install_source_rez_branches_missing",
    });
  });

  it("keeps another unrezzed layer in the joint proof domain", () => {
    const { params } = fixture(94, 6, true, false);
    expect(readPostInstallSourceRezBranches(params)).toMatchObject({
      status: "unknown",
      reason: "post_install_rez_quote_domain_mismatch",
    });
  });

  it("reads fixed null-choice branches with freshly changed receivers", () => {
    const { params } = fixture(491, 6, true, true, 79);
    expect(params.action.payload!.postInstallRezQuoteDomain).toBe(
      "single_source_rez",
    );
    const fort = JSON.parse(
      params.action.payload!.postInstallFortRunQuoteJson as string,
    );
    expect(fort.rezComposition).toMatchObject({
      status: "not_certified",
      reason: "relative_ice_dependency",
    });
    const result = readPostInstallSourceRezBranches(params);
    if (result.status !== "known") throw new Error(JSON.stringify(result));
    const installed = result.quote.installedIce[0]!;
    if (!installed.rezzed) throw new Error("receiver_not_rezzed");
    expect(installed.effectiveRunQuote.effectiveStrength).toBe(0);
    expect(result.quote.branches[0]!.sourceRez.variableRezChoice).toBeNull();
    const receiver = result.quote.branches[0]!.ice[0]!;
    if (!receiver.rezzed)
      throw new Error("receiver_not_rezzed_after_source_rez");
    expect(receiver.effectiveRunQuote.effectiveStrength).toBe(1);
  });

  it.each(["missing", "wrong", "invalid"])(
    "rejects %s domain without choosing another proof",
    (fault) => {
      const { params } = fixture(491);
      const action = {
        ...params.action,
        payload: { ...params.action.payload },
      };
      if (fault === "missing") delete action.payload.postInstallRezQuoteDomain;
      if (fault === "wrong")
        action.payload.postInstallRezQuoteDomain = "joint_rez_composition";
      if (fault === "invalid")
        Object.assign(action.payload, {
          postInstallRezQuoteDomain: "scalar_minimum",
        });
      expect(
        readPostInstallSourceRezBranches({ ...params, action }),
      ).toMatchObject({
        status: "unknown",
        reason:
          fault === "missing"
            ? "post_install_rez_quote_domain_missing"
            : "post_install_rez_quote_domain_drift",
      });
    },
  );

  it.each([
    "fixed_choice",
    "fixed_price",
    "cost_source",
    "cost_state",
    "cost_incomplete",
  ])("rejects fixed %s receipt binding drift", (fault) => {
    const { params } = fixture(491);
    const action = { ...params.action, payload: { ...params.action.payload } };
    const quote = JSON.parse(
      action.payload.postInstallSourceRezBranchesQuoteJson as string,
    );
    if (fault === "fixed_choice")
      quote.branches[0].sourceRez.variableRezChoice = {
        kind: "x_strength",
        value: 0,
      };
    if (fault === "fixed_price") {
      quote.branches[0].sourceRez.credits++;
      quote.branches[0].funding.creditsAfterSourceRez--;
    }
    if (fault === "cost_source")
      action.payload.postInstallRezQuoteCardId = "foreign_source";
    if (fault === "cost_state")
      action.payload.postInstallRezQuoteExpiresAtStateVersion =
        params.stateVersion + 1;
    if (fault === "cost_incomplete")
      action.payload.postInstallRezQuoteComplete = false;
    action.payload.postInstallSourceRezBranchesQuoteJson =
      JSON.stringify(quote);
    expect(readPostInstallSourceRezBranches({ ...params, action })).toEqual({
      status: "unknown",
      reason: "post_install_source_rez_branches_drift",
    });
  });

  it.each([
    "price_and_matching_frame",
    "agenda_points",
    "gain",
    "after_credits",
    "choice",
    "receipt_action",
    "state",
    "installed_layer",
    "branch_layer",
  ])("rejects %s drift", (fault) => {
    const { params } = fixture();
    const quote = JSON.parse(
      params.action.payload!.postInstallSourceRezBranchesQuoteJson as string,
    ) as Extract<
      VisibleCorpIcePostInstallSourceRezBranchesQuote,
      { complete: true }
    >;
    const branch = quote.branches[0]!;
    if (fault === "price_and_matching_frame") {
      branch.sourceRez.credits++;
      branch.funding.requiredAdditionalCredits = Math.max(
        0,
        branch.sourceRez.credits - branch.funding.availableCreditsAfterInstall,
      );
      branch.funding.creditsBeforeSourceRez =
        branch.funding.availableCreditsAfterInstall +
        branch.funding.requiredAdditionalCredits;
      branch.funding.creditsAfterSourceRez =
        branch.funding.creditsBeforeSourceRez -
        branch.sourceRez.credits +
        branch.funding.creditGainOnSourceRez;
    }
    if (fault === "agenda_points")
      branch.sourceRez.mandatoryAdditionalCosts.agendaPoints++;
    if (fault === "gain") branch.funding.creditGainOnSourceRez++;
    if (fault === "after_credits") branch.funding.creditsAfterSourceRez++;
    if (fault === "choice")
      branch.sourceRez.variableRezChoice = {
        kind: "paid_end_the_run_subroutines",
        subroutineCount: 2,
      };
    if (fault === "receipt_action")
      branch.sourceRez.actionId = "foreign_action";
    if (fault === "state") quote.expiresAtStateVersion++;
    if (fault === "installed_layer")
      quote.installedIce[0]!.effectiveRunQuote!.iceInstanceId = "foreign_layer";
    if (fault === "branch_layer") branch.ice[0]!.definitionId = 491;
    const action = {
      ...params.action,
      payload: {
        ...params.action.payload,
        postInstallSourceRezBranchesQuoteJson: JSON.stringify(quote),
      },
    };
    expect(readPostInstallSourceRezBranches({ ...params, action })).toEqual({
      status: "unknown",
      reason: "post_install_source_rez_branches_drift",
    });
  });
});
