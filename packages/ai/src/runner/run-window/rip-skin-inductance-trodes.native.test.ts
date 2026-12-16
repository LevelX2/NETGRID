import {
  applyAction,
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import { trodesScoringFixture } from "../../../../../tests/cards/skin-inductance-trodes/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

function native(state: GameState, branch: string) {
  const side = state.activeSide;
  const cards =
    side === "runner"
      ? [
          ...DEMO_DECKS.demo_runner_001.cards,
          { id: 1279, quantity: 1 },
          { id: 286, quantity: 1 },
        ]
      : [
          ...DEMO_DECKS.demo_corp_001.cards,
          ...[588, 11, 456, 1218, 491].map((id) => ({ id, quantity: 1 })),
        ];
  const input = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    profileId: `trodes-${branch}-${side}`,
    ownDeckSnapshot: {
      side,
      deckSnapshotId: `trodes-${side}`,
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
  state: GameState,
  a: LegalAction,
  branch: string,
  selectedChoices?: ReturnType<typeof native>["result"]["selectedChoices"],
) {
  const out = applyAction(state, {
    matchId: state.matchId,
    side: state.activeSide,
    actionId: a.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `trodes-${branch}-${state.stateVersion}-${a.actionId}`,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!out.ok) throw Error(out.error.message);
  return out.state;
}
function complete(state: GameState, branch: string) {
  for (let i = 0; state.run && !state.winner && i < 12; i++) {
    const d = native(state, branch);
    state = play(state, d.action, branch, d.result.selectedChoices);
  }
  return state;
}
it.each([true, false])(
  "compares actual protected and ordinary scoring runs (AP: %s)",
  (ap) => {
    const f = trodesScoringFixture(ap);
    const d = native(f.state, ap ? "protected" : "ordinary");
    const hardware = d.input.legalActions.find(
      (a) => a.source === f.source && a.payload?.serverId === f.target,
    )!;
    const normal = d.input.legalActions.find(
      (a) => a.type === "start_run" && a.payload?.serverId === f.target,
    )!;
    const targets = evaluateRunnerRunTargets({ input: d.input });
    expect(
      targets.find((t) => t.actionId === hardware.actionId)?.routeQuote
        ?.reachability,
    ).toBe(ap ? "guaranteed_access" : "no_access");
    expect(
      targets.find((t) => t.actionId === normal.actionId)?.routeQuote
        ?.reachability,
    ).toBe(ap ? "no_access" : "guaranteed_access");
    expect(d.action.actionId).toBe((ap ? hardware : normal).actionId);
    const winner = complete(
      play(f.state, d.action, `chosen-${ap}`, d.result.selectedChoices),
      `chosen-${ap}`,
    );
    expect(winner.runner.scoreArea).toContain(f.agenda);
    expect(winner.winner).toBe("runner");
    const alternative = complete(
      play(f.state, ap ? normal : hardware, `alternate-${ap}`),
      `alternate-${ap}`,
    );
    expect(alternative.runner.scoreArea).not.toContain(f.agenda);
    const replay = replayEvents(
      f.state,
      winner.eventLog.slice(f.state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(winner));
  },
);

it("checks the printed installation from a native pre-spend turn, not just an already-installed rig", () => {
  const f = trodesScoringFixture(true);
  const seed = f.state;
  seed.runner.rig.hardware = seed.runner.rig.hardware.filter(
    (id) => id !== f.source,
  );
  seed.runner.grip.push(f.source);
  Object.assign(seed.cardInstances[f.source]!, {
    zone: { side: "runner", zone: "grip" },
    faceup: false,
    rezzed: false,
  });
  seed.runner.clicks = 2;
  seed.runner.credits = 4;
  const d = native(seed, "before-install");
  const installation = d.input.legalActions.find(
    (a) => a.type === "install_card" && a.source === f.source,
  )!;
  expect(installation.runnerProtectedRunInstallationQuote).toMatchObject({
    targetServerId: f.target,
    installCredits: 1,
    creditsAfterVictory: 3,
  });
  expect(d.action.actionId).toBe(installation.actionId);
  expect(
    JSON.stringify(buildMatchPlayerOffer(getPlayerView(seed, "runner"))),
  ).not.toContain("runnerProtectedRunInstallationQuote");
  const installed = play(
    seed,
    d.action,
    "before-install",
    d.result.selectedChoices,
  );
  expect(installed.runner.clicks).toBe(1);
  expect(installed.runner.credits).toBe(3);
  const next = native(installed, "post-install");
  expect(next.action).toMatchObject({
    type: "activated_card_ability",
    source: f.source,
    payload: { serverId: f.target },
  });
  const finished = complete(
    play(installed, next.action, "post-install", next.result.selectedChoices),
    "post-install",
  );
  expect(finished.winner).toBe("runner");
  expect(finished.runner.scoreArea).toContain(f.agenda);
  const replay = replayEvents(
    seed,
    finished.eventLog.slice(seed.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(finished));

  const contender = d.result.decisionDebug?.actionAlternatives?.find(
    (x) => !x.selected && !x.excluded,
  );
  expect(contender).toBeDefined();
  const second = d.input.legalActions.find(
    (a) => a.actionId === contender?.actionId,
  )!;
  const alternative = complete(
    play(seed, second, "setup-top-alternative"),
    "setup-top-alternative",
  );
  expect(alternative.runner.scoreArea).not.toContain(f.agenda);
  expect(alternative.winner).not.toBe("runner");

  const hidden = structuredClone(seed);
  hidden.cardInstances[f.agenda]!.faceup = false;
  const short = structuredClone(seed);
  short.runner.clicks = 1;
  for (const blocked of [hidden, short])
    expect(
      getLegalActions(blocked, "runner").find(
        (a) => a.type === "install_card" && a.source === f.source,
      )?.runnerProtectedRunInstallationQuote,
    ).toBeUndefined();
});
