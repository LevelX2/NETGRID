import { moveFee } from "../../test-fixtures/printed-card.test-support";
import { scoreRunnerAgendaForTest } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getPlayerView,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  addCorpCardToHqForTest,
  addInstalledRunnerProgramForTest,
} from "../../../../engine/src/test-fixtures/index-test-helpers";
import {
  main as moveMain,
  start as moveStart,
  install,
  corpDeck as moveDeck,
} from "../../../../../tests/maintenance-window/switchyard/fixture";
import {
  main as swapMain,
  start as swapStart,
  corpDeck as swapDeck,
} from "../../../../../tests/maintenance-window/cross-coupling/fixture";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

it.each(["move", "swap"] as const)(
  "compares real active ICE protection and donor loss at the native %s head",
  (kind) => {
    for (const donorAgenda of [false, true]) {
      resetResidentPlanPortfolioMemory();
      const setup =
        kind === "move"
          ? moveMain({ donors: [622], localIce: [491] })
          : swapMain({ other: [622], local: [491] });
      setup.state = install(setup.state, 588, setup.targetId).state;
      if (donorAgenda)
        setup.state = install(setup.state, 588, setup.originId).state;
      for (const card of Object.values(setup.state.cardInstances))
        if (card.zone.side === "corp" && card.zone.zone === "serverIce")
          Object.assign(card, { rezzed: true, faceup: true });
      addInstalledRunnerProgramForTest(setup.state, 710, "movement_breaker");
      setup.state.runner.credits = 2;
      const { state } =
        kind === "move"
          ? moveStart(setup as ReturnType<typeof moveMain>)
          : swapStart(setup as ReturnType<typeof swapMain>);
      const deck = kind === "move" ? moveDeck : swapDeck;
      const input = buildAiDecisionInput(state, "corp", {
        difficulty: "hard",
        ownDeckSnapshot: {
          deckSnapshotId: deck.id,
          side: "corp",
          cards: deck.cards.map((c) => ({
            cardId: c.id,
            quantity: c.quantity,
          })),
        },
      });
      const beforeHash = hashState(state);
      const decision = chooseAiAction(input);
      expect(hashState(state)).toBe(beforeHash);
      expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
      const plan = decision.decisionDebug!.planFirstDecision!;
      expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
      expect(plan.route).toMatchObject({
        actionId: decision.actionId,
        stateVersion: state.stateVersion,
        planInstanceId: plan.selectedStep!.planInstanceId,
        stepId: plan.selectedStep!.stepId,
      });
      const selected = (
        decision.selectedChoices!.selectedOptionIds as string[]
      )[0]!;
      if (donorAgenda) expect(selected).toBe("pass");
      else expect(selected).toMatch(/^ice_move_/u);
      const option = input.playerView.pendingChoice!.options.find(
        (o) => o.id === selected,
      )!;
      if (!donorAgenda) {
        expect(option.corpRunStartOptionQuote).toMatchObject({
          complete: true,
          actionId: decision.actionId,
          stateVersion: state.stateVersion,
        });
        expect(buildAiDecisionInputDto(input).playerView.pendingChoice).toEqual(
          input.playerView.pendingChoice,
        );
        for (const view of [
          getPlayerView(state, "runner"),
          buildMatchPlayerOffer(getPlayerView(state, "corp")),
        ])
          expect(JSON.stringify(view)).not.toContain("corpRunStartOptionQuote");
      }
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: decision.actionId!,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: decision.selectedChoices!,
      });
      if (!result.ok) throw Error(JSON.stringify(result.error));
      expect(result.state.corp.credits).toBe(
        state.corp.credits -
          (donorAgenda ? 0 : moveFee(kind === "move" ? 652 : 709)),
      );
      const local = state.corp.servers.find((s) => s.id === setup.targetId)!.ice[0]!;
      const donor = state.corp.servers.find((s) => s.id === setup.originId)!.ice[0]!;
      expect(state.cardInstances[local]!.definitionId).toBe(491);
      expect(state.cardInstances[donor]!.definitionId).toBe(622);
      expect(
        result.state.corp.servers.find((s) => s.id === setup.targetId)!.ice,
      ).toEqual(donorAgenda ? [local] : kind === "move" ? [local, donor] : [donor]);
      expect(
        result.state.corp.servers.find((s) => s.id === setup.originId)!.ice,
      ).toEqual(donorAgenda ? [donor] : kind === "move" ? [] : [local]);
      expect(
        replayEvents(state, result.state.eventLog.slice(state.eventLog.length)),
      ).toMatchObject({
        ok: true,
        actualFinalStateHash: hashState(result.state),
      });
    }
  },
);

it("requotes the old outer defender when adding a new outer layer would remove its positional strength", () => {
  const setup = moveMain({ donors: [491], localIce: [622] });
  setup.state = install(setup.state, 588, setup.targetId).state;
  Object.assign(setup.state.cardInstances[setup.localIceIds[0]!]!, {
    rezzed: true,
    faceup: true,
  });
  addInstalledRunnerProgramForTest(
    setup.state,
    710,
    "movement_position_breaker",
  );
  setup.state.runner.credits = 2;
  const { state } = moveStart(setup);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: moveDeck.id,
      side: "corp",
      cards: moveDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const offered = input.playerView.pendingChoice!.options.find((o) =>
    o.id.startsWith("ice_move_"),
  )!;
  const q = offered.corpRunStartOptionQuote!;
  expect(q.complete).toBe(true);
  if (!q.complete) throw Error(q.reason);
  expect(
    q.before.servers.find((s) => s.id === setup.targetId)!.ice[0]!.strength,
  ).toBe(4);
  expect(
    q.after.servers.find((s) => s.id === setup.targetId)!.ice[0]!.strength,
  ).toBe(1);
  const decision = chooseAiAction(input);
  expect(decision.selectedChoices?.selectedOptionIds).toEqual(["pass"]);
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.defend_servers");
  // The rejected option uses its real native transition and now permits access.
  const selected = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: q.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: { choiceId: q.choiceId, selectedOptionIds: [offered.id] },
  });
  if (!selected.ok) throw Error(JSON.stringify(selected.error));
  let after = selected.state;
  for (let n = 0; n < 40 && after.run && !after.run.breach; n++) {
    const actions = getLegalActions(after, after.activeSide);
    const action =
      actions.find(
        (a) =>
          a.type === "break_subroutine" &&
          (a.subroutineIndexes?.length ?? 0) > 1,
      ) ??
      actions.find((a) => a.type === "break_subroutine") ??
      actions.find((a) => a.type === "continue_run") ??
      actions.find((a) => a.type === "decline_rez");
    if (!action)
      throw Error(
        "Missing controlled native run continuation at " + after.timingPoint,
      );
    const result = applyAction(after, {
      matchId: after.matchId,
      side: action.side,
      actionId: action.actionId,
      clientKnownStateVersion: after.stateVersion,
    });
    if (!result.ok) throw Error(JSON.stringify(result.error));
    after = result.state;
  }
  expect(after.run).toMatchObject({ successful: true });
  expect(after.run?.breach).toBeDefined();
  expect(after.runner.credits).toBe(0);
  expect(
    replayEvents(state, after.eventLog.slice(state.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(after) });
  const missing = structuredClone(input);
  delete missing.playerView.pendingChoice!.options.find(
    (o) => o.id === offered.id,
  )!.corpRunStartOptionQuote;
  expect(() => buildAiDecisionInputDto(missing)).toThrow(
    "corp_run_start_option_quote_unbound",
  );
});

it.each([5, 6])(
  "protects the agenda donor unless the actual current run already threatens terminal theft (%s points)",
  (points) => {
    const setup = moveMain({ donors: [622], localIce: [491] });
    addCorpCardToHqForTest(setup.state, 415, "nonterminal_target_agenda");
    setup.state = install(setup.state, 415, setup.targetId).state;
    setup.state = install(setup.state, 588, setup.originId).state;
    addCorpCardToHqForTest(setup.state, 672, "terminal_extra_upgrade");
    setup.state = install(setup.state, 672, setup.targetId).state;
    for (const id of [599, 617]) {
      addCorpCardToHqForTest(setup.state, id, "terminal_score_" + id);
      scoreRunnerAgendaForTest(setup.state, id);
    }
    if (points === 6) {
      addCorpCardToHqForTest(setup.state, 60, "terminal_extra_point");
      scoreRunnerAgendaForTest(setup.state, 60);
    }
    Object.assign(setup.state.cardInstances[setup.localIceIds[0]!]!, {
      rezzed: true,
      faceup: true,
    });
    addInstalledRunnerProgramForTest(
      setup.state,
      710,
      "terminal_movement_breaker",
    );
    setup.state.runner.credits = 2;
    const { state } = moveStart(setup),
      counts = new Map<number, number>();
    for (const c of Object.values(state.cardInstances))
      if (c.owner === "corp" && c.instanceId !== state.corp.identity)
        counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "terminal-movement-donor",
        side: "corp",
        cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
      },
    });
    expect(input.playerView.opponent.agendaPoints).toBe(points);
    const d = chooseAiAction(input);
    expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
    if (points === 5)
      expect(d.selectedChoices?.selectedOptionIds).toEqual(["pass"]);
    else
      expect(d.selectedChoices?.selectedOptionIds).toEqual([
        expect.stringMatching(/^ice_move_/),
      ]);
    expect(d.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
      "corp.defend_servers",
    );
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: d.actionId!,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: d.selectedChoices!,
    });
    if (!result.ok) throw Error(JSON.stringify(result.error));
    expect(result.state.cardInstances[setup.iceId]!.zone).toMatchObject({
      serverId: points === 5 ? setup.originId : setup.targetId,
    });
    expect(result.state.corp.credits).toBe(
      state.corp.credits - (points === 5 ? 0 : 2),
    );
    expect(
      replayEvents(state, result.state.eventLog.slice(state.eventLog.length)),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(result.state),
    });
  },
);
