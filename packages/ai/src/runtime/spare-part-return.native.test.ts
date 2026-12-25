import { hiddenVisibleCardId } from "../../../engine/src/game/view/hidden-card-slot";
import {
  printedCard,
  printedPlay,
} from "../test-fixtures/printed-card.test-support";
import { afterEach, expect, it } from "vitest";
import type { AiDecision, GameState } from "@netgrid/shared";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "./ai-decision-input";
import { buildAiDecisionInputDto } from "../input-dto";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import {
  reachSparePartReturn,
  sparePartReturnFixture,
} from "../../../engine/src/test-fixtures/spare-part-return-fixture";
import {
  apply,
  applyChoice,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addCorpCardToHqForTest,
  addRezzedCorpRootForTest,
} from "../../../engine/src/test-fixtures/index-test-helpers";
import { prepareCorpIceReserve } from "../../../engine/src/game/install/corp-ice-reserve";
import { moveCorpCardToArchivesFaceup } from "../../../engine/src/game/state/zone-mutation";
import { removeFromAllZones } from "../../../engine/src/game/state/zone-mutation";

afterEach(resetResidentPlanPortfolioMemory);
function input(state: GameState) {
  const counts = new Map<number, number>();
  for (const [id, c] of Object.entries(state.cardInstances))
    if (c.owner === "runner" && id !== state.runner.identity)
      counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "spare-part-return-native",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
function execute(state: GameState, d: AiDecision) {
  expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
  const r = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: d.actionId!,
    clientKnownStateVersion: state.stateVersion,
    ...(d.selectedChoices ? { selectedChoices: d.selectedChoices } : {}),
  });
  if (!r.ok) throw Error(JSON.stringify(r.error));
  return r.state;
}

it.each(["A_high", "Z_high"])(
  "selects the event head and denies the higher-investment reserve (%s), independent of option order",
  (highId) => {
    const f = sparePartReturnFixture();
    for (const id of f.state.runner.grip.slice())
      if (id !== f.event) {
        removeFromAllZones(f.state, id);
        f.state.runner.stack.push(id);
        f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
      }
    f.state.runner.clicks = 1;
    f.state.corp.credits = 0;
    // A controlled, openly scoreable remote is the existing Contest owner's goal.
    const agenda = addCorpCardToHqForTest(f.state, 7, "public_agenda");
    removeFromAllZones(f.state, agenda);
    const hq = f.state.corp.servers.find((s) => s.id === "hq")!;
    hq.root = hq.root.filter((id) => id !== f.source);
    f.state.corp.servers.push({
      id: "r1",
      kind: "remote",
      label: "Remote 1",
      ice: [],
      root: [agenda, f.source],
    });
    for (const id of [agenda, f.source])
      f.state.cardInstances[id]!.zone = {
        side: "corp",
        zone: "serverRoot",
        serverId: "r1",
      };
    f.state.cardInstances[agenda]!.faceup = true;
    f.state.cardInstances[agenda]!.advancementCounters = 3;
    const secondHost = addRezzedCorpRootForTest(
      f.state,
      1229,
      "r1",
      "second_bay",
    );
    const high = addCorpCardToHqForTest(f.state, 465, highId);
    moveCorpCardToArchivesFaceup(f.state, high);
    prepareCorpIceReserve(f.state, secondHost, high);
    f.state.cardInstances[secondHost]!.rezzed = false;
    const before = structuredClone(f.state);
    let state = f.state;
    const initialInput = input(state),
      head = chooseAiAction(initialInput);
    const action = initialInput.legalActions.find(
      (a) => a.actionId === head.actionId,
    )!;
    expect(
      action,
      JSON.stringify(head.decisionDebug?.planFirstDecision),
    ).toMatchObject({
      type: "play_event",
      source: f.event,
      payload: { serverId: "r1" },
    });
    const root = head.decisionDebug!.planFirstDecision!.rootPlanInstanceId;
    state = execute(state, head);
    for (
      let n = 0;
      n < 20 &&
      state.pendingChoice?.source !== "successful_run.return_spare_part";
      n++
    ) {
      if (state.pendingChoice?.side === "corp")
        state = applyChoice(state, "corp", "decline");
      else if (
        getLegalActions(state, "corp").some((a) => a.type === "decline_rez")
      )
        state = apply(state, "corp", (a) => a.type === "decline_rez");
      else state = execute(state, chooseAiAction(input(state)));
    }
    expect(state.pendingChoice?.source).toBe(
      "successful_run.return_spare_part",
    );
    const dto = buildAiDecisionInputDto(input(state));
    const choice = dto.playerView.pendingChoice!;
    expect(state.specialZones?.setAside).toEqual(
      expect.arrayContaining([f.target, high]),
    );
    expect(state.cardInstances[f.target]!.iceReserve?.sourceCardId).toBe(
      f.source,
    );
    expect(state.cardInstances[high]!.iceReserve?.sourceCardId).toBe(
      secondHost,
    );
    const targetRef = hiddenVisibleCardId(state, f.target);
    const highRef = hiddenVisibleCardId(state, high);
    expect(targetRef).not.toBe(highRef);
    expect(
      choice.options.find((o) => o.id === targetRef)?.metadata,
    ).toMatchObject({
      targetCardInstanceId: targetRef,
      targetDefinitionId: 491,
      targetServerId: "r1",
    });
    const decision = chooseAiAction(dto);
    expect(decision.selectedChoices?.selectedOptionIds).toEqual([highRef]);
    expect(decision.decisionDebug!.planFirstDecision!.rootPlanInstanceId).toBe(
      root,
    );
    state = reachSparePartReturn(execute(state, decision));
    expect(state.corp.archives).toContain(high);
    expect(state.cardInstances[f.target]!.iceReserve).toBeDefined();
    expect(state.corp.servers.find((s) => s.id === "r1")!.root).toContain(
      f.source,
    );
    const id = before.cardInstances[f.event]!.definitionId;
    const run = printedCard(id)
      .abilities!.flatMap((a) => a.effects)
      .find((e) => e.kind === "make_run");
    const salvage = run?.successfulRunReturnSparePart;
    if (
      !run ||
      typeof salvage !== "object" ||
      salvage.kind !== "salvage_public_spare_part" ||
      !run.successfulRunBeforeAccessCreditGain
    )
      throw Error("Expected a rewarded salvage run");
    expect(state.runner.credits).toBe(
      before.runner.credits -
        printedPlay(id) +
        run.successfulRunBeforeAccessCreditGain +
        salvage.credits,
    );
    expect(
      replayEvents(before, state.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
  },
);

it.each([1255, 1236])(
  "keeps the initiating run plan through a private, free stack install at the chosen remote (%i)",
  (hardware) => {
    const f = sparePartReturnFixture();
    for (const id of f.state.runner.grip.slice())
      if (id !== f.event) {
        removeFromAllZones(f.state, id);
        f.state.runner.stack.push(id);
        f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
      }
    f.state.runner.clicks = 1;
    f.state.corp.credits = 0;
    // A controlled, openly scoreable remote is the existing Contest owner's goal.
    const agenda = addCorpCardToHqForTest(f.state, 7, "public_agenda");
    removeFromAllZones(f.state, agenda);
    const hq = f.state.corp.servers.find((s) => s.id === "hq")!;
    hq.root = hq.root.filter((id) => id !== f.source);
    f.state.corp.servers.push({
      id: "r1",
      kind: "remote",
      label: "Remote 1",
      ice: [],
      root: [agenda, f.source],
    });
    for (const id of [agenda, f.source])
      f.state.cardInstances[id]!.zone = {
        side: "corp",
        zone: "serverRoot",
        serverId: "r1",
      };
    f.state.cardInstances[agenda]!.faceup = true;
    f.state.cardInstances[agenda]!.advancementCounters = 3;

    const state = f.state;
    state.cardInstances[f.event]!.definitionId = 1256;
    state.runner.stack.push("chip");
    state.cardInstances.chip = {
      ...state.cardInstances[f.event]!,
      instanceId: "chip",
      definitionId: hardware,
      faceup: false,
      zone: { side: "runner", zone: "stack" },
    };
    const start = input(state);
    const event = start.legalActions.find(
      (a) =>
        a.type === "play_event" &&
        a.source === f.event &&
        a.payload?.serverId === "r1",
    )!;
    expect(event).toBeDefined();

    expect(
      start.legalActions.some(
        (a) => a.type === "start_run" && a.payload?.serverId === "r1",
      ),
    ).toBe(true);
    const head = chooseAiAction(start);
    expect(head.actionId).toBe(event.actionId);
    let next = execute(state, head);
    for (
      let n = 0;
      n < 16 &&
      next.run &&
      next.pendingChoice?.source !== "successful_run.search_stack_hardware";
      n++
    ) {
      if (next.pendingChoice?.side === "corp")
        next = applyChoice(next, "corp", "decline");
      else if (next.activeSide === "corp")
        next = apply(
          next,
          "corp",
          (a) => a.type === "decline_rez" || a.type === "continue_run",
        );
      else next = execute(next, chooseAiAction(input(next)));
    }
    expect(next.pendingChoice?.source).toBe(
      "successful_run.search_stack_hardware",
    );
    const decision = chooseAiAction(buildAiDecisionInputDto(input(next)));
    expect(decision.selectedChoices?.selectedOptionIds).toEqual(["search"]);
    const selection = execute(next, decision);
    const install = chooseAiAction(buildAiDecisionInputDto(input(selection)));
    expect(install.decisionDebug!.planFirstDecision!.rootPlanInstanceId).toBe(
      head.decisionDebug!.planFirstDecision!.rootPlanInstanceId,
    );
    let done = execute(selection, install);
    expect(done.runner.rig.hardware).toContain("chip");
    expect(done.runner.credits).toBe(next.runner.credits);
    if (hardware === 1236) {
      expect(done.pendingChoice?.visibility).toBe("hidden_info_barrier");
      for (let n = 0; done.pendingChoice && n < 10; n++) {
        const operation = chooseAiAction(buildAiDecisionInputDto(input(done)));
        done = execute(done, operation);
      }
      expect(done.pendingChoice).toBeUndefined();
    }
    expect(done.run?.breach?.serverId).toBe("r1");
  },
);
