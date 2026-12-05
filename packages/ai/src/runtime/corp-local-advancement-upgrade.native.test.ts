import { afterEach, expect, it } from "vitest";
import { getLegalActions } from "@netgrid/engine";
import {
  keepOnlyCorpHqCards,
  moveCorpCardCopyToHq,
  putCorpIceOnServer,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../index";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
import {
  fixture,
  apply,
  nativeInput,
} from "../../../../tests/maintenance-window/prefabrication-line/fixture";
import { corpLocalAdvanceSupportPlacement } from "./corp-local-advance-support-placement";

afterEach(resetResidentPlanPortfolioMemory);

it("keeps legal but useless local advancement support out of every HQ-overflow route", () => {
  const { state } = fixture(0);
  const sources = Array.from({ length: 3 }, () =>
    moveCorpCardCopyToHq(state, 722),
  );
  const agendas = Array.from({ length: 3 }, () =>
    moveCorpCardCopyToHq(state, 588),
  );
  keepOnlyCorpHqCards(state, [...sources, ...agendas]);
  state.corp.clicks = 1;
  const input = nativeInput(state, "corp");
  expect(input.playerView.own.gripOrHq.length).toBeGreaterThan(
    input.playerView.own.maxHandSize,
  );
  const centralInstalls = input.legalActions.filter(
    (a) =>
      a.type === "install_card" &&
      sources.includes(a.source) &&
      ["hq", "rd"].includes(String(a.payload?.serverId)),
  );
  expect(centralInstalls).toHaveLength(6);
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  for (const action of centralInstalls) {
    expect(decision.actionId).not.toBe(action.actionId);
    expect(
      decision.decisionDebug?.planFirstDecision?.dispositions,
    ).toContainEqual(
      expect.objectContaining({
        actionId: action.actionId,
        disposition: "explicitly_nonproductive",
        ownerModuleId: "corp.defend_servers",
      }),
    );
  }
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: state.stateVersion,
  });
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  expect(
    portfolio.instances.some(
      (i) => i.instanceId === portfolio.executorInstanceId,
    ),
  ).toBe(true);
  const selected = getLegalActions(state, "corp").find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(apply(state, selected, decision.selectedChoices).stateVersion).toBe(
    state.stateVersion + 1,
  );
});

it("keeps useful same-fort preparation eligible while Score owns the actual agenda install", () => {
  const f = fixture(0);
  const state = f.state;
  const agenda = moveCorpCardCopyToHq(state, 426);
  // Return the installed copy too, so the protected remote has its real free slot.
  const installed = state.corp.servers.find((s) => s.id === "r1")!;
  installed.root = installed.root.filter((id) => id !== f.target);
  if (!state.corp.hq.includes(f.target)) {
    state.corp.hq.push(f.target);
    state.cardInstances[f.target]!.zone = { side: "corp", zone: "hq" };
  }
  const source = moveCorpCardCopyToHq(state, 722);
  keepOnlyCorpHqCards(state, [agenda, source]);
  const ice = putCorpIceOnServer(state, "r1", 635);
  state.cardInstances[ice]!.rezzed = true;
  state.cardInstances[ice]!.faceup = true;
  state.corp.clicks = 1;
  state.corp.credits = 10;
  const input = nativeInput(state, "corp");
  const supportCard = input.playerView.own.gripOrHq.find(
    (c) => c.instanceId === source,
  )!;
  const remote = input.playerView.servers.find((s) => s.id === "r1")!;
  expect(corpLocalAdvanceSupportPlacement(input, supportCard, remote)).toEqual({
    eligibleTargetIds: [agenda],
  });
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toMatchObject({
    type: "install_card",
    source: agenda,
    payload: { serverId: "r1", placement: "root" },
  });
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  const executor = portfolio.instances.find(
    (i) => i.instanceId === portfolio.executorInstanceId,
  )!;
  expect(executor).toMatchObject({ moduleId: "corp.score_agenda" });
  const localSupportInstall = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === source &&
      a.payload?.serverId === "r1",
  )!;
  expect(
    decision.decisionDebug?.planFirstDecision?.dispositions,
  ).not.toContainEqual(
    expect.objectContaining({
      actionId: localSupportInstall.actionId,
      ownerModuleId: "corp.defend_servers",
    }),
  );
  expect(decision.decisionDebug!.planFirstDecision!.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: state.stateVersion,
  });
  const next = apply(state, action, decision.selectedChoices);
  expect(next.cardInstances[agenda]!.zone).toEqual({
    side: "corp",
    zone: "serverRoot",
    serverId: "r1",
  });
});
