import { currentOffer } from "../test-fixtures/current-offer.test-support";
import { readFileSync } from "node:fs";
import { applyAction, hashGameState, validateGameState } from "@netgrid/engine";
import type { GameState, PlayerAction } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { expectCurrentPlanBinding } from "../test-fixtures/current-plan-binding.test-support";
import { buildAiDecisionInputDto } from "../input-dto";
import { deckSnapshotCardCountsForTest } from "../deck-snapshot.test-support";
import { buildAiDecisionInput, chooseAiAction } from "../index";
import { simulationEngineRuntimeOptions } from "../simulation/engine-selection";

afterEach(resetResidentPlanPortfolioMemory);

function position(withRegion: boolean) {
  const fixture = JSON.parse(
    readFileSync(
      new URL(
        "../../../engine/src/game/run/test-fixtures/meta592-r2-g39-trace-run-end.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as { state: GameState; action: PlayerAction; stateHash: string };
  expect(hashGameState(fixture.state)).toBe(fixture.stateHash);

  if (withRegion) {
    // Add a rezzed Tokyo-Chiba Infighting to the attacked fort. Keep Olivia
    // and the trace ICE in place so the same post-rez quote is required.
    const { corp, cardInstances } = fixture.state;
    const fort = corp.servers.find((server) => server.id === "rd")!;
    const region = corp.rd.pop()!;
    const card = cardInstances[region]!;
    card.definitionId = 583;
    card.zone = { side: "corp", zone: "serverRoot", serverId: fort.id };
    card.faceup = true;
    card.rezzed = true;
    fort.root.push(region);
    expect(validateGameState(fixture.state).ok).toBe(true);
  }
  const bid = applyAction(fixture.state, fixture.action);
  if (!bid.ok) throw new Error(bid.error.message);
  const { state } = bid;
  const choice = state.pendingChoice;
  if (!choice?.source.startsWith("trace_success.hardware_wrecker:")) {
    throw new Error("Native Corp hardware choice missing");
  }
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "native-cinderella-hardware-test",
      side: "corp",
      cards: deckSnapshotCardCountsForTest(state, "corp"),
    },
  });

  return { input, state, choice, before: fixture.state };
}

it.each([false, true])("binds Cinderella's hardware choice with concurrent region reward = %s", (withRegion) => {
  const { input, state, choice, before } = position(withRegion);
  const payload = input.eventTail.at(-1)!.publicPayload;
  expect(payload.traceHardware).toEqual({
    step: "choose",
    traceId: before.trace!.traceId,
    runId: before.run!.runId,
    serverId: "rd",
    subroutineIndex: 0,
    sourceDefinitionId: 440,
    printedDamageAmount: 2,
  });
  if (withRegion) {
    expect(payload.sourceDefinitionId).toBe(583);
    expect(state.corp.credits).toBe(before.corp.credits + 2);
  }
  const decision = chooseAiAction(input, simulationEngineRuntimeOptions(state, "corp"));
  expectCurrentPlanBinding(input, decision, {
    root: "corp.defend_servers",
    executor: "corp.defend_servers",
  });
  const selected = decision.selectedChoices;
  if (
    decision.actionId !== currentOffer(input, "resolve_choice").actionId ||
    selected?.choiceId !== choice.choiceId ||
    !Array.isArray(selected.selectedOptionIds) ||
    selected.selectedOptionIds.length !== 1
  ) {
    throw new Error("Defense must resolve the active hardware choice");
  }
  const [selectedOptionId] = selected.selectedOptionIds;
  const visibleChoice = input.playerView.pendingChoice;
  expect(visibleChoice?.stateVersion).toBe(state.stateVersion);
  expect(visibleChoice?.choiceId).toBe(choice.choiceId);
  const visible = visibleChoice?.options.find((candidate) => candidate.id === selectedOptionId);
  const native = choice.options.filter((candidate) =>
    typeof candidate.value === "string" &&
    state.runner.rig.hardware.includes(candidate.value) &&
    state.cardInstances[candidate.value]!.publicInstallation === visible?.value,
  );
  expect(native).toHaveLength(1);
  const option = native[0]!;
  if (typeof option.value !== "string" || !visible?.card)
    throw new Error("Defense must choose one installed hardware");
  expect(visible.card).toMatchObject({
    instanceId: state.cardInstances[option.value]!.publicInstallation,
    definitionId: state.cardInstances[option.value]!.definitionId,
    known: true,
  });
  expect(visible.id).toBe(`hardware_${visible.card.instanceId}`);
  expect(visible.id).not.toBe(option.id);

  const resolved = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: decision.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: {
      choiceId: choice.choiceId,
      selectedOptionIds: [selectedOptionId],
    },
  });
  if (!resolved.ok) throw new Error(resolved.error.message);
  expect(validateGameState(resolved.state).ok).toBe(true);
  expect(resolved.state.runner.rig.hardware).not.toContain(option.value);
  expect(resolved.state.runner.heap).toContain(option.value);
  expect(resolved.state.corp.credits).toBe(state.corp.credits);
  expect(resolved.state.runner.grip).toHaveLength(state.runner.grip.length - 2);
});

it.each(["absent", "server", "damage"] as const)("rejects %s trace evidence even if the generic source matches", (kind) => {
  const { input, state } = position(false);
  const payload = input.eventTail.at(-1)!.publicPayload;
  expect(payload.sourceDefinitionId).toBe(payload.traceHardware!.sourceDefinitionId);
  if (kind === "absent") delete payload.traceHardware;
  if (kind === "server") payload.traceHardware!.serverId = "hq";
  if (kind === "damage") payload.traceHardware!.printedDamageAmount++;
  expect(() => chooseAiAction(input, simulationEngineRuntimeOptions(state, "corp")))
    .toThrow(expect.objectContaining({ code: "window_origin_missing" }));
});

it("projects only the public hardware origin to Corp Defense", () => {
  const { input } = position(true);
  const origin = input.eventTail.at(-1)!.publicPayload.traceHardware!;
  const expected = { ...origin };
  Object.assign(origin, { hiddenCardInstanceId: "private-opponent-card" });
  expect(buildAiDecisionInputDto(input).eventTail.at(-1)!.publicPayload.traceHardware).toEqual(expected);
});
