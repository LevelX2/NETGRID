import { printedRez } from "../../test-fixtures/printed-card.test-support";
import { afterEach, expect, it } from "vitest";
import {
  buildMatchPlayerOffer,
  getPlayerView,
  hashState,
  validateGameState,
} from "@netgrid/engine";
import { chooseAiAction } from "../../index";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import {
  hqUpgradeActivationSignals,
  selectedHqUpgradeChoice,
} from "./hq-upgrade-install";
import {
  fixture,
  activation,
  apply,
  offered,
  nativeInput,
  assertReplay,
} from "../../../../../tests/maintenance-window/assembly-yard-seven/fixture";
import { trimRd } from "../../../../../tests/maintenance-window/shift-planner/fixture";
import {
  moveCorpCardToHq,
  putCorpRootInRemote,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";

afterEach(resetResidentPlanPortfolioMemory);
function fort(state: Parameters<typeof nativeInput>[0], cardId: string) {
  const zone = state.cardInstances[cardId]!.zone;
  if (zone.zone !== "serverRoot")
    throw Error("Expected a native root installation");
  return zone.serverId;
}
it("declines the optional second installation when it only replaces an equally functional region", () => {
  const f = fixture([652, 652]);
  const agenda = putCorpRootInRemote(f.state, 588);
  const serverId = fort(f.state, agenda);
  const donor = putCorpIceOnServer(f.state, "hq", 589);
  Object.assign(f.state.cardInstances[donor]!, { rezzed: true, faceup: true });
  let state = apply(f.state, activation(f.state, f.source));
  let input = nativeInput(state, "corp"),
    decision = chooseAiAction(input);
  state = apply(
    state,
    offered(state, "corp", (a) => a.actionId === decision.actionId),
    decision.selectedChoices,
  );
  const firstInstalled = f.targets.filter(
    (id) => state.cardInstances[id]!.zone.zone === "serverRoot",
  );
  expect(firstInstalled).toHaveLength(1);
  const installed = firstInstalled[0]!;
  const remaining = f.targets.find((id) => id !== installed)!;
  expect(fort(state, installed)).toBe(serverId);
  expect(state.corp.hq).toContain(remaining);
  expect(state.pendingChoice?.minSelections).toBe(0);
  expect(
    state.pendingChoice!.options.every(
      (o) =>
        o.metadata?.secondaryAmount === 1 &&
        o.metadata?.targetServerId === serverId,
    ),
  ).toBe(true);
  input = nativeInput(state, "corp");
  decision = chooseAiAction(input);
  expect(decision.selectedChoices?.selectedOptionIds).toEqual([]);
  state = apply(
    state,
    offered(state, "corp", (a) => a.actionId === decision.actionId),
    decision.selectedChoices,
  );
  expect(
    f.targets.filter(
      (id) => state.cardInstances[id]!.zone.zone === "serverRoot",
    ),
  ).toEqual([installed]);
  expect(state.corp.servers.find((server) => server.id === serverId)!.root).toContain(installed);
  expect(state.corp.hq).toContain(remaining);
  expect(state.corp.credits).toBe(20 - printedRez(652));
  assertReplay(f.state, state);
});
function semantics(input: ReturnType<typeof nativeInput>) {
  return buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
}
it.each([
  { replacement: false, remaining: 3 },
  { replacement: true, remaining: 3 },
  { replacement: true, remaining: 4 },
])(
  "rejects an unsafe complete bundle through the actual mandatory draw, replacement=$replacement R&D=$remaining",
  ({ replacement, remaining }) => {
    const f = fixture([652], replacement);
    trimRd(f.state, remaining);
    f.state.purgeableRunnerVirusCounters = { corp: { skivviss: 2 } };
    f.state.corp.clicks = 1;
    expect(validateGameState(f.state).ok).toBe(true);
    const input = nativeInput(f.state, "corp"),
      action = activation(f.state, f.source),
      before = hashState(f.state);
    expect(action.corpDrawHorizonQuote).toMatchObject({
      complete: true,
      grossDrawCountMaximum: replacement ? 2 : 1,
      netDeckConsumptionMaximum: 1,
      mandatoryBaseDrawCountMaximum: 3,
      mandatoryGrossDrawCountMaximum: replacement ? 4 : 3,
      mandatoryVirusDrawCountMaximum: 2,
    });
    expect(hqUpgradeActivationSignals(input, semantics(input))).toEqual([]);
    const decision = chooseAiAction(input);
    expect(hashState(f.state)).toBe(before);
    expect(decision.actionId).not.toBe(action.actionId);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    let state = apply(
      f.state,
      offered(f.state, "corp", (a) => a.actionId === decision.actionId),
      decision.selectedChoices,
    );
    for (let n = 0; n < 4 && state.activeSide === "corp"; n++) {
      const forgo = nativeInput(state, "corp").legalActions.find(
        (a) => a.type === "forgo_action",
      );
      if (!forgo) break;
      state = apply(state, forgo);
    }
    if (state.activeSide === "corp") state = toRunnerTurnFromCorpMain(state);
    state = apply(
      state,
      offered(state, "runner", (a) => a.type === "end_turn"),
    );
    state = apply(
      state,
      offered(state, "corp", (a) => a.type === "mandatory_draw"),
    );
    if (state.pendingChoice) {
      const c = state.pendingChoice;
      state = apply(
        state,
        offered(state, "corp", (a) => a.type === "resolve_choice"),
        { choiceId: c.choiceId, selectedOptionIds: [c.options[0]!.id] },
      );
    }
    expect(state.winner).toBeNull();
    assertReplay(f.state, state);
  },
);
it.each([false, true])(
  "admits the same bundle at the funded draw-reserve boundary, replacement: %s",
  (replacement) => {
    const f = fixture([652], replacement);
    trimRd(f.state, replacement ? 5 : 4);
    f.state.purgeableRunnerVirusCounters = { corp: { skivviss: 2 } };
    const input = nativeInput(f.state, "corp");
    expect(hqUpgradeActivationSignals(input, semantics(input))).toHaveLength(1);
    const numbered = JSON.stringify(
      buildMatchPlayerOffer(getPlayerView(f.state, "corp")),
    );
    expect(numbered).not.toContain("corpDrawHorizonQuote");
    expect(JSON.stringify(getPlayerView(f.state, "runner"))).not.toContain(
      "corpDrawHorizonQuote",
    );
    let state = resolveCorpChoices(
      apply(f.state, activation(f.state, f.source)),
    );
    expect(state.corp.rd).toHaveLength(replacement ? 4 : 3);
    state = toRunnerTurnFromCorpMain(state);
    state = apply(
      state,
      offered(state, "runner", (a) => a.type === "end_turn"),
    );
    state = apply(
      state,
      offered(state, "corp", (a) => a.type === "mandatory_draw"),
    );
    state = resolveCorpChoices(state);
    expect(state.winner).toBeNull();
    expect(state.corp.rd).toHaveLength(replacement ? 1 : 0);
    assertReplay(f.state, state);
  },
);
it("diagnoses a missing mandatory Engine quote before authorizing a compound draw", () => {
  const f = fixture([652]);
  const input = nativeInput(f.state, "corp");
  const action = input.legalActions.find(
    (a) => a.type === "activated_card_ability" && a.source === f.source,
  )!;
  delete action.corpDrawHorizonQuote;
  expect(() => hqUpgradeActivationSignals(input, semantics(input))).toThrow(
    "engine_quote_contract_failed",
  );
});

function resolveCorpChoices(state: Parameters<typeof nativeInput>[0]) {
  for (let n = 0; n < 6 && state.pendingChoice; n++) {
    const decision = chooseAiAction(nativeInput(state, "corp"));
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    state = apply(
      state,
      offered(state, "corp", (a) => a.actionId === decision.actionId),
      decision.selectedChoices,
    );
  }
  expect(state.pendingChoice).toBeUndefined();
  return state;
}
it.each(["remote", "hq"] as const)(
  "uses Defense's functional movement preparation for the actual %s agenda fort",
  (target) => {
    const f = fixture([652]);
    let serverId = "hq";
    if (target === "remote") {
      const agenda = putCorpRootInRemote(f.state, 588);
      serverId = fort(f.state, agenda);
    } else moveCorpCardToHq(f.state, 588);
    const donorServer = target === "remote" ? "hq" : fort(f.state, f.source);
    const donor = putCorpIceOnServer(f.state, donorServer, 589);
    Object.assign(f.state.cardInstances[donor]!, {
      rezzed: true,
      faceup: true,
    });
    let state = apply(f.state, activation(f.state, f.source));
    const input = nativeInput(state, "corp"),
      decision = chooseAiAction(input);
    const option = input.playerView.pendingChoice!.options.find(
      (o) =>
        o.id === (decision.selectedChoices!.selectedOptionIds as string[])[0],
    )!;
    expect(option.metadata?.targetServerId).toBe(serverId);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(
      action.corpRootInstallOptionQuotes?.some(
        (q) => q.optionId === option.id && q.kind === "run_start_ice_move",
      ),
    ).toBe(true);
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.hand_and_agenda_management");
    const changed = structuredClone(action);
    changed.corpRootInstallOptionQuotes![0]!.stateVersion--;
    expect(() => selectedHqUpgradeChoice(input, changed, portfolio)).toThrow();
    expect(
      JSON.stringify(buildMatchPlayerOffer(getPlayerView(state, "corp"))),
    ).not.toContain("corpRootInstallOptionQuotes");
    state = apply(state, action, decision.selectedChoices);
    state = toRunnerTurnFromCorpMain(state);
    state = apply(
      state,
      offered(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === serverId,
      ),
    );
    const defense = chooseAiAction(nativeInput(state, "corp"));
    expect(
      defense.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.defend_servers");
    state = apply(
      state,
      offered(state, "corp", (a) => a.actionId === defense.actionId),
      defense.selectedChoices,
    );
    expect(state.corp.servers.find((s) => s.id === serverId)!.ice).toContain(
      donor,
    );
    assertReplay(f.state, state);
  },
);
