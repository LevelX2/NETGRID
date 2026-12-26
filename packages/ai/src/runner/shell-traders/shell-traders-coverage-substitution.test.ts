import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { AiDecisionInput } from "@netgrid/shared";
import { buildAiDecisionInputDto } from "../../input-dto";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { shellCoverageSubstitution } from "./shell-traders-coverage-substitution";
import { buildRunnerShellTradersPipelineSignals } from "./shell-traders-plan-signals";
import { runnerShellTradersActionDispositions } from "./shell-traders-dispositions";

import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
} from "@netgrid/engine";
import { ORIGINALSET_DEFAULT_DECKS } from "@netgrid/shared";
import { toRunnerTurn } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { runnerCoveragePreInstallIncome } from "../rig-coverage/coverage-pre-install-income";
import type { RunnerCoverageGapSignal } from "../../plans/runner-coverage-contracts";

function original() {
  const f = JSON.parse(
    readFileSync(
      new URL(
        "../../runtime/test-fixtures/meta-529-shell-substitution.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const input = {
    ...f.checkpoint.input,
    ...buildAiDecisionInputDto(f.checkpoint.input),
  } as AiDecisionInput;
  const target = input.playerView.specialZones!.setAside.find(
    (c) => c.definitionId === f.gap.handAnswerDefinitionId,
  )!;
  const action = input.legalActions.find(
    (a) =>
      a.payload?.targetCardId === target.instanceId &&
      a.payload.delayedInstallAbility === "remove_shell_counter",
  )!;
  return { input, action, target, gap: f.gap };
}
describe("Shell current coverage development substitution", () => {
  it("substitutes only the admitted P4 install and leaves whole access explicitly unknown", () => {
    const { input, action, gap } = original();
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "runner",
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId: Object.fromEntries(
        [
          ...(input.playerView.own.rig ?? []),
          ...input.playerView.own.gripOrHq,
          ...(input.playerView.specialZones?.setAside ?? []),
        ]
          .filter((c) => c.known && c.definitionId)
          .map((c) => [c.instanceId, c.definitionId!]),
      ),
    });
    const signals = buildRunnerShellTradersPipelineSignals({
      input,
      candidates,
      coverageGaps: [gap],
      handDevelopment: [],
    });
    const signal = signals.find((s) => s.actionIds.includes(action.actionId))!;
    expect(signal).toMatchObject({
      phase: "progress",
      priorityClass: "P4",
      shellCountersBefore: 1,
      replacementAssessment: { status: "not_needed" },
      accessAssessment: { status: "unknown" },
      coverageSubstitution: {
        stateVersion: 423,
        gapId: gap.gapId,
        shellCredits: 1,
      },
    });
    const direct = input.legalActions.find(
      (a) =>
        a.type === "install_card" &&
        a.payload?.runnerProgramTrashBeforeInstall !== true,
    )!;
    const held = {
      ...signal,
      phase: "hold" as const,
      rejectedActions: [
        {
          actionId: direct.actionId,
          evidenceCode: "runner_shell_traders_holds_harmful_completion",
        },
      ],
    };
    const expected = [
      expect.objectContaining({
        actionId: direct.actionId,
        ownerModuleId: "runner.shell_traders_pipeline",
        disposition: "explicitly_nonproductive",
        evidenceCode: "runner_shell_traders_dominates_current_coverage_install",
      }),
    ];
    expect(
      runnerShellTradersActionDispositions([held, ...signals, signal]).filter(
        (entry) => entry.actionId === direct.actionId,
      ),
    ).toEqual(expected);
    expect(
      runnerShellTradersActionDispositions([...signals, signal, held]).filter(
        (entry) => entry.actionId === direct.actionId,
      ),
    ).toEqual(expected);
  });
  it.each([
    "no_install",
    "wrong_definition",
    "old_version",
    "shell_old_version",
    "corrupt_cost",
    "two_counters",
    "memory_sacrifice",
    "no_click_saving",
    "cheaper_install",
    "hosted_install",
    "urgent",
    "same_turn_conversion",
    "upgrade",
    "redundant",
    "unaffordable_shell",
    "foreign_target",
    "wrong_source",
    "wrong_target",
  ])("rejects %s without widening paid access authority", (mode) => {
    const { input, action, target, gap } = original();
    const install = input.legalActions.find(
      (a) =>
        a.type === "install_card" &&
        a.payload?.runnerProgramTrashBeforeInstall !== true,
    )!;
    let freeMemory = 5,
      counters = 1;
    if (mode === "no_install") gap.installActionIds = [];
    if (mode === "wrong_definition") gap.handAnswerDefinitionId = "other";
    if (mode === "old_version") install.expiresAtStateVersion--;
    if (mode === "shell_old_version") action.expiresAtStateVersion--;
    if (mode === "corrupt_cost") action.costs = [{ credits: -1 }];
    if (mode === "two_counters") counters = 2;
    if (mode === "memory_sacrifice") freeMemory = 1;
    if (mode === "no_click_saving") install.costs = [{ credits: 3 }];
    if (mode === "cheaper_install") install.costs = [{ credits: 0, clicks: 1 }];
    if (mode === "hosted_install") install.payload!.hostCardId = "host";
    if (mode === "urgent") gap.priorityClass = "P2";
    if (mode === "same_turn_conversion") gap.sameTurnRunConversion = {};
    if (mode === "upgrade") gap.needKind = "coverage_upgrade";
    if (mode === "redundant")
      input.playerView.own.rig!.push({
        ...target,
        instanceId: "installed-copy",
      });
    if (mode === "unaffordable_shell") input.playerView.own.credits = 0;
    if (mode === "foreign_target") target.owner = "corp";
    if (mode === "wrong_source") action.source = "absent-source";
    if (mode === "wrong_target") action.payload!.targetCardId = "absent-target";
    expect(
      shellCoverageSubstitution(
        input,
        action,
        target,
        gap,
        counters,
        freeMemory,
        2,
      ),
    ).toBeUndefined();
  });
});

it("does not replace a coverage installation while its exact native profitable income head is current", () => {
  const runnerDeck = {
    ...ORIGINALSET_DEFAULT_DECKS.runner,
    cards: [
      { id: 388, quantity: 1 },
      { id: 35, quantity: 2 },
      { id: 320, quantity: 1 },
      { id: 595, quantity: 12 },
    ],
  };
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "shell-income-preparation",
      runnerDeck,
      corpDeck: ORIGINALSET_DEFAULT_DECKS.corp,
    }),
  );
  RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(0)
    .withRunnerResourceInstalled(388)
    .withRunnerCardInGrip(35)
    .withRunnerCardInGrip(320)
    .withRunnerCredits(5)
    .withRunnerClicks(3);
  const prepare = getLegalActions(state, "runner").find(
    (a) =>
      a.payload?.delayedInstallAbility === "set_aside_from_grip" &&
      a.payload.targetCardDefinitionId === 35,
  )!;
  const applied = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: prepare.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  expect(applied.ok).toBe(true);
  if (!applied.ok) throw Error(applied.error.message);
  state = applied.state;
  const preparedId = state.specialZones!.setAside.find(
    (id) => state.cardInstances[id]!.definitionId === 35,
  )!;
  state.cardInstances[preparedId]!.counters = { shell: 1 };
  // Controlled fixture countdown; the prepared copy itself was set aside by its native action.
  const handId = state.runner.stack.find(
    (id) => state.cardInstances[id]!.definitionId === 35,
  )!;
  expect(handId).toBeTruthy();
  state.runner.stack = state.runner.stack.filter((id) => id !== handId);
  state.runner.grip.push(handId);
  state.cardInstances[handId]!.zone = { side: "runner", zone: "grip" };
  const input = buildAiDecisionInput(state, "runner", {
    ownDeckSnapshot: {
      side: "runner",
      deckSnapshotId: "shell-income-preparation",
      cards: runnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "runner",
    stateVersion: state.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  const install = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === handId &&
      !a.payload?.runnerProgramTrashBeforeInstall,
  )!;
  const shell = input.legalActions.find(
    (a) =>
      a.payload?.delayedInstallAbility === "remove_shell_counter" &&
      a.payload.targetCardId === preparedId,
  )!;
  const target = input.playerView.specialZones!.setAside.find(
    (c) => c.instanceId === preparedId,
  )!;
  const income = input.legalActions.find(
    (a) => a.type === "play_event" && a.payload?.gainCreditsAmount === 9,
  )!;
  expect(install && shell && income).toBeTruthy();
  const g: RunnerCoverageGapSignal = {
    gapId: "coverage:breaker_code_gate",
    needKind: "missing_coverage",
    requiredRole: "breaker_code_gate",
    priorityClass: "P4",
    evidenceCode: "controlled_visible_gap",
    deckHasAnswer: true,
    answerInHand: true,
    handAnswerDefinitionId: 35,
    answerInstallCost: 3,
    installActionIds: [install.actionId],
    fundingActionIds: [],
    directSearchActionIds: [],
    searchEngineSetupActionIds: [],
    drawForAnswerActionIds: [],
  };
  const bound = runnerCoveragePreInstallIncome(input, candidates, g, 0);
  expect(bound.preInstallIncome).toMatchObject({
    actionId: income.actionId,
    sourceCardInstanceId: income.source,
    targetCardInstanceId: handId,
    stateVersion: state.stateVersion,
    netLiquidCreditGain: 4,
  });
  const substitute = (gap: RunnerCoverageGapSignal) =>
    shellCoverageSubstitution(input, shell, target, gap, 1, 4, 2);
  expect(substitute(g)?.replacedInstallActionIds).toEqual([install.actionId]);
  expect(substitute(bound)).toBeUndefined();
  // Stale or foreign bindings and a non-current income offer are not authority
  // to veto an otherwise current, fully quoted installation substitution.
  expect(
    substitute({
      ...bound,
      preInstallIncome: {
        ...bound.preInstallIncome!,
        stateVersion: state.stateVersion - 1,
      },
    })?.replacedInstallActionIds,
  ).toEqual([install.actionId]);
  expect(
    substitute({
      ...bound,
      preInstallIncome: {
        ...bound.preInstallIncome!,
        targetCardInstanceId: preparedId,
      },
    })?.replacedInstallActionIds,
  ).toEqual([install.actionId]);
  expect(
    substitute({ ...bound, preparationActionIds: [] })
      ?.replacedInstallActionIds,
  ).toEqual([install.actionId]);
});
