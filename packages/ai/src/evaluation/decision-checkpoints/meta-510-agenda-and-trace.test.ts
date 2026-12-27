import { publicInstallationOf } from "../../../../engine/src/game/state/public-installation";
import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashGameState,
} from "@netgrid/engine";
import type { GameState, LegalAction } from "@netgrid/shared";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";
import { applyDeterministicEngineStep } from "../current-engine-step.test-support";

function load(key: string) {
  return readCompactReplay(
    new URL(
      "./fixtures/meta-ten-repairs/510-" + key + ".json",
      import.meta.url,
    ),
  );
}
function loadRecord(key: string) {
  return JSON.parse(
    readFileSync(
      new URL(`./fixtures/meta-ten-repairs/510-${key}.json`, import.meta.url),
      "utf8",
    ),
  );
}
function native(key: string) {
  const cp = load(key);
  if (
    cp.input.playerView.pendingChoice?.source.startsWith(
      "trace_success.hardware_wrecker:",
    )
  ) {
    // These recorded inputs predate the public receipt. Its exact source is
    // preserved in the paired current-format native Engine continuation.
    const state = loadRecord(key + "-engine") as GameState;
    const pending = state.pendingTraceHardwareWreckerContinuation;
    if (
      pending?.stage !== "select_hardware" ||
      hashGameState(state) !== cp.stateHash
    )
      throw Error("Missing bound native hardware trace continuation");
    const event = cp.input.eventTail.at(-1)!;
    if (
      event.stateVersionAfter !== state.stateVersion ||
      event.publicPayload.traceId !== pending.origin.traceId ||
      event.publicPayload.traceSourceCardInstanceId !==
        pending.sourceCardInstanceId
    )
      throw Error(
        "Recorded hardware origin does not match the paired Engine position",
      );
    event.publicPayload.traceHardware = { ...pending.origin, step: "choose" };
  }
  const input = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  return { cp, input };
}
function assertOwnedDecision(key: string, owner: string) {
  const { cp, input } = native(key);
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  const pf = decision.decisionDebug!.planFirstDecision!;
  expect(pf.selectedPlan?.moduleId).toBe(owner);
  expect(pf.lane).toBe("plan");
  expect(pf.stateVersion).toBe(cp.stateVersion);
  expect(pf.rootPlanInstanceId).toBe(pf.leafExecutorInstanceId);
  expect(pf.selectedStep?.planInstanceId).toBe(pf.leafExecutorInstanceId);
  expect(pf.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: cp.stateVersion,
    stepId: pf.selectedStep!.stepId,
    planInstanceId: pf.leafExecutorInstanceId,
  });
  expect(
    input.legalActions.find(
      (a: { actionId: string }) => a.actionId === decision.actionId,
    )?.expiresAtStateVersion,
  ).toBe(cp.stateVersion);
  return { cp, input, decision };
}
afterEach(resetResidentPlanPortfolioMemory);

it.each(["g13d70", "g22d65", "g29d120", "g38d80"])(
  "binds the actual still-rezzed Trace continuation at %s",
  (key) => {
    const { cp, input, decision } = assertOwnedDecision(
      key,
      "corp.defend_servers",
    );
    expect(input.playerView.run).toBeUndefined();
    const source = input.playerView.servers
      .flatMap((s) => s.ice)
      .find(
        (c: { instanceId: string; effectiveRunQuote?: unknown }) =>
          c.effectiveRunQuote &&
          input.eventTail.at(-1)?.publicPayload.traceSourceCardInstanceId ===
            c.instanceId,
      )!;
    expect(source.rezzed).toBe(true);
    expect(source.effectivePostRezRunQuote).toBeUndefined();
    const { action } = expectCurrentPlanBinding(input, decision, {
      root: "corp.defend_servers",
      executor: "corp.defend_servers",
    });
    expect(action.type).toBe("resolve_choice");
    expect(decision.selectedChoices).toMatchObject({
      choiceId: input.playerView.pendingChoice!.choiceId,
      selectedOptionIds: input.playerView.pendingChoice!.options.map(
        (o: { id: string }) => o.id,
      ),
    });

    const before = loadRecord(key + "-engine") as GameState;
    expect(hashGameState(before)).toBe(cp.stateHash);
    const completion = getPlayerView(before, "corp").publicEvents.at(-1)!;
    expect(input.eventTail.at(-1)?.publicPayload).toMatchObject({
      traceId: completion.publicPayload.traceId,
      traceSuccessful: true,
    });
    expect(completion.publicPayload.traceSuccessful).toBe(true);
    const run = () => {
      expect(decision.selectedChoices).toBeDefined();
      const result = applyAction(structuredClone(before), {
        matchId: before.matchId,
        side: "corp",
        actionId: decision.actionId!,
        clientKnownStateVersion: before.stateVersion,
        selectedChoices: decision.selectedChoices!,
      });
      expect(result.ok).toBe(true);
      if (!result.ok) throw Error("Bound Engine choice rejected");
      const trace = completion.publicPayload;
      const encounter = before.eventLog.find(
        (event) =>
          event.type === "continue_run" &&
          event.publicPayload.traceId === trace.traceId,
      );
      expect(result.event.publicPayload.traceHardware).toMatchObject({
        step: "trashed",
        traceId: trace.traceId,
        runId: trace.traceSourceRunId,
        serverId: encounter?.publicPayload.serverId,
        subroutineIndex: trace.traceSourceSubroutineIndex,
        sourceDefinitionId: trace.sourceDefinitionId,
        printedDamageAmount: 2,
      });
      expect(result.state.pendingChoice).toBeUndefined();
      expect(result.state.run).toBeUndefined();
      expect(result.state.runner.grip.length).toBe(
        before.runner.grip.length - 2,
      );
      const hardware = input.playerView.pendingChoice!.options[0]!.value;
      expect(result.state.runner.rig.hardware).not.toContain(hardware);
      expect(result.state.runner.heap).toContain(hardware);
      return hashGameState(result.state);
    };
    expect(run()).toBe(run());
  },
);

it.each([
  "valid",
  "missing",
  "source",
  "definition",
  "effect",
  "amount",
  "subroutine",
  "unknown_rez",
  "event",
  "trace_id",
  "trace_outcome",
  "choice_state",
  "action_state",
  "option_binding",
  "cost",
])(
  "requires valid current rezzed-source facts despite a complete hypothetical quote: %s",
  (kind) => {
    const { input } = native("g13d70");
    const choice = input.playerView.pendingChoice!;
    const payload = input.eventTail.at(-1)!.publicPayload;
    const source = input.playerView.servers
      .flatMap((s) => s.ice)
      .find((c) => payload.traceSourceCardInstanceId === c.instanceId)!;
    const current = source.effectiveRunQuote!;
    // Even a complete hypothetical quote is not authority for an actually rezzed source.
    const derezzed = load("temporary-derez")
      .input.playerView.servers.flatMap((s) => s.ice)
      .find((c) => c.definitionId === 440)!;
    const hypothetical = structuredClone(derezzed.effectivePostRezRunQuote!);
    if (!hypothetical.complete)
      throw Error("Expected a complete post-rez quote");
    hypothetical.cardId = source.instanceId;
    hypothetical.targetServerId = "rd";
    hypothetical.projectedServerId = "rd";
    hypothetical.expiresAtStateVersion = input.playerView.stateVersion;
    hypothetical.effectiveRunQuote = structuredClone(current);
    source.effectivePostRezRunQuote = hypothetical;
    if (kind === "missing") delete source.effectiveRunQuote;
    if (kind === "source") current.iceInstanceId = "absent-source";
    if (kind === "definition") current.iceDefinitionId = 441;
    const sub = current.subroutines[0]!;
    const effect = sub.traceSuccessEffect;
    if (effect?.type !== "end_run_trash_hardware_and_unpreventable_meat_damage")
      throw Error("Expected hardware trash and meat damage");
    if (kind === "effect")
      sub.traceSuccessEffect = { type: "add_tag", amount: 2 };
    if (kind === "amount") effect.amount = 0;
    if (kind === "subroutine") payload.traceSourceSubroutineIndex = 9;
    if (kind === "unknown_rez") delete source.rezzed;
    if (kind === "event")
      input.eventTail.at(-1)!.publicPayload.traceStep = "corp_bid";
    if (kind === "trace_id") {
      if (typeof payload.traceId !== "number") throw Error("Missing trace ID");
      payload.traceId++;
    }
    if (kind === "trace_outcome")
      input.eventTail.at(-1)!.publicPayload.traceSuccessful = false;
    if (kind === "choice_state") choice.stateVersion--;
    const resolve = input.legalActions.find(
      (a) =>
        a.type === "resolve_choice" &&
        a.choiceRequirements?.some((r) => r.choiceId === choice.choiceId),
    )!;
    const requirement = resolve.choiceRequirements!.find(
      (r) => r.choiceId === choice.choiceId,
    )!;
    expect(requirement.optionIds).toEqual(choice.options.map((o) => o.id));
    if (kind === "action_state") resolve.expiresAtStateVersion--;
    if (kind === "option_binding") requirement.optionIds![0] = "absent-option";
    if (kind === "cost")
      delete input.playerView.opponent.rig!.find((c) => c.type === "hardware")!
        .installCost;
    if (kind === "valid") {
      const decision = chooseAiAction(input);
      const { action } = expectCurrentPlanBinding(input, decision, {
        root: "corp.defend_servers",
        executor: "corp.defend_servers",
      });
      expect(action).toBe(resolve);
      expect(decision.selectedChoices?.choiceId).toBe(choice.choiceId);
      return;
    }
    expect(() => chooseAiAction(input)).toThrow(
      expect.objectContaining({ code: "window_origin_missing" }),
    );
  },
);

it("removes imaginary protection and selects the existing funded advance at g7d343", () => {
  const key = "g7d343";
  const { cp, input, decision } = assertOwnedDecision(key, "corp.score_agenda");
  const before = loadRecord(key + "-before").decision;
  expect(before.decisionDebug.planFirstDecision.selectedPlan.moduleId).toBe(
    "corp.score_agenda",
  );
  expect(decision.actionId).not.toBe(before.actionId);
  const targetServer = input.playerView.servers.find(s => s.id === "r1")!;
  const agenda = targetServer.root.find(c => c.definitionId === 403)!;
  const action = input.legalActions.find(a => a.actionId === decision.actionId);
  expect(action).toMatchObject({
    type: "advance_card",
    source: agenda.instanceId,
  });
  const state = loadRecord(key + "-engine") as GameState;
  expect(hashGameState(state)).toBe(cp.stateHash);
  expect(
    getLegalActions(state, "corp").some(
      (a) => a.actionId === decision.actionId,
    ),
  ).toBe(true);
  const applied = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: decision.actionId!,
    clientKnownStateVersion: state.stateVersion,
  });
  expect(applied.ok).toBe(true);
});

it("keeps the existing native score campaign ahead of optional agenda-flood installs", () => {
  const { input, decision } = assertOwnedDecision(
    "g11d307",
    "corp.score_agenda",
  );
  const state = loadRecord("g11d307-engine") as GameState;
  const action = input.legalActions.find(
    (a: LegalAction) => a.actionId === decision.actionId,
  )!;
  expect(action.type).toBe("advance_card");
  const remote = state.corp.servers.find((s) =>
    s.root.includes(action.source),
  )!;
  expect(remote).toBeDefined();
  const agenda = state.cardInstances[action.source]!;
  expect(agenda.definitionId).toBe(416);
  const pf = decision.decisionDebug!.planFirstDecision!;
  expect(pf.selectedPlan?.dedupeKey).toBe(
    `agenda:${action.source}:${remote.id}`,
  );
  const applied = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!applied.ok) throw Error(applied.error.message);
  expect(applied.state.cardInstances[action.source]!.advancementCounters).toBe(
    agenda.advancementCounters + 1,
  );
  expect(applied.state.corp.hq).toEqual(state.corp.hq);
});

it("keeps a genuinely funded same-turn advancement and score project", () => {
  const { input, decision } = assertOwnedDecision(
    "g30d334",
    "corp.score_agenda",
  );
  expect(decision.actionId).toBe(
    loadRecord("g30d334-before").decision.actionId,
  );
  expect(
    input.legalActions.find(
      (action: LegalAction) => action.actionId === decision.actionId,
    )?.type,
  ).toBe("advance_card");
  let state = loadRecord("g30d334-engine") as GameState;
  const rows = loadRecord("funded-score-finite-control").rows;
  expect(rows[0].actionId).toBe(decision.actionId);
  for (const row of rows) {
    expect(row.targets).toBeUndefined();
    const request = {
      matchId: state.matchId,
      side: row.side,
      actionId: row.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(row.selectedChoices ? { selectedChoices: row.selectedChoices } : {}),
    };
    state = applyDeterministicEngineStep(state, request);
  }
  expect(getPlayerView(state, "corp").own.agendaPoints).toBe(6);
  expect(state.corp.credits).toBe(0);
  expect(state.winner).toBeNull();
});

it.each([
  "flood-second-agenda-finite-control",
  "flood-second-agenda-advance-control",
])(
  "replays the finite legal held-agenda control %s without inventing a whole winner",
  (key) => {
    let state = loadRecord("g7d343-engine") as GameState;
    const held = state.corp.hq.find(
      (id) => state.cardInstances[id]!.definitionId === 403,
    );
    if (!held) throw Error("Missing held agenda in HQ");
    for (const row of loadRecord(key).steps) {
      expect(row.targets).toBeUndefined();
      expect(state.stateVersion).toBe(row.before.stateVersion);
      let actionId = row.actionId;
      // Exact historical target migrations; keep the two authored controls.
      if (state.stateVersion === 348 && row.actionId === "r3.c1ep.c1ep.c1ep.c2xa.0.0.294") {
        expect(state.run!.encounteredIceId).toBe("c2xa");
        actionId = row.actionId.replace(".c2xa.", `.${publicInstallationOf(state, "c2xa")}.`);
      }
      if (state.stateVersion === 362 && row.actionId === "rt.c2hp") {
        expect(state.run!.accessedCardId).toBe("c2hp");
        actionId = "rt.current-access";
      }
      const request = {
        matchId: state.matchId,
        side: row.side,
        actionId,
        clientKnownStateVersion: state.stateVersion,
        ...(row.selectedChoices
          ? { selectedChoices: row.selectedChoices }
          : {}),
      };
      state = applyDeterministicEngineStep(state, request);
    }
    expect(getPlayerView(state, "runner").own.agendaPoints).toBe(6);
    expect(getPlayerView(state, "corp").own.agendaPoints).toBe(0);
    expect(state.corp.hq).toContain(held);
    expect(state.corp.servers.some((s) => s.id === "r2")).toBe(false);
    expect(state.winner).toBeNull();
  },
);
