import { readFileSync } from "node:fs";
import { beforeAll, expect, it } from "vitest";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { evaluateRunnerHandDevelopment } from "./hand-development-evaluation";
import { runnerLastClickInstallPreservesHandBuffer } from "./last-click-install-admission";

function fixture() {
  const { input }: { input: AiDecisionInputWithDeckCapabilities } = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-deep633-last-click-payoff-hand-floor-d53.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  if (!input.ownDeckCapabilities || !input.ownRunnerStrategicIntent)
    throw Error(
      "The checkpoint must include the runner deck and strategic intent",
    );
  const evaluation = evaluateRunnerHandDevelopment({
    input,
    deckCapabilities: input.ownDeckCapabilities,
    strategicIntent: input.ownRunnerStrategicIntent,
  }).find((entry) => entry.definitionId === 341)!;
  const install = evaluation.persistentInstallEvaluation!;
  const action = input.legalActions.find(
    (a) => a.actionId === install.actionId,
  )!;
  const [candidate] = buildActionSemanticCandidates({
    legalActions: [action],
    observerSide: "runner",
    stateVersion: input.playerView.stateVersion,
  });
  expect(input.playerView.own.clicks).toBe(1);
  expect(input.playerView.own.gripOrHq).toHaveLength(2);
  expect(install.handAfterInstall).toBe(1);
  expect(candidate).toMatchObject({
    semanticActionType: "install.card",
    costProfile: { clickCost: 1 },
  });
  return { input, candidate: candidate!, evaluation, install };
}

let bound: ReturnType<typeof fixture>;
beforeAll(() => {
  bound = fixture();
});

it("allows the last click exactly at the one-card floor and blocks it one card below the floor", () => {
  const { input, candidate, evaluation } = bound;
  expect(
    runnerLastClickInstallPreservesHandBuffer(input, candidate, evaluation, 1),
  ).toBe(true);
  expect(
    runnerLastClickInstallPreservesHandBuffer(input, candidate, evaluation, 2),
  ).toBe(false);
});

it("does not require a last-click quote when another click remains", () => {
  const { input, candidate } = bound;
  const earlier = {
    ...input,
    playerView: {
      ...input.playerView,
      own: { ...input.playerView.own, clicks: 2 },
    },
  };
  expect(
    runnerLastClickInstallPreservesHandBuffer(earlier, candidate, undefined, 2),
  ).toBe(true);
});

it.each([undefined, -1, 0.5])(
  "rejects an invalid click cost of %s before deciding whether this is the last click",
  (clickCost) => {
    const { input, candidate, evaluation } = bound;
    const changed = { ...candidate, costProfile: { ...candidate.costProfile } };
    if (clickCost === undefined) delete changed.costProfile.clickCost;
    else changed.costProfile.clickCost = clickCost;
    expect(
      runnerLastClickInstallPreservesHandBuffer(input, changed, evaluation, 1),
    ).toBe(false);
  },
);

it.each([
  "missing quote",
  "other action",
  "negative hand",
  "unknown hand",
  "fractional hand",
])(
  "rejects a last-click projection with %s even if the buffer would otherwise allow it",
  (fault) => {
    const { input, candidate, evaluation, install } = bound;
    const changed = {
      ...evaluation,
      persistentInstallEvaluation: { ...install },
    };
    if (fault === "other action")
      changed.persistentInstallEvaluation.actionId = "another-action";
    if (fault === "negative hand")
      changed.persistentInstallEvaluation.handAfterInstall = -1;
    if (fault === "unknown hand")
      changed.persistentInstallEvaluation.handAfterInstall = Number.NaN;
    if (fault === "fractional hand")
      changed.persistentInstallEvaluation.handAfterInstall = 1.5;
    expect(
      runnerLastClickInstallPreservesHandBuffer(
        input,
        candidate,
        fault === "missing quote" ? undefined : changed,
        1,
      ),
    ).toBe(false);
  },
);
