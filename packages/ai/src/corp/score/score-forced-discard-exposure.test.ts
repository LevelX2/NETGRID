import { describe, expect, it } from "vitest";
import { visibleRunnerNextTurnPreparationCreditGain } from "@netgrid/engine";
import type { LegalAction } from "@netgrid/shared";
import capture from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta734-forced-agenda-discard.json";
import replacement from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta926-g8-forced-replacement.json";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { corpVisibleBoardCompanion } from "../../evaluation/decision-checkpoints/corp-visible-board-companion.test-support";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { assessBestFundedCorpScoreProtection } from "../../runtime/corp-funded-score-protection";
import { visibleRunnerHeapBreakerPreparations } from "../../runtime/corp-public-heap-breaker-preparation";
import { corpScorelineFeasibilityForDecisionInput } from "../../runtime/corp-scoreline-feasibility";
import { requireVisibleAgendaPoints } from "../../runtime/visible-agenda-facts";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { corpForcedAgendaDiscardHasSaferTerminalAlternative } from "./score-flood-exposure";
import { scoreProjectForCandidate } from "./score-project-signals";

type BoardOptions = Parameters<typeof corpVisibleBoardCompanion>[1];

function checkpoint(options?: BoardOptions, agendaId?: string) {
  const { input } = corpVisibleBoardCompanion(
    capture.input as unknown as AiDecisionInputWithDeckCapabilities,
    options,
  );
  expect(input.playerView.own.gripOrHq).toHaveLength(
    input.playerView.own.maxHandSize + 1,
  );
  expect(input.playerView.own.gripOrHq.every((c) => c.type === "agenda")).toBe(
    true,
  );
  const agenda = input.playerView.own.gripOrHq.find((card) =>
    agendaId
      ? card.instanceId === agendaId
      : input.playerView.opponent.agendaPoints +
          requireVisibleAgendaPoints(input, card) >=
        input.playerView.agendaPointsToWin,
  )!;
  expect(agenda).toBeDefined();
  const install = input.legalActions.find(
    (action) =>
      action.type === "install_card" &&
      action.source === agenda.instanceId &&
      action.payload?.serverId === "new_remote",
  )!;
  expect(install).toBeDefined();
  return { input, install, agenda };
}

function project(
  input: AiDecisionInputWithDeckCapabilities,
  action: LegalAction,
) {
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  const candidate = candidates.find(
    (entry) => entry.actionId === action.actionId,
  )!;
  expect(candidate).toBeDefined();
  return scoreProjectForCandidate(
    input,
    candidate,
    corpScorelineFeasibilityForDecisionInput(input),
    undefined,
    false,
    false,
  )[0];
}

function centralProtection(input: AiDecisionInputWithDeckCapabilities) {
  const view = input.playerView;
  const runnerRunOnlyCredits = view.runnerNextRunBadPublicityCredits;
  return ["hq", "rd"].map((serverId) => {
    const server = view.servers.find((s) => s.id === serverId)!;
    const assessment = assessBestFundedCorpScoreProtection({
      serverIce: server.ice,
      serverRoot: server.root,
      runnerRig: view.opponent.rig!,
      runnerSetAside: view.specialZones?.setAside ?? [],
      runnerPublicPreparedBreakers: visibleRunnerHeapBreakerPreparations(input),
      runnerCredits:
        view.opponent.credits +
        visibleRunnerNextTurnPreparationCreditGain(
          view.opponent.rig!,
          view.runnerNextTurnCreditClicks!,
        ),
      ...(runnerRunOnlyCredits === undefined ? {} : { runnerRunOnlyCredits }),
      runnerCreditPoolHorizon: "next_runner_turn",
      targetServerId: server.id,
      observedAtStateVersion: view.stateVersion,
      availableCorpCredits: view.own.credits,
      availableCorpClicks: 0,
      availableCorpAgendaPoints: view.own.agendaPoints,
      scoreReserve: { creditBreakdown: [], hardClickReserve: 0 },
      maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
    });
    if (assessment.knowledge !== "known") throw Error(assessment.unknownReason);
    return assessment;
  });
}

describe("forced agenda discard exposure", () => {
  it("withholds the naked match-winning agenda when the actual discard can stay below matchpoint", () => {
    const { input, install, agenda } = checkpoint();
    const gap =
      input.playerView.agendaPointsToWin -
      input.playerView.opponent.agendaPoints;
    expect(
      input.playerView.own.gripOrHq.some(
        (c) => requireVisibleAgendaPoints(input, c) < gap,
      ),
    ).toBe(true);
    expect(
      corpForcedAgendaDiscardHasSaferTerminalAlternative(input, agenda),
    ).toBe(true);
    expect(project(input, install)).toMatchObject({
      serverId: "new_remote",
      feasible: false,
    });
    const existing = input.legalActions.find(
      (action) =>
        action.type === "install_card" &&
        action.source === agenda.instanceId &&
        input.playerView.servers.some(
          (s) => s.id === action.payload?.serverId && s.root.length === 0,
        ),
    )!;
    expect(existing).toBeDefined();
    expect(project(input, existing)).toMatchObject({
      serverId: existing.payload!.serverId,
      feasible: false,
    });
  });

  it("preserves forced relief if every possible discard already allows an immediate Archives win", () => {
    const positive = checkpoint();
    expect(
      corpForcedAgendaDiscardHasSaferTerminalAlternative(
        positive.input,
        positive.agenda,
      ),
    ).toBe(true);
    const safestDiscard = Math.min(
      ...positive.input.playerView.own.gripOrHq.map((c) =>
        requireVisibleAgendaPoints(positive.input, c),
      ),
    );
    const { input, install, agenda } = checkpoint(
      {
        modify: (state) => {
          state.agendaPointsToWin =
            positive.input.playerView.opponent.agendaPoints + safestDiscard;
        },
      },
      positive.agenda.instanceId,
    );
    expect(
      input.playerView.servers.find((s) => s.id === "archives")!.ice,
    ).toHaveLength(0);
    expect(
      input.playerView.own.gripOrHq.every(
        (c) =>
          input.playerView.opponent.agendaPoints +
            requireVisibleAgendaPoints(input, c) >=
          input.playerView.agendaPointsToWin,
      ),
    ).toBe(true);
    expect(
      corpForcedAgendaDiscardHasSaferTerminalAlternative(input, agenda),
    ).toBe(false);
    expect(project(input, install)).toMatchObject({
      routeAssessment: "corp_forced_agenda_discard_score_attempt",
      feasible: true,
    });
  });

  it("does not spend the same Corp credit on both central defenses", () => {
    const positive = checkpoint();
    expect(
      corpForcedAgendaDiscardHasSaferTerminalAlternative(
        positive.input,
        positive.agenda,
      ),
    ).toBe(true);
    const jointRezCost = centralProtection(positive.input).reduce(
      (sum, quote) => sum + quote.totalSelectedRezCost,
      0,
    );
    const { input, agenda } = checkpoint({
      modify: (state) => {
        state.corp.credits = jointRezCost - 1;
      },
    });
    const defenses = centralProtection(input);
    for (const quote of defenses) {
      expect(quote.protection.runnerAccessSuccessProbability.numerator).toBe(0);
      expect(quote.totalSelectedRezCost).toBeLessThanOrEqual(
        input.playerView.own.credits,
      );
    }
    expect(
      defenses.reduce((sum, quote) => sum + quote.totalSelectedRezCost, 0),
    ).toBeGreaterThan(input.playerView.own.credits);
    expect(
      corpForcedAgendaDiscardHasSaferTerminalAlternative(input, agenda),
    ).toBe(false);
  });

  it("preserves the uncertainty when visible Runner preparation can fund central access", () => {
    const positive = checkpoint();
    expect(
      corpForcedAgendaDiscardHasSaferTerminalAlternative(
        positive.input,
        positive.agenda,
      ),
    ).toBe(true);
    const { input, agenda } = checkpoint({
      modify: (state) => {
        state.runner.credits = 35;
      },
    });
    expect(
      centralProtection(input).some(
        (quote) =>
          quote.protection.runnerAccessSuccessProbability.numerator > 0,
      ),
    ).toBe(true);
    expect(
      corpForcedAgendaDiscardHasSaferTerminalAlternative(input, agenda),
    ).toBe(false);
  });
});

function replacementPosition(options?: BoardOptions) {
  const position = corpVisibleBoardCompanion(
    replacement.input as unknown as AiDecisionInputWithDeckCapabilities,
    options,
  );
  const { input } = position;
  const agenda = input.playerView.own.gripOrHq.reduce((best, card) =>
    requireVisibleAgendaPoints(input, card) >
    requireVisibleAgendaPoints(input, best)
      ? card
      : best,
  );
  const install = input.legalActions.find(
    (action) =>
      action.type === "install_card" &&
      action.source === agenda.instanceId &&
      action.payload?.rootReplacement === "asset_to_agenda",
  )!;
  expect(install).toBeDefined();
  expect(input.playerView.own.gripOrHq).toHaveLength(
    input.playerView.own.maxHandSize + 1,
  );
  expect(
    input.playerView.own.gripOrHq.every(
      (card) =>
        card.type === "agenda" &&
        input.playerView.opponent.agendaPoints +
          requireVisibleAgendaPoints(input, card) >=
          input.playerView.agendaPointsToWin,
    ),
  ).toBe(true);
  return { ...position, install };
}

describe("forced agenda relief into an existing replaceable scoring remote", () => {
  it("recognizes funded access friction behind a legally replaceable asset", () => {
    const { input, install } = replacementPosition();
    const route = project(input, install);
    const baseline = route!.protectionNeed!.baseline;
    expect(baseline.knowledge).toBe("known");
    if (baseline.knowledge !== "known") throw Error(baseline.unknownReason);
    expect(baseline.preservesScoreCreditReserve).toBe(true);
    expect(baseline.protection.runnerAccessSuccessProbability).toEqual({
      numerator: 1,
      denominator: 1,
    });
    const unopposedCredits =
      input.playerView.opponent.credits +
      visibleRunnerNextTurnPreparationCreditGain(
        input.playerView.opponent.rig!,
        input.playerView.runnerNextTurnCreditClicks!,
      );
    expect(
      baseline.protection.runnerCreditsRemainingOnBestAccessPath,
    ).toBeLessThan(unopposedCredits);
    expect(route).toMatchObject({
      serverId: install.payload!.serverId,
      feasible: true,
      routeAssessment: "corp_forced_agenda_discard_score_attempt",
    });
  });

  it("requires a strict existing payment effect before replacing an asset", () => {
    const positive = replacementPosition();
    expect(project(positive.input, positive.install)?.feasible).toBe(true);
    const serverId = positive.install.payload!.serverId;
    const { input, install } = replacementPosition({
      modify: (state) => {
        const server = state.corp.servers.find((s) => s.id === serverId)!;
        expect(server.ice.length).toBeGreaterThan(0);
        for (const id of [...server.ice]) {
          removeFromAllZones(state, id);
          state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
          state.cardInstances[id]!.rezzed = false;
          state.cardInstances[id]!.faceup = true;
          state.corp.archives.push(id);
        }
      },
    });
    expect(
      input.playerView.servers.find((s) => s.id === serverId)!.ice,
    ).toHaveLength(0);
    expect(project(input, install)).toMatchObject({
      serverId,
      feasible: false,
    });
  });
});
