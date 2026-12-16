import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { addRezzedCorpRootForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import {
  INFOCOMP,
  infocompFixture,
  accessInfocompAgenda,
} from "../../../../../tests/cards/infocomp-license/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

afterEach(resetResidentPlanPortfolioMemory);

function native(s: GameState, branch: string) {
  const side = s.pendingChoice?.side ?? s.activeSide;
  const input = buildAiDecisionInput(s, side, {
    difficulty: "hard",
    profileId: `infocomp-${branch}-${side}`,
    ownDeckSnapshot: {
      side,
      deckSnapshotId: `infocomp-${side}`,
      cards: [
        ...(side === "runner"
          ? DEMO_DECKS.demo_runner_001.cards
          : DEMO_DECKS.demo_corp_001.cards),
        ...(side === "runner"
          ? [
              { id: INFOCOMP, quantity: 1 },
              { id: 1282, quantity: 1 },
            ]
          : []),
      ].map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toBeDefined();
  return { action, input, decision };
}
function play(
  s: GameState,
  action: LegalAction,
  choices?: ReturnType<typeof native>["decision"]["selectedChoices"],
) {
  const result = applyAction(s, {
    matchId: s.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: s.stateVersion,
    idempotencyKey: `infocomp-native-${s.stateVersion}-${action.actionId}`,
    ...(choices ? { selectedChoices: choices } : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
function finish(s: GameState, branch: string) {
  for (let i = 0; i < 12 && !s.winner && (s.run || s.pendingChoice); i++) {
    const d = native(s, branch);
    s = play(s, d.action, d.decision.selectedChoices);
  }
  return s;
}

it.each(["install_card", "trigger_ability"] as const)(
  "chooses the winning Research subtype for %s, then runs and steals natively",
  (type) => {
    const f = infocompFixture(
      `infocomp-native-${type}`,
      type === "trigger_ability" ? "gray_ops" : undefined,
    );
    const s = f.state;
    s.agendaPointsToWin = 3;
    s.runner.credits = 5;
    s.runner.clicks = type === "install_card" ? 2 : 3;
    const d = native(s, type);
    const correct = d.input.legalActions.find(
      (a) =>
        a.type === type &&
        a.source === f.source &&
        a.payload?.selectedSubtype === "research",
    )!;
    expect(correct.runnerAgendaSubtypePreparationQuote).toMatchObject({
      targetServerId: f.target,
      sourceDefinitionId: INFOCOMP,
      subtype: "research",
      creditsAfterVictory: 0,
    });
    expect(d.action.actionId).toBe(correct.actionId);
    const prepared = play(s, d.action, d.decision.selectedChoices);
    expect(prepared.runner).toMatchObject({ clicks: 1, credits: 0 });
    const run = native(prepared, type);
    expect(run.action).toMatchObject({
      type: "start_run",
      payload: { serverId: f.target },
    });
    const won = finish(
      play(prepared, run.action, run.decision.selectedChoices),
      type,
    );
    expect(won.winner).toBe("runner");
    expect(won.cardInstances[f.agenda]?.counters?.agenda).toBe(1);
    expect(
      replayEvents(s, won.eventLog.slice(s.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(won) });

    const wrong = d.input.legalActions.find(
      (a) =>
        a.type === type &&
        a.source === f.source &&
        a.payload?.selectedSubtype === "black_ops",
    )!;
    expect(wrong.runnerAgendaSubtypePreparationQuote).toBeUndefined();
    const justBase = accessInfocompAgenda(play(s, wrong), f.target);
    const noBonus = finish(justBase, `wrong-${type}`);
    expect(noBonus.winner).toBeNull();
    expect(noBonus.cardInstances[f.agenda]?.counters?.agenda ?? 0).toBe(0);

    const contender = d.decision.decisionDebug?.actionAlternatives?.find(
      (a) => !a.selected && !a.excluded,
    );
    const alt = d.input.legalActions.find(
      (a) => a.actionId === contender?.actionId,
    );
    if (alt)
      expect(finish(play(s, alt), `alternate-${type}`).winner).not.toBe(
        "runner",
      );

    const hidden = structuredClone(s);
    hidden.cardInstances[f.agenda]!.faceup = false;
    expect(
      buildAiDecisionInput(hidden, "runner", {
        ownDeckSnapshot: d.input.ownDeckSnapshot!,
      }).legalActions.find((a) => a.actionId === correct.actionId)
        ?.runnerAgendaSubtypePreparationQuote,
    ).toBeUndefined();
  },
);

it.each(
  (["research", "gray_ops", "black_ops"] as const).flatMap((subtype) =>
    [false, true].flatMap((change) =>
      [false, true].map((reversed) => ({ subtype, change, reversed })),
    ),
  ),
)(
  "prepares $subtype before the visible steal surcharge (change $change, reversed $reversed)",
  ({ subtype, change, reversed }) => {
    for (const credits of [9, 10, 11]) {
      resetResidentPlanPortfolioMemory();
      const f = infocompFixture(
        "lic-test-gray_ops-true-10",
        change ? (subtype === "research" ? "gray_ops" : "research") : undefined,
        subtype,
      );
      const s = f.state;
      const fort = s.corp.servers.find((x) => x.id === f.target)!;
      const tax = addRezzedCorpRootForTest(s, 578, fort.id, "known-tax");
      if (reversed) fort.root.reverse();
      s.runner.credits = credits;
      s.runner.clicks = change ? 3 : 2;
      s.agendaPointsToWin = 3;
      s.corp.credits = 0;
      const branch = `tax-${subtype}-${change}-${reversed}-${credits}`;
      const d = native(s, branch);
      const correct = d.input.legalActions.find(
        (a) => a.source === f.source && a.payload?.selectedSubtype === subtype,
      )!;
      if (credits < 10) {
        expect(correct.runnerAgendaSubtypePreparationQuote).toBeUndefined();
        const prepared = play(s, correct);
        const run = native(prepared, branch);
        expect(
          finish(
            play(prepared, run.action, run.decision.selectedChoices),
            branch,
          ).winner,
        ).not.toBe("runner");
        continue;
      }
      expect(correct.runnerAgendaSubtypePreparationQuote).toMatchObject({
        targetServerId: f.target,
        subtype,
        creditsAfterVictory: credits - 10,
      });
      expectCurrentPlanBinding(d.input, d.decision, {
        root: "runner.contest_remote",
        executor: "runner.contest_remote",
      });
      expect(d.action.actionId).toBe(correct.actionId);
      const prepared = play(s, d.action, d.decision.selectedChoices);
      const run = native(prepared, branch);
      expect(run.action).toMatchObject({
        type: "start_run",
        payload: { serverId: f.target },
      });
      const won = finish(
        play(prepared, run.action, run.decision.selectedChoices),
        branch,
      );
      expect(won.winner).toBe("runner");
      const trashed = won.cardInstances[tax]!.zone.zone === "archives";
      expect(won.runner.credits).toBe(credits - 10 - Number(trashed));
      expect(won.runner.scoreArea).toContain(f.agenda);
      expect(
        replayEvents(s, won.eventLog.slice(s.eventLog.length)),
      ).toMatchObject({ ok: true, actualFinalStateHash: hashState(won) });
      const direct = d.input.legalActions.find(
        (a) => a.type === "start_run" && a.payload?.serverId === f.target,
      )!;
      expect(finish(play(s, direct), branch + "-direct").winner).not.toBe(
        "runner",
      );
      const tooLate = structuredClone(s);
      tooLate.runner.clicks--;
      expect(
        buildAiDecisionInput(tooLate, "runner", {
          ownDeckSnapshot: d.input.ownDeckSnapshot!,
        }).legalActions.some((a) => a.runnerAgendaSubtypePreparationQuote),
      ).toBe(false);
      const hidden = structuredClone(s);
      Object.assign(hidden.cardInstances[tax]!, {
        faceup: false,
        rezzed: false,
      });
      expect(
        buildAiDecisionInput(hidden, "runner", {
          ownDeckSnapshot: d.input.ownDeckSnapshot!,
        }).legalActions.some((a) => a.runnerAgendaSubtypePreparationQuote),
      ).toBe(false);
    }
  },
);
