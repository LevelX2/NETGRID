import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { selectedCorpTraceHardwareTrashChoiceOptionIds } from "../../runtime/corp-trace-hardware-trash-choice";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);

function checkpoint(file = "cp-meta-474-r8-g4-d299.json") {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        `../../../../../data/scenarios/ai-decision-checkpoints/${file}`,
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
  };
  assertReplayFacts(cp.validation);
  // These two frozen decision fixtures predate traceHardware. Model today's
  // receipt using the original trace origin plus its exact current ICE quote;
  // no production compatibility reader and no modification of recorded facts.
  const event = cp.input.eventTail.at(-1)!;
  const p = event.publicPayload;
  const location = cp.input.playerView.servers.flatMap((server) =>
    server.ice
      .filter((ice) => ice.instanceId === p.traceSourceCardInstanceId)
      .map((ice) => ({ server, ice })),
  );
  expect(location).toHaveLength(1);
  const { server, ice } = location[0]!;
  const current = ice.rezzed
    ? ice.effectiveRunQuote
    : ice.effectivePostRezRunQuote?.complete
      ? ice.effectivePostRezRunQuote.effectiveRunQuote
      : undefined;
  const trace =
    current?.subroutines[p.traceSourceSubroutineIndex!]?.traceSuccessEffect;
  if (
    trace?.type !== "end_run_trash_hardware_and_unpreventable_meat_damage" ||
    typeof p.traceId !== "number" ||
    typeof p.traceSourceRunId !== "number" ||
    typeof p.traceSourceSubroutineIndex !== "number" ||
    !ice.definitionId ||
    p.sourceDefinitionId !== ice.definitionId ||
    event.stateVersionAfter !== cp.input.playerView.stateVersion ||
    p.traceSuccessful !== true
  )
    throw Error(
      "Recorded trace facts do not certify the fixture's current hardware origin",
    );
  p.traceHardware = {
    step: "choose",
    traceId: p.traceId,
    runId: p.traceSourceRunId,
    serverId: server.id,
    sourceDefinitionId: ice.definitionId,
    subroutineIndex: p.traceSourceSubroutineIndex,
    printedDamageAmount: trace.amount,
  };
  const input = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  return input;
}

type Position = ReturnType<typeof checkpoint>;
function traceSource(input: Position) {
  const event = input.eventTail.at(-1)!.publicPayload;
  expect(event).toMatchObject({
    sourceDefinitionId: 440,
    traceSuccessful: true,
    traceSourceCardInstanceId: expect.any(String),
  });
  const ice = input.playerView.servers
    .flatMap((s) => s.ice)
    .find((c) => c.instanceId === event.traceSourceCardInstanceId)!;
  expect(ice.definitionId).toBe(event.sourceDefinitionId);
  return ice;
}

function hardwareTarget(input: Position, definitionId: number) {
  const cards = input.playerView.opponent.rig!.filter(
    (c) => c.type === "hardware" && c.definitionId === definitionId,
  );
  expect(cards).toHaveLength(1);
  const card = cards[0]!;
  const options = input.playerView.pendingChoice!.options.filter(
    (o) => o.value === card.instanceId,
  );
  expect(options).toHaveLength(1);
  return { card, option: options[0]! };
}

function resolution(input: Position) {
  const choice = input.playerView.pendingChoice!;
  const actions = input.legalActions.filter(
    (a) =>
      a.type === "resolve_choice" &&
      a.choiceRequirements?.some((r) => r.choiceId === choice.choiceId),
  );
  expect(actions).toHaveLength(1);
  return actions[0]!;
}

function expectDefense(input: Position, optionId: string) {
  const choice = input.playerView.pendingChoice!;
  const offer = resolution(input);
  expect(offer).toMatchObject({
    source: "game_rule",
    costs: [],
    choiceRequirements: [
      {
        choiceId: choice.choiceId,
        minSelections: 1,
        maxSelections: 1,
        optionIds: choice.options.map((o) => o.id),
      },
    ],
  });
  const decision = chooseAiAction(input);
  const { plan, root, executor, action, portfolio } = expectCurrentPlanBinding(
    input,
    decision,
    {
      root: "corp.defend_servers",
      target: { kind: "capability", id: "allocate_server_defense" },
    },
  );
  expect(executor.instanceId).toBe(root.instanceId);
  expect(plan).toMatchObject({
    stateVersion: input.playerView.stateVersion,
    lane: "plan",
    route: { capabilityId: "allocate_server_defense" },
  });
  expect(action.actionId).toBe(offer.actionId);
  expect(decision.selectedChoices).toMatchObject({
    choiceId: choice.choiceId,
    selectedOptionIds: [optionId],
  });
  return { action, portfolio };
}

describe("pairing 474: mandatory Trace hardware target after run end", () => {
  it("binds the unchanged native action, choice, state and public target to Defense", () => {
    const input = checkpoint();
    expect(input.playerView.run).toBeUndefined();
    expect(traceSource(input).rezzed).toBe(false);
    expectDefense(input, hardwareTarget(input, 341).option.id);
  });

  it("retains Defense ownership when only one hardware target remains", () => {
    const input = checkpoint();
    const choice = input.playerView.pendingChoice!;
    const { card, option } = hardwareTarget(input, 351);
    const remainingId = card.instanceId;
    // Keep the original native R&D Interface, its option and LegalAction binding.
    input.playerView.opponent.rig = input.playerView.opponent.rig!.filter(
      (card) => card.type !== "hardware" || card.instanceId === remainingId,
    );
    choice.options = choice.options.filter(
      (option) => option.value === remainingId,
    );
    resolution(input).choiceRequirements![0]!.optionIds = choice.options.map(
      (option) => option.id,
    );
    expectDefense(input, option.id);
  });

  it("values public hardware in the owner and preserves the bound payload in the resolver", () => {
    const input = checkpoint();
    const hardware = input.playerView.opponent.rig!.filter(
      (card) => card.type === "hardware",
    );
    const { card: target, option } = hardwareTarget(input, 351);
    target.counters = { power: 2 };
    const choice = input.playerView.pendingChoice!;
    choice.options.reverse();
    resolution(input).choiceRequirements![0]!.optionIds.reverse();
    const { action, portfolio } = expectDefense(input, option.id);
    // Revaluation would now prefer the other card. Payload completion must keep
    // the owner-selected target rather than creating a second decision authority.
    hardware.find((card) => card !== target)!.counters = { power: 9 };
    expect(
      selectedCorpTraceHardwareTrashChoiceOptionIds(
        input,
        action,
        choice,
        choice.options,
        portfolio,
      ),
    ).toEqual([option.id]);
  });

  it.each(["executor", "module", "state", "target"])(
    "rejects a corrupted resident %s binding without selecting a replacement",
    (kind) => {
      const input = checkpoint();
      chooseAiAction(input);
      const portfolio = structuredClone(residentPlanPortfolioSnapshot(input)!);
      const executor = portfolio.instances.find(
        (instance) => instance.instanceId === portfolio.executorInstanceId,
      )!;
      if (kind === "executor") portfolio.executorInstanceId = "absent-executor";
      if (kind === "module") executor.moduleId = "corp.draw";
      if (kind === "state") portfolio.stateVersion--;
      if (kind === "target") {
        const state = executor.moduleState as {
          signals: { choiceResolution?: { selectedOptionId: string } }[];
        };
        state.signals.find(
          (signal) => signal.choiceResolution,
        )!.choiceResolution!.selectedOptionId = "hardware_absent";
      }
      const choice = input.playerView.pendingChoice!;
      expect(() =>
        selectedCorpTraceHardwareTrashChoiceOptionIds(
          input,
          resolution(input),
          choice,
          choice.options,
          portfolio,
        ),
      ).toThrow(PlanResolutionFailure);
    },
  );

  it.each([
    "quote_expiry",
    "quote_complete",
    "quote_server",
    "quote_source",
    "effect",
    "event",
    "trace_id",
    "trace_outcome",
    "cost",
    "duplicate",
    "option_binding",
    "cardinality",
    "choice_state",
    "action_state",
  ])("fails closed for invalid current Engine facts: %s", (kind) => {
    const input = checkpoint();
    const choice = input.playerView.pendingChoice!;
    const action = resolution(input);
    const source = traceSource(input);
    const quote = source.effectivePostRezRunQuote!;
    if (!quote.complete)
      throw new Error("Native checkpoint requires a complete quote");
    if (kind === "quote_expiry") quote.expiresAtStateVersion--;
    if (kind === "quote_complete") Object.assign(quote, { complete: false });
    if (kind === "quote_server") quote.targetServerId = "hq";
    if (kind === "quote_source") quote.cardId = "absent-source";
    if (kind === "effect")
      quote.effectiveRunQuote!.subroutines[0]!.traceSuccessEffect = {
        type: "none",
      };
    if (kind === "event")
      input.eventTail.at(-1)!.publicPayload.traceStep = "corp_bid";
    if (kind === "trace_id") input.eventTail.at(-1)!.publicPayload.traceId!++;
    if (kind === "trace_outcome")
      input.eventTail.at(-1)!.publicPayload.traceSuccessful = false;
    if (kind === "cost")
      delete input.playerView.opponent.rig!.find(
        (card) => card.type === "hardware",
      )!.installCost;
    if (kind === "duplicate")
      choice.options[1] = structuredClone(choice.options[0]!);
    if (kind === "option_binding")
      action.choiceRequirements![0]!.optionIds[0] = "absent-option";
    if (kind === "cardinality") choice.minSelections = choice.maxSelections = 2;
    if (kind === "choice_state") choice.stateVersion--;
    if (kind === "action_state") action.expiresAtStateVersion--;
    expect(() => chooseAiAction(input)).toThrow(PlanResolutionFailure);
  });
});

describe("SP-473: a Trace completed after the Runner's link window", () => {
  const nativeCheckpoint = "cp-meta-736-r3-g38-d397.json";

  it("keeps the hardware Choice under Defense after the successful link resolution", () => {
    const input = checkpoint(nativeCheckpoint);
    const choice = input.playerView.pendingChoice!;
    expect(input.eventTail.at(-1)?.publicPayload).toMatchObject({
      traceId: Number(
        choice.source.slice("trace_success.hardware_wrecker:".length),
      ),
      traceStep: "post_bid_link",
      traceSuccessful: true,
    });
    expectDefense(input, hardwareTarget(input, 341).option.id);
  });

  it.each(["trace", "source", "version", "outcome"] as const)(
    "rejects the post-bid link resolution with a mismatched %s",
    (kind) => {
      const input = checkpoint(nativeCheckpoint);
      const event = input.eventTail.at(-1)!;
      if (kind === "trace") event.publicPayload.traceId!++;
      if (kind === "source")
        event.publicPayload.traceHardware!.sourceDefinitionId = 441;
      if (kind === "version") event.stateVersionAfter--;
      if (kind === "outcome") event.publicPayload.traceSuccessful = false;
      expect(() => chooseAiAction(input)).toThrow(PlanResolutionFailure);
    },
  );
});
