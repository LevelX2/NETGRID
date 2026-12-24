import { readFileSync } from "node:fs";
import { quoteTraceBaseLinkChoices } from "./base-link";
import { describe, expect, it } from "vitest";
import {
  resolveTraceChoice,
  startTraceFromOperation,
  type TraceOrchestrationHost,
} from "./trace-orchestration";
import type {
  CardDefinition,
  CardDefinitionId,
  CardInstance,
  CardInstanceId,
  GameState,
  LegalAction,
  ModifierKind,
  PlayerAction,
  Side,
  TraceId,
} from "@netgrid/shared";
import type { ActivatedCardAbilityImplementation } from "../../ability-engine/definition-types";
import type {
  CorpTracePaymentDependencies,
  CorpTraceSpecializedPaymentSource,
  RunnerTracePaymentDependencies,
} from "../payment";

describe("trace orchestration", () => {
  it.each([0, 2, 3])(
    "offers only the remaining run Link budget after %s spent",
    (spent) => {
      const sourceId = "source_1" as CardInstanceId;
      const sourceDefinition = definition(2680416230, "operation");
      const state = minimalState({
        cardInstances: {
          [sourceId]: instance(sourceId, sourceDefinition.id, "corp"),
        },
      });
      state.runner.credits = 22;
      state.run = {
        runActionSpendingCap: {
          sourceCardInstanceId: sourceId,
          limit: 3,
          spent,
        },
      } as NonNullable<GameState["run"]>;
      const host = testHost(state, { [sourceDefinition.id]: sourceDefinition });
      startTraceFromOperation(
        host,
        sourceDefinition.id,
        5,
        actionFor("corp", "trigger_ability", { cardId: sourceId }),
      );
      // A Runner restriction does not cap the Corp's payments.
      expect(state.pendingChoice?.options.at(-1)?.value).toBe(5);
      resolveTraceChoice(
        host,
        actionFor("corp", "resolve_choice"),
        playerChoice("bid_0"),
      );
      expect(state.pendingChoice?.options.map((option) => option.id)).toEqual(
        Array.from({ length: 4 - spent }, (_, bid) => `bid_${bid}`),
      );
      expect(state.runner.credits).toBe(22);
      expect(state.run?.runActionSpendingCap?.spent).toBe(spent);
      expect(state.corp.credits).toBe(5);
    },
  );

  it("excludes a paid base Link source when the run budget is exhausted", () => {
    const sourceId = "source_1" as CardInstanceId;
    const linkId = "access_1" as CardInstanceId;
    const linkDefinition = definition(362, "resource");
    const state = minimalState({
      cardInstances: {
        [linkId]: instance(linkId, linkDefinition.id, "runner"),
      },
      runnerResources: [linkId],
    });
    state.trace = activeTrace(
      sourceId,
      2680416230 as CardDefinitionId,
      "base_link",
    );
    state.run = {
      runActionSpendingCap: {
        sourceCardInstanceId: sourceId,
        limit: 3,
        spent: 2,
      },
    } as NonNullable<GameState["run"]>;
    expect(quoteTraceBaseLinkChoices(state)).toHaveLength(1);
    state.run.runActionSpendingCap!.spent = 3;
    expect(quoteTraceBaseLinkChoices(state)).toHaveLength(0);
  });

  it("starts an operation trace with stable trace choice metadata", () => {
    const sourceId = "source_1" as CardInstanceId;
    const sourceDefinition = definition(2680416230, "operation");
    const state = minimalState({
      cardInstances: {
        [sourceId]: instance(sourceId, sourceDefinition.id, "corp"),
      },
    });
    const action = actionFor("corp", "trigger_ability", {
      cardId: sourceId,
    });

    startTraceFromOperation(
      testHost(state, { [sourceDefinition.id]: sourceDefinition }),
      sourceDefinition.id,
      2,
      action,
    );

    expect(state.trace).toMatchObject({
      traceId: 2,
      sourceCardInstanceId: sourceId,
      sourceDefinitionId: sourceDefinition.id,
      traceLimit: 2,
      effectiveTraceLimit: 2,
      corpBidMax: 5,
      traceRulesProfile: "modern_open",
      status: "corp_bid",
    });
    expect(state.pendingChoice).toMatchObject({
      choiceId: "2.corp.bid.2",
      side: "corp",
      source: "trace:2",
      kind: "bid_amount",
      stateVersion: 2,
      visibility: "public",
    });
    expect(state.pendingChoice?.options.map((option) => option.id)).toEqual([
      "bid_0",
      "bid_1",
      "bid_2",
      "bid_3",
      "bid_4",
      "bid_5",
    ]);
    expect(action.payload).toMatchObject({
      traceStarted: true,
      traceId: 2,
      sourceCardId: sourceId,
      sourceDefinitionId: sourceDefinition.id,
      traceLimit: 2,
    });
  });

  it("resolves the Corp bid through existing trace payment primitives", () => {
    const sourceId = "source_1" as CardInstanceId;
    const sourceDefinition = definition(2680416230, "operation");
    const state = minimalState({
      cardInstances: {
        [sourceId]: instance(sourceId, sourceDefinition.id, "corp"),
      },
    });
    state.trace = activeTrace(sourceId, sourceDefinition.id, "corp_bid", {
      corpBidMax: 5,
    });
    state.pendingChoice = bidChoice(state, "corp", state.trace.traceId, 5);
    const action = actionFor("corp", "resolve_choice");

    resolveTraceChoice(
      testHost(state, { [sourceDefinition.id]: sourceDefinition }),
      action,
      playerChoice("bid_2"),
    );

    expect(state.corp.credits).toBe(3);
    expect(state.trace).toMatchObject({
      status: "runner_bid",
      corpBid: 2,
      traceValue: 4,
      runnerLink: 1,
    });
    expect(state.pendingChoice).toMatchObject({
      side: "runner",
      source: "trace:1",
      kind: "bid_amount",
    });
    expect(action.payload).toMatchObject({
      traceId: 1,
      traceStep: "corp_bid",
      traceLimit: 2,
      corpBid: 2,
      corpCreditBid: 2,
      traceValue: 4,
      runnerLink: 1,
      traceBaseLinkChoiceOpened: false,
    });
    expect(state.runner.credits).toBe(5);
    expect(state.runner.tags).toBe(0);
  });

  it("keeps Classic bids hidden until the Runner commits", () => {
    const sourceId = "source_1" as CardInstanceId;
    const baedekerId = "baedeker_1" as CardInstanceId;
    const sourceDefinition = definition(2680416230, "operation");
    const baedekerDefinition = definition(215, "resource");
    const state = minimalState({
      cardInstances: {
        [sourceId]: instance(sourceId, sourceDefinition.id, "corp"),
        [baedekerId]: instance(baedekerId, baedekerDefinition.id, "runner"),
      },
      traceRulesProfile: "classic_blind",
      runnerResources: [baedekerId],
    });
    const host = testHost(
      state,
      {
        [sourceDefinition.id]: sourceDefinition,
        [baedekerDefinition.id]: baedekerDefinition,
      },
      testCalls(),
      {
        postBidLinkSourceId: baedekerId,
        postBidLinkAmount: 1,
        postBidLinkRepeatable: true,
      },
    );
    const startAction = actionFor("corp", "trigger_ability", {
      cardId: sourceId,
    });

    startTraceFromOperation(host, sourceDefinition.id, 3, startAction);
    const traceId = state.trace!.traceId;

    expect(state.trace).toMatchObject({
      traceRulesProfile: "classic_blind",
      traceLimit: 3,
      corpBidMax: 3,
      status: "corp_bid",
    });
    expect(state.pendingChoice).toMatchObject({
      side: "corp",
      visibility: "hidden_info_barrier",
    });

    const corpAction = actionFor("corp", "resolve_choice");
    resolveTraceChoice(host, corpAction, playerChoice("bid_3"));

    expect(state.corp.credits).toBe(5);
    expect(state.trace).toMatchObject({
      status: "base_link",
      corpBid: 3,
      traceValue: 3,
      bidsRevealed: false,
      corpBidPaymentCommitment: {
        side: "corp",
        bid: 3,
        normalCreditsToPay: 3,
      },
    });
    expect(state.pendingChoice).toMatchObject({
      side: "runner",
      source: `trace_base_link:${traceId}`,
      visibility: "public",
    });
    expect(corpAction.payload).not.toHaveProperty("corpCreditBid");

    resolveTraceChoice(
      host,
      actionFor("runner", "resolve_choice"),
      playerChoice(`trace_base_link_${baedekerId}`),
    );

    expect(state.trace).toMatchObject({
      status: "runner_bid",
      runnerLink: 2,
      bidsRevealed: false,
    });
    expect(state.pendingChoice).toMatchObject({
      side: "runner",
      source: `trace:${traceId}`,
      visibility: "hidden_info_barrier",
    });
    expect(
      state.pendingChoice?.options.find((option) => option.id === "bid_1"),
    ).toMatchObject({
      value: 1,
      metadata: { amount: 1 },
    });
    expect(state.pendingChoice?.prompt).not.toContain("Trace-Stärke 3");

    const runnerAction = actionFor("runner", "resolve_choice");
    resolveTraceChoice(host, runnerAction, playerChoice("bid_1"));

    expect(state.corp.credits).toBe(2);
    expect(state.runner.credits).toBe(4);
    expect(runnerAction.payload).toMatchObject({
      corpBid: 3,
      corpCreditBid: 3,
      runnerBid: 1,
      runnerStrength: 3,
      traceSuccessful: false,
    });
    expect(state.trace).toBeUndefined();
    expect(state.runner.tags).toBe(0);
    expect(state.pendingChoice).toBeUndefined();
  });

  it("keeps a specialized Blind Corp payment pool unchanged until reveal", () => {
    const sourceId = "source_1" as CardInstanceId;
    const poolId = "krumz_pool" as CardInstanceId;
    const sourceDefinition = definition(2680416230, "operation");
    const poolDefinition = definition(542, "asset");
    const state = minimalState({
      cardInstances: {
        [sourceId]: instance(sourceId, sourceDefinition.id, "corp"),
        [poolId]: instance(poolId, poolDefinition.id, "corp"),
      },
      traceRulesProfile: "classic_blind",
    });
    state.corp.credits = 3;
    state.trace = activeTrace(sourceId, sourceDefinition.id, "corp_bid", {
      traceRulesProfile: "classic_blind",
      traceLimit: 3,
      effectiveTraceLimit: 3,
      corpBidMax: 3,
    });
    state.pendingChoice = bidChoice(state, "corp", state.trace.traceId, 3);
    const pools = new Map<CardInstanceId, number>([[poolId, 1]]);
    const host = testHost(
      state,
      {
        [sourceDefinition.id]: sourceDefinition,
        [poolDefinition.id]: poolDefinition,
      },
      testCalls(),
      {
        corpSpecializedSources: [
          {
            kind: "corp_trace_bit_pool",
            sourceCardInstanceId: poolId,
            sourceDefinitionId: poolDefinition.id,
            available: 1,
          },
        ],
        corpHostedCredits: pools,
      },
    );

    resolveTraceChoice(
      host,
      actionFor("corp", "resolve_choice"),
      playerChoice("bid_3"),
    );
    const allocationOption = state.pendingChoice?.options.find(
      (option) => option.value === poolId,
    );
    if (!allocationOption) throw new Error("Krumz allocation option missing.");
    resolveTraceChoice(host, actionFor("corp", "resolve_choice"), {
      ...playerChoice(allocationOption.id),
      selectedChoices: {
        selectedOptionIds: [allocationOption.id],
        selectedOptionAmounts: [1],
      },
    });

    expect(state.corp.credits).toBe(3);
    expect(pools.get(poolId)).toBe(1);
    expect(state.trace?.corpBidPaymentCommitment?.breakdown).toContainEqual(
      expect.objectContaining({ sourceCardInstanceId: poolId, amount: 1 }),
    );

    resolveTraceChoice(
      host,
      actionFor("runner", "resolve_choice"),
      playerChoice("bid_0"),
    );

    expect(state.corp.credits).toBe(1);
    expect(pools.get(poolId)).toBe(0);
    expect(state.runner.credits).toBe(5);
    expect(state.trace).toBeUndefined();
    expect(state.pendingChoice).toBeUndefined();
  });

  it("resolves the Runner bid and completes operation trace success without a run", () => {
    const sourceId = "source_1" as CardInstanceId;
    const sourceDefinition = definition(2680416230, "operation");
    const state = minimalState({
      cardInstances: {
        [sourceId]: instance(sourceId, sourceDefinition.id, "corp"),
      },
    });
    state.trace = activeTrace(sourceId, sourceDefinition.id, "runner_bid", {
      corpBid: 2,
      traceValue: 4,
      runnerLink: 1,
    });
    state.pendingChoice = bidChoice(state, "runner", state.trace.traceId, 5);
    const calls = testCalls();
    const action = actionFor("runner", "resolve_choice");

    resolveTraceChoice(
      testHost(state, { [sourceDefinition.id]: sourceDefinition }, calls),
      action,
      playerChoice("bid_2"),
    );

    expect(state.runner.credits).toBe(3);
    expect(calls.followups).toEqual([]);
    expect(calls.tagRequests).toEqual([
      { amount: 1, source: "trace:2680416230:1" },
    ]);
    expect(state.runner.tags).toBe(1);
    expect(action.payload).toMatchObject({
      traceId: 1,
      traceStep: "runner_bid",
      traceSuccessful: true,
      tagsAdded: 1,
    });
    expect(state.trace).toBeUndefined();
    expect(state.pendingChoice).toBeUndefined();
    expect(state.corp.credits).toBe(5);
    const settled = structuredClone(state);
    expect(() => resolveTraceChoice(
      testHost(state, { [sourceDefinition.id]: sourceDefinition }, calls),
      actionFor("runner", "resolve_choice"),
      playerChoice("bid_2"),
    )).toThrow();
    expect(state).toEqual(settled);
    expect(calls.tagRequests).toEqual([{ amount: 1, source: "trace:2680416230:1" }]);
  });

  it("routes Crash Space's forced-success extra tag through the shared tag request", () => {
    const sourceId = "source_1" as CardInstanceId;
    const crashSpaceId = "crash_space_1" as CardInstanceId;
    const sourceDefinition = definition(2680416230, "operation");
    const crashSpaceDefinition = definition(48, "resource");
    const state = minimalState({
      cardInstances: {
        [sourceId]: instance(sourceId, sourceDefinition.id, "corp"),
        [crashSpaceId]: instance(
          crashSpaceId,
          crashSpaceDefinition.id,
          "runner",
        ),
      },
      runnerResources: [crashSpaceId],
    });
    state.trace = activeTrace(sourceId, sourceDefinition.id, "runner_bid", {
      corpBid: 0,
      traceValue: 2,
      runnerLink: 1,
    });
    state.pendingChoice = bidChoice(state, "runner", state.trace.traceId, 5);
    const calls = testCalls();
    const action = actionFor("runner", "resolve_choice");

    resolveTraceChoice(
      testHost(
        state,
        {
          [sourceDefinition.id]: sourceDefinition,
          [crashSpaceDefinition.id]: crashSpaceDefinition,
        },
        calls,
      ),
      action,
      playerChoice("bid_5"),
    );

    expect(calls.tagRequests).toEqual([
      { amount: 2, source: "trace:2680416230:1" },
    ]);
    expect(state.runner.tags).toBe(2);
    expect(action.payload).toMatchObject({
      traceSuccessful: true,
      traceAutoSuccessSourceDefinitionId: 48,
      traceAutoSuccessAdditionalTagAmount: 1,
      tagsAdded: 2,
    });
    expect(state.runner.credits).toBe(0);
    expect(state.corp.credits).toBe(5);
    expect(state.trace).toBeUndefined();
    expect(state.pendingChoice).toBeUndefined();
  });

  it("opens runner cost support when a trace bid exceeds normal credits", () => {
    const sourceId = "source_1" as CardInstanceId;
    const sourceDefinition = definition(2680416230, "operation");
    const chibaId = "trace_chiba" as CardInstanceId;
    const state = minimalState({
      cardInstances: {
        [sourceId]: instance(sourceId, sourceDefinition.id, "corp"),
        [chibaId]: {
          ...instance(chibaId, 191 as CardDefinitionId, "runner"),
          faceup: false,
          rezzed: false,
        },
      },
      runnerResources: [chibaId],
    });
    state.runner.credits = 2;
    state.trace = activeTrace(sourceId, sourceDefinition.id, "runner_bid", {
      corpBid: 2,
      traceValue: 4,
      runnerLink: 1,
    });
    state.pendingChoice = bidChoice(state, "runner", state.trace.traceId, 5);
    const action = actionFor("runner", "resolve_choice");

    resolveTraceChoice(
      testHost(state, { [sourceDefinition.id]: sourceDefinition }),
      action,
      playerChoice("bid_5"),
    );

    expect(state.runnerCostPenaltySupportWindow).toMatchObject({
      originalActionId: action.actionId,
      amountDue: 5,
      runnerCreditTarget: 5,
      paymentContext: "runner_trace_bid",
    });
    expect(state.trace).toMatchObject({ status: "runner_bid" });
    expect(state.trace?.runnerBid).toBeUndefined();
    expect(state.pendingChoice).toMatchObject({
      side: "runner",
      source: "trace:1",
    });
    expect(state.pendingChoice?.options.map((option) => option.id)).toEqual([
      "bid_5",
    ]);
    expect(action.payload).toMatchObject({
      runnerCostPenaltySupportWindowOpened: true,
    });
    expect(state.runner.credits).toBe(2);
    expect(state.corp.credits).toBe(5);
    expect(state.runner.tags).toBe(0);
  });

  it("opens post-bid link choices with structured link metadata", () => {
    const sourceId = "source_1" as CardInstanceId;
    const sourceDefinition = definition(2680416230, "operation");
    const programId = "program_1" as CardInstanceId;
    const programDefinition = definition(1701870619, "program", {
      title: "pvr",
    });
    const state = minimalState({
      cardInstances: {
        [sourceId]: instance(sourceId, sourceDefinition.id, "corp"),
        [programId]: instance(programId, programDefinition.id, "runner"),
      },
      runnerPrograms: [programId],
    });
    state.run = { runId: 1, attackedServerId: "rd" } as any;
    state.trace = activeTrace(sourceId, sourceDefinition.id, "runner_bid", {
      corpBid: 0,
      traceValue: 3,
      runnerLink: 0,
    });
    state.pendingChoice = bidChoice(state, "runner", state.trace.traceId, 5);
    const action = actionFor("runner", "resolve_choice");

    resolveTraceChoice(
      testHost(
        state,
        {
          [sourceDefinition.id]: sourceDefinition,
          [programDefinition.id]: programDefinition,
        },
        testCalls(),
        { postBidLinkSourceId: programId, postBidLinkAmount: 2 },
      ),
      action,
      playerChoice("bid_0"),
    );

    expect(state.pendingChoice).toMatchObject({
      source: "trace_post_bid_link:1",
      side: "runner",
      visibility: "hidden_info_barrier",
    });
    expect(
      state.pendingChoice?.options.find(
        (option) => option.id === `trace_link_${programId}`,
      )?.metadata,
    ).toEqual({ cardTitle: "pvr", postBidTraceLinkDelta: 2 });
    expect(action.payload).toMatchObject({
      traceStep: "runner_bid",
      postBidTraceLinkChoiceOpened: true,
    });
    expect(state.runner.credits).toBe(5);
    expect(state.corp.credits).toBe(5);
    expect(state.runner.tags).toBe(0);
  });

  it("lets the Runner choose trace-link credit allocation before paying a trace bid", () => {
    const sourceId = "source_1" as CardInstanceId;
    const sourceDefinition = definition(2680416230, "operation");
    const linkAId = "link_a" as CardInstanceId;
    const linkBId = "link_b" as CardInstanceId;
    const linkADefinition = definition(3762792499, "hardware", {
      title: "link_a_definition",
    });
    const linkBDefinition = definition(3596556728, "resource", {
      title: "link_b_definition",
    });
    const state = minimalState({
      cardInstances: {
        [sourceId]: instance(sourceId, sourceDefinition.id, "corp"),
        [linkAId]: instance(linkAId, linkADefinition.id, "runner"),
        [linkBId]: instance(linkBId, linkBDefinition.id, "runner"),
      },
      runnerHardware: [linkAId],
      runnerResources: [linkBId],
    });
    state.runner.credits = 5;
    state.trace = activeTrace(sourceId, sourceDefinition.id, "runner_bid", {
      corpBid: 0,
      traceValue: 8,
      runnerLink: 0,
    });
    state.pendingChoice = bidChoice(state, "runner", state.trace.traceId, 12);
    const hostedCredits = new Map<CardInstanceId, number>([
      [linkAId, 5],
      [linkBId, 2],
    ]);
    const action = actionFor("runner", "resolve_choice");
    const host = testHost(
      state,
      {
        [sourceDefinition.id]: sourceDefinition,
        [linkADefinition.id]: linkADefinition,
        [linkBDefinition.id]: linkBDefinition,
      },
      testCalls(),
      {
        runnerTraceLinkCreditSourceIds: [linkAId, linkBId],
        hostedCredits,
      },
    );

    resolveTraceChoice(host, action, playerChoice("bid_8"));

    expect(state.trace?.runnerBidPaymentSelection).toMatchObject({
      bid: 8,
      sourceIndex: 0,
      allocations: [],
    });
    expect(state.pendingChoice).toMatchObject({
      source: `trace_runner_bid_payment:1:${linkAId}`,
      prompt: "link_a_definition für Linkzahlung nutzen (bisher 0/8 Credits)",
    });
    expect(state.pendingChoice?.options.map((option) => option.label)).toEqual([
      "1 Link-Bit (1/8 Gesamtbid)",
      "2 Link-Bits (2/8 Gesamtbid)",
      "3 Link-Bits (3/8 Gesamtbid)",
      "4 Link-Bits (4/8 Gesamtbid)",
      "5 Link-Bits (5/8 Gesamtbid)",
    ]);

    resolveTraceChoice(
      host,
      actionFor("runner", "resolve_choice"),
      playerChoice("bid_3"),
    );

    expect(state.trace?.runnerBidPaymentSelection).toMatchObject({
      bid: 8,
      sourceIndex: 1,
      allocations: [{ sourceCardInstanceId: linkAId, amount: 3 }],
    });
    expect(state.runner.credits).toBe(5);
    expect(hostedCredits.get(linkAId)).toBe(5);
    expect(hostedCredits.get(linkBId)).toBe(2);
    expect(state.pendingChoice).toMatchObject({
      source: `trace_runner_bid_payment:1:${linkBId}`,
      prompt: "link_b_definition für Linkzahlung nutzen (bisher 3/8 Credits)",
    });
    expect(state.pendingChoice?.options.map((option) => option.label)).toEqual([
      "0 Link-Bits (3/8 Gesamtbid)",
      "1 Link-Bit (4/8 Gesamtbid)",
      "2 Link-Bits (5/8 Gesamtbid)",
    ]);

    resolveTraceChoice(
      host,
      actionFor("runner", "resolve_choice"),
      playerChoice("bid_1"),
    );

    expect(hostedCredits.get(linkAId)).toBe(2);
    expect(hostedCredits.get(linkBId)).toBe(1);
    expect(state.runner.credits).toBe(1);
    expect(state.trace).toBeUndefined();
    expect(state.pendingChoice).toBeUndefined();
    expect(state.corp.credits).toBe(5);
    expect(state.runner.tags).toBe(0);
  });

  it("keeps multi-source trace-link allocation reachable with cost support", () => {
    const sourceId = "source_support" as CardInstanceId;
    const sourceDefinition = definition(2680416230, "operation");
    const linkAId = "link_support_a" as CardInstanceId;
    const linkBId = "link_support_b" as CardInstanceId;
    const swissId = "trace_support_swiss" as CardInstanceId;
    const linkADefinition = definition(3614149531, "hardware");
    const linkBDefinition = definition(3776927360, "resource");
    const swissDefinition = definition(210, "resource");
    const state = minimalState({
      cardInstances: {
        [sourceId]: instance(sourceId, sourceDefinition.id, "corp"),
        [linkAId]: instance(linkAId, linkADefinition.id, "runner"),
        [linkBId]: instance(linkBId, linkBDefinition.id, "runner"),
        [swissId]: instance(swissId, swissDefinition.id, "runner"),
      },
      runnerHardware: [linkAId],
      runnerResources: [linkBId, swissId],
    });
    state.runner.credits = 0;
    state.trace = activeTrace(sourceId, sourceDefinition.id, "runner_bid", {
      corpBid: 0,
      traceValue: 4,
      runnerLink: 0,
    });
    state.pendingChoice = bidChoice(state, "runner", state.trace.traceId, 4);
    const hostedCredits = new Map<CardInstanceId, number>([
      [linkAId, 1],
      [linkBId, 1],
    ]);
    const host = testHost(
      state,
      {
        [sourceDefinition.id]: sourceDefinition,
        [linkADefinition.id]: linkADefinition,
        [linkBDefinition.id]: linkBDefinition,
        [swissDefinition.id]: swissDefinition,
      },
      testCalls(),
      {
        runnerTraceLinkCreditSourceIds: [linkAId, linkBId],
        hostedCredits,
      },
    );

    resolveTraceChoice(
      host,
      actionFor("runner", "resolve_choice"),
      playerChoice("bid_4"),
    );
    expect(state.pendingChoice?.options.map((option) => option.id)).toEqual([
      "bid_1",
    ]);
    resolveTraceChoice(
      host,
      actionFor("runner", "resolve_choice"),
      playerChoice("bid_1"),
    );
    expect(state.pendingChoice?.options.map((option) => option.id)).toEqual([
      "bid_1",
    ]);
    resolveTraceChoice(
      host,
      actionFor("runner", "resolve_choice"),
      playerChoice("bid_1"),
    );

    expect(state.runnerCostPenaltySupportWindow).toMatchObject({
      amountDue: 2,
      runnerCreditTarget: 2,
      paymentContext: "runner_trace_bid",
    });
    expect(state.runner.credits).toBe(0);
    expect(hostedCredits.get(linkAId)).toBe(1);
    expect(hostedCredits.get(linkBId)).toBe(1);
    expect(state.runner.tags).toBe(0);
  });

  it("keeps only the selected link allocation while cost support is open", () => {
    const sourceId = "source_support" as CardInstanceId;
    const sourceDefinition = definition(2680416230, "operation");
    const linkAId = "link_support_a" as CardInstanceId;
    const linkBId = "link_support_b" as CardInstanceId;
    const swissId = "trace_support_swiss" as CardInstanceId;
    const linkADefinition = definition(3614149531, "hardware");
    const linkBDefinition = definition(3776927360, "resource");
    const swissDefinition = definition(210, "resource");
    const state = minimalState({
      cardInstances: {
        [sourceId]: instance(sourceId, sourceDefinition.id, "corp"),
        [linkAId]: instance(linkAId, linkADefinition.id, "runner"),
        [linkBId]: instance(linkBId, linkBDefinition.id, "runner"),
        [swissId]: instance(swissId, swissDefinition.id, "runner"),
      },
      runnerHardware: [linkAId],
      runnerResources: [linkBId, swissId],
    });
    state.runner.credits = 0;
    state.trace = activeTrace(sourceId, sourceDefinition.id, "runner_bid", {
      corpBid: 0,
      traceValue: 4,
      runnerLink: 0,
    });
    state.pendingChoice = bidChoice(state, "runner", state.trace.traceId, 4);
    const hostedCredits = new Map<CardInstanceId, number>([
      [linkAId, 1],
      [linkBId, 2],
    ]);
    const host = testHost(
      state,
      {
        [sourceDefinition.id]: sourceDefinition,
        [linkADefinition.id]: linkADefinition,
        [linkBDefinition.id]: linkBDefinition,
        [swissDefinition.id]: swissDefinition,
      },
      testCalls(),
      {
        runnerTraceLinkCreditSourceIds: [linkAId, linkBId],
        hostedCredits,
      },
    );

    resolveTraceChoice(
      host,
      actionFor("runner", "resolve_choice"),
      playerChoice("bid_4"),
    );
    resolveTraceChoice(
      host,
      actionFor("runner", "resolve_choice"),
      playerChoice("bid_1"),
    );
    expect(state.pendingChoice?.options.map((option) => option.id)).toEqual([
      "bid_1",
      "bid_2",
    ]);
    resolveTraceChoice(
      host,
      actionFor("runner", "resolve_choice"),
      playerChoice("bid_2"),
    );

    expect(state.runnerCostPenaltySupportWindow).toMatchObject({
      amountDue: 1,
      paymentContext: "runner_trace_bid",
    });
    expect(state.pendingChoice?.options.map((option) => option.id)).toEqual([
      "bid_2",
    ]);
  });

  it("opens a trace success cancel window from a real successful trace result", () => {
    const sourceId = "source_1" as CardInstanceId;
    const sourceDefinition = definition(2680416230, "operation");
    const backDoorId = "back_door" as CardInstanceId;
    const backDoorDefinition = definition(187, "resource");
    const state = minimalState({
      cardInstances: {
        [sourceId]: instance(sourceId, sourceDefinition.id, "corp"),
        [backDoorId]: instance(backDoorId, backDoorDefinition.id, "runner"),
      },
      runnerResources: [backDoorId],
    });
    state.trace = activeTrace(sourceId, sourceDefinition.id, "runner_bid", {
      corpBid: 0,
      traceValue: 5,
      runnerLink: 1,
      traceLimit: 5,
      successEffect: { type: "net_damage", amount: 1 },
    });
    state.pendingChoice = bidChoice(state, "runner", state.trace.traceId, 5);
    const calls = testCalls();
    const action = actionFor("runner", "resolve_choice");

    resolveTraceChoice(
      testHost(
        state,
        {
          [sourceDefinition.id]: sourceDefinition,
          [backDoorDefinition.id]: backDoorDefinition,
        },
        calls,
        { successCancelSourceId: backDoorId },
      ),
      action,
      playerChoice("bid_0"),
    );

    expect(calls.followups).toEqual([]);
    expect(state.trace).toMatchObject({ status: "trace_success_cancel" });
    expect(state.pendingChoice).toMatchObject({
      source: "trace_success_cancel:1",
      side: "runner",
      visibility: "hidden_info_barrier",
    });
    expect(state.pendingChoice?.options.map((option) => option.id)).toContain(
      `trace_success_cancel_${backDoorId}`,
    );
    expect(action.payload).toMatchObject({
      traceStep: "runner_bid",
      traceSuccessCancelChoiceOpened: true,
    });
    expect(state.runner.credits).toBe(5);
    expect(state.runner.tags).toBe(0);
    expect(calls.tagRequests).toEqual([]);
    expect(state.runner.rig.resources).toContain(backDoorId);
  });

  it("resolves post-bid link choices through existing runner trace payment", () => {
    const sourceId = "source_1" as CardInstanceId;
    const sourceDefinition = definition(2680416230, "operation");
    const programId = "program_1" as CardInstanceId;
    const programDefinition = definition(1701870619, "program", {
      title: "pvr",
    });
    const state = minimalState({
      cardInstances: {
        [sourceId]: instance(sourceId, sourceDefinition.id, "corp"),
        [programId]: instance(programId, programDefinition.id, "runner"),
      },
      runnerPrograms: [programId],
    });
    state.trace = activeTrace(sourceId, sourceDefinition.id, "post_bid_link", {
      corpBid: 2,
      traceValue: 4,
      runnerLink: 1,
      runnerBid: 2,
      runnerStrength: 3,
      postBidLinkBonus: 0,
      postBidLinkSourceIds: [],
    });
    state.run = { runId: 1, attackedServerId: "rd" } as any;
    state.pendingChoice = {
      choiceId: "1.post_bid_link.2",
      side: "runner",
      source: "trace_post_bid_link:1",
      prompt: "Post-bid Link-Faehigkeit nutzen",
      kind: "select_option",
      options: [
        { id: "pass", label: "Keine Link-Faehigkeit nutzen" },
        {
          id: `trace_link_${programId}`,
          label: "PVR: +1 Link",
          value: programId,
        },
      ],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: 2,
      visibility: "hidden_info_barrier",
    };
    const calls = testCalls();
    const action = actionFor("runner", "resolve_choice");

    resolveTraceChoice(
      testHost(
        state,
        {
          [sourceDefinition.id]: sourceDefinition,
          [programDefinition.id]: programDefinition,
        },
        calls,
        { postBidLinkSourceId: programId },
      ),
      action,
      playerChoice(`trace_link_${programId}`),
    );

    expect(state.runner.credits).toBe(4);
    expect(calls.runActionCapSpends).toEqual([1]);
    expect(calls.submarineMarkers).toEqual([programId]);
    expect(calls.followups).toEqual(["post_bid_link:1"]);
    expect(action.payload).toMatchObject({
      traceId: 1,
      traceStep: "post_bid_link",
      eventModificationDecision: "apply",
      sourceDefinitionId: programDefinition.id,
      postBidTraceLinkSourceDefinitionId: programDefinition.id,
      postBidTraceLinkCostPaid: 1,
      postBidTraceLinkDelta: 1,
      postBidTraceLinkBonus: 1,
      runnerLink: 2,
      runnerStrength: 4,
      postBidTraceLinkChoiceOpened: false,
    });
    expect(state.corp.credits).toBe(5);
    expect(state.runner.tags).toBe(0);
    expect(calls.tagRequests).toEqual([]);
  });

  it("records base-link payments against run-action spending cap", () => {
    const sourceId = "source_1" as CardInstanceId;
    const sourceDefinition = definition(2680416230, "operation");
    const accessId = "access_kiribati_1" as CardInstanceId;
    const accessDefinition = definition(362, "resource");
    const state = minimalState({
      cardInstances: {
        [sourceId]: instance(sourceId, sourceDefinition.id, "corp"),
        [accessId]: instance(accessId, accessDefinition.id, "runner"),
      },
      runnerResources: [accessId],
    });
    state.trace = activeTrace(sourceId, sourceDefinition.id, "base_link", {
      traceValue: 4,
    });
    state.run = { runId: 1, attackedServerId: "rd" } as any;
    state.pendingChoice = {
      choiceId: "1.base_link.2",
      side: "runner",
      source: "trace_base_link:1",
      prompt: "Base-Link-Karte fuer Trace nutzen",
      kind: "select_option",
      options: [
        { id: "pass", label: "Keine Base-Link-Karte nutzen" },
        {
          id: `trace_base_link_${accessId}`,
          label: "Access to Kiribati: Base Link 1",
          value: accessId,
        },
      ],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: 2,
      visibility: "hidden_info_barrier",
    };
    const calls = testCalls();
    const action = actionFor("runner", "resolve_choice");

    resolveTraceChoice(
      testHost(
        state,
        {
          [sourceDefinition.id]: sourceDefinition,
          [accessDefinition.id]: accessDefinition,
        },
        calls,
      ),
      action,
      playerChoice(`trace_base_link_${accessId}`),
    );

    expect(state.runner.credits).toBe(4);
    expect(calls.runActionCapSpends).toEqual([1]);
    expect(state.trace).toMatchObject({
      status: "runner_bid",
      runnerLink: 2,
    });
    expect(action.payload).toMatchObject({
      traceStep: "base_link",
      baseLinkUsed: true,
      traceBaseLinkCostPaid: 1,
      baseLinkValue: 1,
    });
    expect(state.corp.credits).toBe(5);
    expect(state.runner.tags).toBe(0);
    expect(calls.tagRequests).toEqual([]);
  });

  it("does not import from index.ts", () => {
    const source = readFileSync(
      new URL("./trace-orchestration.ts", import.meta.url),
      "utf8",
    );

    expect(source).not.toContain("../index");
    expect(source).not.toContain("../../index");
  });
});

function definition(
  id: number,
  type: CardDefinition["type"],
  extras: Partial<CardDefinition> = {},
): CardDefinition {
  return {
    id: id as CardDefinitionId,
    title: String(id),
    type,
    installCost: 0,
    rezCost: 0,
    agendaPoints: 0,
    advancementRequirement: 0,
    mechanics: [],
    subtypes: [],
    ...extras,
  } as CardDefinition;
}

function instance(
  id: CardInstanceId,
  definitionId: CardDefinitionId,
  owner: "corp" | "runner",
): CardInstance {
  return {
    id,
    definitionId,
    owner,
    controller: owner,
    faceup: true,
    rezzed: true,
    zone:
      owner === "runner"
        ? { side: "runner", zone: "rig" }
        : { side: "corp", zone: "hq" },
  } as unknown as CardInstance;
}

function minimalState(input: {
  cardInstances: Record<CardInstanceId, CardInstance>;
  traceRulesProfile?: GameState["traceRulesProfile"];
  runnerHardware?: CardInstanceId[];
  runnerPrograms?: CardInstanceId[];
  runnerResources?: CardInstanceId[];
}): GameState {
  return {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    traceRulesProfile: input.traceRulesProfile ?? "modern_open",
    stateVersion: 1,
    randomCounter: 0,
    activeSide: "corp",
    phase: "corp_action_phase",
    timingPoint: "corp_action.main",
    runner: {
      identity: "runner_identity" as CardInstanceId,
      clicks: 4,
      credits: 5,
      stack: [],
      grip: [],
      heap: [],
      scoreArea: [],
      tags: 0,
      memoryUsed: 0,
      memoryLimit: 4,
      rig: {
        hardware: [...(input.runnerHardware ?? [])],
        programs: [...(input.runnerPrograms ?? [])],
        resources: [...(input.runnerResources ?? [])],
      },
    },
    corp: {
      clicks: 3,
      credits: 5,
      rd: [],
      hq: [],
      archives: [],
      scoreArea: [],
      badPublicity: 0,
      servers: [],
    },
    cardInstances: {
      runner_identity: instance(
        "runner_identity" as CardInstanceId,
        198573098 as CardDefinitionId,
        "runner",
      ),
      ...input.cardInstances,
    },
    eventLog: [],
  } as unknown as GameState;
}

function activeTrace(
  sourceCardInstanceId: CardInstanceId,
  sourceDefinitionId: CardDefinitionId,
  status: NonNullable<GameState["trace"]>["status"],
  extras: Partial<NonNullable<GameState["trace"]>> = {},
): NonNullable<GameState["trace"]> {
  return {
    traceId: 1,
    sourceCardInstanceId,
    sourceDefinitionId,
    traceLimit: 2,
    status,
    successEffect: { type: "add_tag", amount: 1 },
    ...extras,
  } as NonNullable<GameState["trace"]>;
}

function bidChoice(
  state: GameState,
  side: Side,
  traceId: TraceId,
  maxBid: number,
) {
  return {
    choiceId: `${traceId}.${side}.bid.${state.stateVersion + 1}`,
    side,
    source: `trace:${traceId}`,
    prompt: "Bid",
    kind: "bid_amount",
    options: Array.from({ length: maxBid + 1 }, (_, amount) => ({
      id: `bid_${amount}`,
      label: `${amount} Credits`,
      publicLabel: `${amount} Credits`,
      value: amount,
    })),
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "public",
  } as NonNullable<GameState["pendingChoice"]>;
}

function actionFor(
  side: Side,
  type: LegalAction["type"],
  payload: NonNullable<LegalAction["payload"]> = {},
): LegalAction {
  return {
    actionId: `${side}.${type}`,
    type,
    side,
    label: type,
    source: "test",
    timing: "main",
    costs: [],
    payload,
  } as unknown as LegalAction;
}

function playerChoice(optionId: string): PlayerAction {
  return {
    actionId: "choice",
    side: "runner",
    type: "resolve_choice",
    stateVersion: 1,
    selectedChoices: { selectedOptionIds: [optionId] },
  } as unknown as PlayerAction;
}

type TestCalls = {
  submarineMarkers: CardInstanceId[];
  followups: string[];
  runActionCapSpends: number[];
  tagRequests: Array<{ amount: number; source: string }>;
};

function testCalls(): TestCalls {
  return {
    submarineMarkers: [],
    followups: [],
    runActionCapSpends: [],
    tagRequests: [],
  };
}

function testHost(
  state: GameState,
  definitions: Record<CardDefinitionId, CardDefinition>,
  calls = testCalls(),
  options: {
    postBidLinkSourceId?: CardInstanceId;
    postBidLinkAmount?: number;
    postBidLinkTap?: boolean;
    postBidLinkRepeatable?: boolean;
    successCancelSourceId?: CardInstanceId;
    runnerTraceLinkCreditSourceIds?: CardInstanceId[];
    hostedCredits?: Map<CardInstanceId, number>;
    corpSpecializedSources?: CorpTraceSpecializedPaymentSource[];
    corpHostedCredits?: Map<CardInstanceId, number>;
  } = {},
): TraceOrchestrationHost {
  const definitionFor = (cardId: CardInstanceId) => {
    const foundDefinition =
      definitions[state.cardInstances[cardId]!.definitionId];
    if (!foundDefinition) {
      if (cardId === state.runner.identity)
        return definition(198573098, "identity", { baseLink: 1 });
      throw new Error(`Definition fehlt: ${cardId}`);
    }
    return foundDefinition;
  };
  const corpTracePaymentDeps: CorpTracePaymentDependencies = {
    encounterTemporaryTraceCreditsAvailable: () => 0,
    spendEncounterTemporaryTraceCredits: () => 0,
    fortTraceBitPoolTotal: () => 0,
    spendFortTraceBitPool: () => 0,
    corpCreditsAvailable: (targetState) => targetState.corp.credits,
    spendCorpCredits: (targetState, amount) => {
      targetState.corp.credits -= amount;
    },
    corpTraceBitPoolTotal: () =>
      (options.corpSpecializedSources ?? [])
        .filter((source) => source.kind === "corp_trace_bit_pool")
        .reduce(
          (sum, source) =>
            sum +
            (options.corpHostedCredits?.get(source.sourceCardInstanceId) ?? 0),
          0,
        ),
    spendCorpTraceBitPool: () => 0,
    corpTraceCounterPoolTotal: () =>
      (options.corpSpecializedSources ?? [])
        .filter((source) => source.kind === "corp_trace_counter_pool")
        .reduce(
          (sum, source) =>
            sum +
            (options.corpHostedCredits?.get(source.sourceCardInstanceId) ?? 0),
          0,
        ),
    spendCorpTraceCounterPool: () => 0,
    corpTraceBitPoolSources: () =>
      (options.corpSpecializedSources ?? []).filter(
        (source) => source.kind === "corp_trace_bit_pool",
      ),
    corpTraceCounterPoolSources: () =>
      (options.corpSpecializedSources ?? []).filter(
        (source) => source.kind === "corp_trace_counter_pool",
      ),
    spendCorpTraceBitPoolSource: (_targetState, cardId, amount) => {
      const available = options.corpHostedCredits?.get(cardId) ?? 0;
      const spent = Math.min(available, amount);
      options.corpHostedCredits?.set(cardId, available - spent);
      return spent;
    },
    spendCorpTraceCounterPoolSource: (_targetState, cardId, amount) => {
      const available = options.corpHostedCredits?.get(cardId) ?? 0;
      const spent = Math.min(available, amount);
      options.corpHostedCredits?.set(cardId, available - spent);
      return spent;
    },
    cardCounter: (_targetState, cardId) =>
      options.corpHostedCredits?.get(cardId) ?? 0,
  };
  const runnerTracePaymentDeps: RunnerTracePaymentDependencies = {
    runnerTraceLinkCreditSources: () =>
      (options.runnerTraceLinkCreditSourceIds ?? []).map((cardId) => ({
        sourceCardInstanceId: cardId,
        sourceDefinitionId: state.cardInstances[cardId]!.definitionId,
      })),
    hostedPaymentCredits: (_targetState, cardId) =>
      options.hostedCredits?.get(cardId) ?? 0,
    spendHostedPaymentCredits: (_targetState, cardId, amount) => {
      options.hostedCredits?.set(
        cardId,
        (options.hostedCredits.get(cardId) ?? 0) - amount,
      );
    },
    runnerCreditsAvailable: (targetState) => targetState.runner.credits,
    spendRunnerCredits: (targetState, amount) => {
      targetState.runner.credits -= amount;
    },
    recordRunnerRunCreditSpend: () => undefined,
    recordRunActionSpendingCapSpend: (_targetState, amount) => {
      calls.runActionCapSpends.push(amount);
    },
    definitionIdForCard: (targetState, cardId) =>
      targetState.cardInstances[cardId]!.definitionId,
  };
  return {
    state,
    cards: {
      definitionFor,
      runnerInstalledCardIds: () => [
        ...state.runner.rig.programs,
        ...state.runner.rig.hardware,
        ...state.runner.rig.resources,
      ],
      activatedTraceAbilities: (definition, timing) => {
        if (
          timing === "trace_success_cancel_window" &&
          options.successCancelSourceId
        ) {
          return [
            {
              index: 0,
              ability: {
                kind: "activated",
                timing: "trace_success_cancel_window",
                costs: [
                  { kind: "credit", amount: 3 },
                  { kind: "tap_source", amount: 1 },
                ],
                effects: [
                  {
                    kind: "cancel_successful_trace_effect",
                    visibility: "hidden_info_barrier",
                  },
                ],
              } as ActivatedCardAbilityImplementation,
            },
          ];
        }
        if (timing !== "trace_post_bid_link_window") return [];
        const sourceDefinitionId = options.postBidLinkSourceId
          ? state.cardInstances[options.postBidLinkSourceId]?.definitionId
          : undefined;
        if (
          !options.postBidLinkSourceId ||
          definition.id !== sourceDefinitionId
        )
          return [];
        return [
          {
            index: 0,
            ability: {
              kind: "activated",
              timing: "trace_post_bid_link_window",
              costs: options.postBidLinkTap
                ? [{ kind: "tap_source", amount: 1 }]
                : [{ kind: "credit", amount: 1 }],
              effects: [
                {
                  kind: "increase_trace_link",
                  amount: options.postBidLinkAmount ?? 1,
                  visibility: "public",
                },
              ],
              ...(options.postBidLinkRepeatable
                ? {}
                : {
                    limit: {
                      kind: "once_per_trace_per_source" as const,
                      scope: "source" as const,
                    },
                  }),
            } as ActivatedCardAbilityImplementation,
          },
        ];
      },
      hasCardImplementationForDefinition: () => false,
      isTraceLinkForceJackOutSource: (cardId) =>
        cardId === options.postBidLinkSourceId,
    },
    payment: {
      corpTracePaymentDeps,
      runnerTracePaymentDeps,
      runnerTraceLinkCreditSourceIds: () =>
        options.runnerTraceLinkCreditSourceIds ?? [],
      hostedPaymentCredits: (cardId) => options.hostedCredits?.get(cardId) ?? 0,
      spendRunnerCredits: (amount) => {
        state.runner.credits -= amount;
      },
      recordRunActionSpendingCapSpend: (amount) => {
        calls.runActionCapSpends.push(amount);
      },
    },
    runner: {
      identityModifierAmount: (
        _side: Side,
        _kind: ModifierKind,
        _duration: "setup" | "static",
      ) => 0,
    },
    corp: {
      rezzedCorpRootCardIds: () => [],
    },
    counters: {
      cardCounter: () => 0,
      corpTraceCounterPoolTotal: () => 0,
      recurringTraceCreditPoolTotal: () => 0,
    },
    fort: {
      fortTraceBitPoolSource: () => undefined,
    },
    run: {
      markTraceLinkForceJackOutAfterEncounter: (cardId) => {
        calls.submarineMarkers.push(cardId);
      },
      applyPrintedTraceSuccessFollowups: (input) => {
        calls.followups.push(`${input.traceStep}:${input.trace.traceId}`);
        delete state.pendingChoice;
        delete state.trace;
        return { handled: true, stateChanged: true } as any;
      },
    },
    trace: {
      supportsTraceSuccessEffect: () => true,
    },
    zones: {
      trashRunnerInstalledCardToHeap: (cardId) => {
        const card = state.cardInstances[cardId];
        if (!card) return;
        state.runner.rig.programs = state.runner.rig.programs.filter(
          (candidate) => candidate !== cardId,
        );
        state.runner.rig.hardware = state.runner.rig.hardware.filter(
          (candidate) => candidate !== cardId,
        );
        state.runner.rig.resources = state.runner.rig.resources.filter(
          (candidate) => candidate !== cardId,
        );
        state.runner.heap.push(cardId);
        state.cardInstances[cardId] = {
          ...card,
          faceup: true,
          rezzed: true,
          zone: { side: "runner", zone: "heap" },
        };
      },
    },
    callbacks: {
      sanitizeId: (value) => value.replace(/[^a-z0-9_]+/gi, "_"),
      addCorpTraceCounterPoolCounters: () => 0,
      addRunnerTagsWithPrevention: (legalAction, amount, source) => {
        calls.tagRequests.push({ amount, source });
        state.runner.tags += amount;
        legalAction.payload = {
          ...(legalAction.payload ?? {}),
          tagsAdded: amount,
          runnerTagsAfter: state.runner.tags,
        };
        return false;
      },
      resolveTraceTrashRunnerResourceSuccess: () => ({}),
    },
  };
}
