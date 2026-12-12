import { planInstanceIdForProposal } from "../../plans/plan-instance";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { withCorpCounterBankReplacementPreparation } from "../../corp/score/score-counter-bank-replacement";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { beforeEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";
function fixture(kind: string) {
  const f = readCompactReplay(
    new URL(
      "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta567-counter-bank-" +
        kind +
        ".json",
      import.meta.url,
    ),
  );

  return f;
}
function installedBank(input: ReturnType<typeof fixture>["input"]) {
  const bank = input.playerView.servers
    .find((s) => s.id === "r1")
    ?.root.find((c) => c.definitionId === 559);
  if (!bank?.counterBankPreparationQuote)
    throw Error("No counter bank quote in r1");
  return bank;
}
function heldAgenda(input: ReturnType<typeof fixture>["input"]) {
  const cards = input.playerView.own.gripOrHq.filter(
    (c) => c.definitionId === 432,
  );
  expect(cards).toHaveLength(1);
  return cards[0]!.instanceId;
}
beforeEach(resetResidentPlanPortfolioMemory);
it.each(["unrezzed-replacement", "rezzed-replacement"])(
  "preserves free counter liquidity before %s under the same agenda parent",
  (kind) => {
    const f = fixture(kind),
      input = f.input;
    input.planningStateIdentity = buildPlanningStateIdentity(input);
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      f.runtime,
    );
    const before = JSON.stringify(input),
      result = chooseAiAction(input);
    expect(JSON.stringify(input)).toBe(before);
    expect(result.fallbackUsed).toBe(false);
    expect(result.timeoutUsed).toBe(false);
    const action = input.legalActions.find(
      (a) => a.actionId === result.actionId,
    );
    if (!action) throw Error("Chosen bank action missing");
    expect(action.type).toBe(
      kind === "unrezzed-replacement" ? "rez_card" : "activated_card_ability",
    );
    expect(action.source).toBe(installedBank(input).instanceId);
    expect(
      action.costs.every(
        (c) => (c.clicks ?? 0) === 0 && (c.credits ?? 0) === 0,
      ),
    ).toBe(true);
    const plan = result.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan!.moduleId).toBe("corp.score_agenda");
    const agenda = heldAgenda(input);
    expect(plan.rootPlanInstanceId).toBe(
      planInstanceIdForProposal({
        moduleId: "corp.score_agenda",
        dedupeKey: `agenda:${agenda}:r1`,
      }),
    );
    expect(plan.route!.actionId).toBe(action.actionId);
    expect(plan.route!.stateVersion).toBe(input.playerView.stateVersion);
    expect(plan.route!.planInstanceId).toBe(plan.leafExecutorInstanceId);
  },
);
it("keeps the actual funded counter transfer preparation", () => {
  const f = fixture("handoff-rez"),
    input = f.input;
  input.planningStateIdentity = buildPlanningStateIdentity(input);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    f.runtime,
  );
  const result = chooseAiAction(input);
  const bank = installedBank(input);
  expect(bank.advancementCounters).toBe(3);
  expect(
    input.legalActions.find((a) => a.actionId === result.actionId),
  ).toMatchObject({
    type: "rez_card",
    source: bank.instanceId,
    payload: { serverId: "r1", cardId: bank.instanceId },
  });
  expect(result.fallbackUsed).toBe(false);
  expect(result.timeoutUsed).toBe(false);
  expect(result.decisionDebug!.planFirstDecision!.selectedPlan!.moduleId).toBe(
    "corp.score_agenda",
  );
});

it.each([
  "current",
  "stale_quote",
  "empty",
  "paid_rez",
  "click_rez",
  "foreign_cost",
  "missing_sacrifice_quote",
  "missing_rez",
  "different_remote",
  "not_admitted",
  "funding_gap",
  "instant_win",
])("bounds replacement preparation: %s", (change) => {
  const input = fixture("unrezzed-replacement").input;
  const agenda = heldAgenda(input);
  const install = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === agenda &&
      a.payload?.serverId === "r1",
  );
  const bank = installedBank(input);
  const rez = input.legalActions.find(
    (a) => a.type === "rez_card" && a.source === bank.instanceId,
  );
  if (!install || !rez || !bank.counterBankPreparationQuote)
    throw Error("Missing agenda installation, bank rez or quote");
  const project: CorpScoreProjectSignal = {
    projectId: "agenda:" + install.source + ":r1",
    agendaInstanceId: install.source,
    agendaPoints: 4,
    serverId: "r1",
    phase: "install_agenda",
    actionIds: [install.actionId],
    feasible: true,
    terminalScore: true,
    sameTurnCloseout: false,
    evidenceCode: "native_admitted_install",
  };
  if (change === "stale_quote")
    bank.counterBankPreparationQuote.expiresAtStateVersion--;
  if (change === "empty")
    bank.counterBankPreparationQuote.advancementCounters =
      bank.advancementCounters = 0;
  if (change === "paid_rez") rez.costs = [{ credits: 1 }];
  if (change === "click_rez") rez.costs = [{ clicks: 1 }];
  if (change === "foreign_cost") {
    // @ts-expect-error Deliberately unknown cost: only free clicks and credits qualify.
    rez.costs = [{ agendaPoints: 1 }];
  }
  if (change === "missing_sacrifice_quote")
    rez.costs = [{ trashInstalledCardId: bank.instanceId }];
  if (change === "missing_rez")
    input.legalActions = input.legalActions.filter(
      (a) => a.actionId !== rez.actionId,
    );
  if (change === "different_remote") project.serverId = "r2";
  if (change === "not_admitted") project.feasible = false;
  if (change === "funding_gap") project.fundingGap = 1;
  if (change === "instant_win") project.sameTurnCloseout = true;
  const buildCandidates = () =>
    buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: input.side,
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId:
        visibleSourceDefinitionsByInstanceId(input.playerView),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    });
  if (change === "missing_sacrifice_quote") {
    expect(buildCandidates).toThrow(
      "installed_card_cost_quote_binding_invalid",
    );
    return;
  }
  const candidates = buildCandidates();
  const before = JSON.stringify([input, project]);
  const result = withCorpCounterBankReplacementPreparation(
    input,
    candidates,
    project,
  );
  expect(JSON.stringify([input, project])).toBe(before);
  if (change === "current") {
    expect(result.projectId).toBe(project.projectId);
    expect(result.actionIds).toEqual([rez.actionId]);
    expect(result.counterBankReplacement?.installActionId).toBe(
      install.actionId,
    );
  } else expect(result).toBe(project);
});
