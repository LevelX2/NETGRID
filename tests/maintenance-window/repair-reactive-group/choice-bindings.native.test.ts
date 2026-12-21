import { expect, it } from "vitest";
import { cardSpec as recoverySource } from "../../../packages/cards/src/specs/maintenance-window/mw_c20_cold-storage.card-spec";
import type { AiDecisionInput } from "../../../packages/shared/src/index";
import {
  currentMaintenancePreventionSelection,
  isMaintenancePreventionChoice,
  maintenancePreventionRunWindow,
} from "../../../packages/ai/src/runner/run-window/maintenance-prevention-choice";
import {
  currentCorpHandArchiveChoiceFacts,
  currentCorpHandArchiveChoicePrice,
} from "../../../packages/ai/src/corp/hand-management/hand-archive-choice-facts";
import { boundCurrentStepProjection } from "../../../packages/ai/src/plans/turn-projection";
import { moveRunnerCardToGrip } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { bindTurnPlanChoices } from "../../../packages/ai/src/plans/turn-planning-contracts";
import { candidates, exactHq, input, pairFixture } from "./ai-fixture";
import {
  apply,
  corpFixture,
  encounter,
  fire,
  fixture,
  offer,
  runRemote,
  toRunner,
} from "./fixture";

function prevention() {
  const f = fixture([676]);
  return input(fire(encounter(f)));
}
function recovery() {
  const f = corpFixture([675, 674]);
  exactHq(f.state, []);
  let state = runRemote(toRunner(f.state), f.installed[674]![0]!);
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "trash_accessed_card"),
  );
  return input(state, "corp");
}
it("projects actual paid current choices and a full two-target repair without inventing free credits", () => {
  const runner = prevention(),
    rescue = recovery(),
    pair = pairFixture(),
    crew = input(pair.state);
  const recoveryCost = recoverySource.engine.accessHooks[0]!.cost.credits;
  expect(currentMaintenancePreventionSelection(runner)?.selected.credits).toBe(
    1,
  );
  expect(
    currentCorpHandArchiveChoicePrice(rescue, rescue.legalActions[0]!, [
      "recover",
    ]),
  ).toEqual({ credits: recoveryCost });
  for (const [i, actionId, credits] of [
    [runner, runner.legalActions[0]!.actionId, 1],
    [rescue, rescue.legalActions[0]!.actionId, recoveryCost],
    [crew, pair.action.actionId, 2],
  ] as const) {
    const c = candidates(i).find((c) => c.actionId === actionId)!;
    const invocation =
      i === runner || i === rescue
        ? {
            semanticActionType: c.semanticActionType,
            boundTargets: [],
            boundChoices: bindTurnPlanChoices(i.legalActions[0]!, {
              choiceId: i.playerView.pendingChoice!.choiceId,
              selectedOptionIds: [
                i === runner
                  ? currentMaintenancePreventionSelection(runner)!.selected
                      .option.id
                  : "recover",
              ],
            })!,
            invocationKey: "current-hand-recovery",
          }
        : undefined;
    expect(boundCurrentStepProjection(i, c, invocation)).toMatchObject({
      liquidCreditCost: credits,
      boundaryKind: "engine_continuation",
    });
  }
});
const runnerMutations: Array<[string, (i: AiDecisionInput) => void]> = [
  [
    "stale action",
    (i) => {
      i.legalActions[0]!.expiresAtStateVersion++;
    },
  ],
  [
    "mode index",
    (i) => {
      i.playerView.pendingChoice!.options.find(
        (o) => o.metadata?.preventionSourceIndex !== undefined,
      )!.metadata!.preventionSourceIndex = 100;
    },
  ],
  [
    "mode price",
    (i) => {
      i.playerView.pendingChoice!.options.find(
        (o) => o.metadata?.preventionSourceIndex !== undefined,
      )!.metadata!.creditCost = 49;
    },
  ],
  [
    "maintenance source",
    (i) => {
      i.playerView.pendingChoice!.options.find(
        (o) => o.metadata?.maintenanceSourceCardId,
      )!.metadata!.maintenanceSourceCardId = "foreign";
    },
  ],
  [
    "inactive source",
    (i) => {
      i.playerView.own.rig!.find((c) => c.definitionId === 676)!.maintenance =
        true;
    },
  ],
];
it.each(runnerMutations)(
  "rejects current prevention %s with a structured owner diagnosis",
  (_name, mutate) => {
    const i = prevention();
    mutate(i);
    expect(() => currentMaintenancePreventionSelection(i)).toThrow(
      expect.objectContaining({ code: "window_origin_missing" }),
    );
  },
);
it("keeps ordinary outside-run prevention in its existing owner instead of creating a Run", () => {
  const f = fixture([676], 446, false, [730]);
  const source = moveRunnerCardToGrip(f.state, 730);
  const state = apply(
    f.state,
    offer(
      f.state,
      "runner",
      (action) => action.type === "play_event" && action.source === source,
    ),
  );
  const i = input(state);
  expect(i.playerView.run).toBeUndefined();
  expect(i.playerView.pendingChoice?.source).toBe(
    "v120.event_modification.prevent",
  );
  expect(
    i.playerView.pendingChoice!.options.some(
      (option) => option.runnerPreventionQuote,
    ),
  ).toBe(true);
  expect(
    i.playerView.pendingChoice!.options.every(
      (option) => option.metadata?.maintenanceSourceCardId === undefined,
    ),
  ).toBe(true);
  expect(isMaintenancePreventionChoice(i)).toBe(false);
  expect(currentMaintenancePreventionSelection(i)).toBeUndefined();
  expect(
    maintenancePreventionRunWindow(i, candidates(i), undefined),
  ).toBeUndefined();
});
const corpMutations: Array<[string, (i: AiDecisionInput) => void]> = [
  [
    "source header",
    (i) => {
      i.playerView.pendingChoice!.sourceCardDefinitionId = 674;
    },
  ],
  [
    "target definition",
    (i) => {
      i.playerView.pendingChoice!.options[0]!.metadata!.targetDefinitionId = 675;
    },
  ],
  [
    "cost",
    (i) => {
      i.playerView.pendingChoice!.options[0]!.metadata!.creditCost = 0;
    },
  ],
  [
    "target location",
    (i) => {
      i.playerView.own.heapOrArchives = [];
    },
  ],
];
it.each(corpMutations)(
  "rejects current private recovery %s",
  (_name, mutate) => {
    const i = recovery();
    mutate(i);
    expect(() =>
      currentCorpHandArchiveChoiceFacts(i, i.legalActions[0]!),
    ).toThrow(expect.objectContaining({ code: "window_origin_missing" }));
  },
);
