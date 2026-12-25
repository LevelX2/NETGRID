import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  ARASAKA,
  ARASAKA_BREAKERS,
  ARASAKA_WALL,
  arasakaRun,
  arasakaWinningRunFixture,
  corpTrashArasakaFixture,
} from "../../../../../tests/cards/arasaka-license/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { publicInstallationOf } from "../../../../engine/src/game/state/public-installation";

function native(s: GameState, branch: string) {
  const side = s.activeSide;
  const cards =
    side === "runner"
      ? [
          ...DEMO_DECKS.demo_runner_001.cards,
          { id: ARASAKA, quantity: 2 },
          ...[...ARASAKA_BREAKERS, 222].map((id) => ({ id, quantity: 1 })),
        ]
      : [
          ...DEMO_DECKS.demo_corp_001.cards,
          ...[ARASAKA_WALL, 491, 588].map((id) => ({ id, quantity: 1 })),
        ];
  const input = buildAiDecisionInput(s, side, {
    profileId: `arasaka-${branch}-${side}`,
    difficulty: "hard",
    ownDeckSnapshot: {
      side,
      deckSnapshotId: `arasaka-${side}`,
      cards: [
        ...new Map(
          cards.map(({ id, quantity }) => [id, { cardId: id, quantity }]),
        ).values(),
      ],
    },
  });
  const result = chooseAiAction(input);
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return {
    input,
    result,
    action: input.legalActions.find((a) => a.actionId === result.actionId)!,
  };
}
function play(
  s: GameState,
  action: LegalAction,
  branch: string,
  selectedChoices?: ReturnType<typeof native>["result"]["selectedChoices"],
) {
  const out = applyAction(s, {
    matchId: s.matchId,
    side: s.activeSide,
    actionId: action.actionId,
    clientKnownStateVersion: s.stateVersion,
    idempotencyKey: `arasaka-${branch}-${s.stateVersion}-${action.actionId}`,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!out.ok) throw Error(out.error.message);
  return out.state;
}
function continueNative(s: GameState, branch: string) {
  for (let i = 0; i < 14 && !s.winner && (s.run || s.pendingChoice); i++) {
    const d = native(s, branch);
    s = play(s, d.action, branch, d.result.selectedChoices);
  }
  return s;
}

it.each(["delta", "base"] as const)(
  "uses the real %s activation only when it opens the winning access",
  (mode) => {
    const f = arasakaWinningRunFixture(mode);
    const d = native(f.state, mode);
    const real = arasakaRun(
      f.state,
      f.source,
      mode === "base" ? "wall" : undefined,
      f.target,
    )!;
    const alt =
      mode === "base"
        ? arasakaRun(f.state, f.source, "code_gate", f.target)!
        : d.input.legalActions.find(
            (a) => a.type === "start_run" && a.payload?.serverId === f.target,
          )!;
    const routes = evaluateRunnerRunTargets({ input: d.input });
    expect(
      routes.find((r) => r.actionId === real.actionId)?.routeQuote
        ?.reachability,
    ).toBe("guaranteed_access");
    expect(
      routes.find((r) => r.actionId === alt.actionId)?.routeQuote?.reachability,
    ).not.toBe("guaranteed_access");
    expect(d.action.actionId).toBe(real.actionId);
    const result = continueNative(
      play(f.state, d.action, mode, d.result.selectedChoices),
      mode,
    );
    expect(result.winner).toBe("runner");
    expect(result.runner.scoreArea).toContain(f.agenda);
    const other = continueNative(
      play(f.state, alt, `other-${mode}`),
      `other-${mode}`,
    );
    expect(other.runner.scoreArea).not.toContain(f.agenda);
    expect(
      replayEvents(f.state, result.eventLog.slice(f.state.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(result) });
  },
);

it("after a real Korp trash, picks two actually installed icebreakers, not an unrelated program", () => {
  const f = corpTrashArasakaFixture("arasaka-native-corp-trash");
  const before = native(f.corp, "corp-start");
  const publicSource = publicInstallationOf(f.corp, f.source);
  const pay = before.input.legalActions.find(
    (a) =>
      a.type === "trash_resource" &&
      (a.payload?.resourceId === publicSource || a.payload?.cardId === publicSource),
  )!;
  expect(pay).toBeDefined();
  expect(JSON.stringify(pay)).not.toContain(f.source);
  expect(before.action.actionId).toBe(pay.actionId);
  const state = play(
    f.corp,
    before.action,
    "corp-pay",
    before.result.selectedChoices,
  );
  expect(state.runner.heap).toContain(f.source);
  const pick = native(state, "corp-pick");
  expect(pick.action.type).toBe("resolve_choice");
  const selected = pick.result.selectedChoices?.selectedOptionIds;
  expect(Array.isArray(selected)).toBe(true);
  const option = state.pendingChoice?.options.find(
    (o) => Array.isArray(selected) && o.id === selected[0],
  );
  const visibleOption = pick.input.playerView.pendingChoice?.options.find((o) =>
    Array.isArray(selected) && o.id === selected[0],
  );
  const ids = String(option?.value).split(",");
  expect(String(visibleOption?.value).split(",")).toEqual(ids.map((id) => publicInstallationOf(state, id)));
  expect(ids).toHaveLength(2);
  expect(ids).not.toContain(f.models[3]);
  const accepted = play(
    state,
    pick.action,
    "corp-pick",
    pick.result.selectedChoices,
  );
  const decline = play(state, pick.action, "corp-decline", {
    choiceId: state.pendingChoice!.choiceId,
    selectedOptionIds: ["decline"],
  });
  expect(accepted.runner.heap).toEqual(expect.arrayContaining(ids));
  expect(accepted.runner.rig.programs.length).toBe(
    decline.runner.rig.programs.length - 2,
  );
  expect(accepted.corp.credits).toBe(decline.corp.credits);
  expect(
    replayEvents(f.corp, accepted.eventLog.slice(f.corp.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(accepted) });
});

it.each(["delta", "base"] as const)(
  "native %s begins at the first legal installation before spending any credits",
  (mode) => {
    const f = arasakaWinningRunFixture(mode, true);
    expect(f.state.runner.grip).toContain(f.source);
    const branch = `grip-${mode}`;
    const decision = native(f.state, branch);
    const install = decision.input.legalActions.find(
      (a) => a.type === "install_card" && a.source === f.source,
    )!;
    expect(install.runnerProtectedRunInstallationQuote).toMatchObject({
      sourceCardInstanceId: f.source,
      targetServerId: f.target,
      installCredits: 5,
      creditsAfterVictory: 0,
    });
    expect(decision.action.actionId).toBe(install.actionId);
    const paid = play(
      f.state,
      decision.action,
      branch,
      decision.result.selectedChoices,
    );
    expect(paid.runner.credits).toBe(2);
    const start = native(paid, branch);
    expect(start.action.actionId).toBe(
      arasakaRun(paid, f.source, mode === "base" ? "wall" : undefined, f.target)
        ?.actionId,
    );
    const end = continueNative(
      play(paid, start.action, branch, start.result.selectedChoices),
      branch,
    );
    expect(end.winner).toBe("runner");
    expect(end.runner.credits).toBe(0);
    expect(
      replayEvents(f.state, end.eventLog.slice(f.state.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(end) });
    const ordinary = decision.input.legalActions.find(
      (a) => a.type === "start_run" && a.payload?.serverId === f.target,
    )!;
    const counter = continueNative(
      play(f.state, ordinary, `plain-${branch}`),
      `plain-${branch}`,
    );
    expect(counter.runner.scoreArea).not.toContain(f.agenda);
    const contender = decision.result.decisionDebug?.actionAlternatives?.find(
      (alternative) => !alternative.selected && !alternative.excluded,
    );
    const runnerUp = decision.input.legalActions.find(
      (a) => a.actionId === contender?.actionId,
    );
    expect(runnerUp).toBeDefined();
    const second = continueNative(
      play(f.state, runnerUp!, `runner-up-${branch}`),
      `runner-up-${branch}`,
    );
    expect(second.runner.scoreArea).not.toContain(f.agenda);
    expect(second.winner).not.toBe("runner");
    const short = structuredClone(f.state);
    short.runner.credits = 6;
    expect(
      native(short, `short-${mode}`).input.legalActions.find(
        (a) => a.type === "install_card" && a.source === f.source,
      )?.runnerProtectedRunInstallationQuote,
    ).toBeUndefined();
  },
);
