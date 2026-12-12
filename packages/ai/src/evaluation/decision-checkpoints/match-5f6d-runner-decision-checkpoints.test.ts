import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import type { LegalAction } from "@netgrid/shared";
import { applyAction, hashGameState } from "@netgrid/engine";
import { describe, expect, it } from "vitest";

import traceRunBudgetJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-5f6d-01-trace-run-budget.json";
import unwinnableTraceControlJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-5f6d-02-unwinnable-trace-control.json";
import newsgroupD62Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-5f6d-03-newsgroup-dominance-d62.json";
import newsgroupD74Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-5f6d-04-newsgroup-dominance-d74.json";
import newsgroupD75Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-5f6d-05-newsgroup-dominance-d75.json";
import newsgroupD83Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-5f6d-06-newsgroup-dominance-d83.json";
import newsgroupD84Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-5f6d-07-newsgroup-dominance-d84.json";
import stackSearchFirstPickJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-5f6d-08-stack-search-first-pick.json";
import {
  bindHistoricalRunEventCadence,
  publishOpenTraceBid,
} from "./checkpoint-cadence-fixture.test-support";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

const NEWSGROUP_FILTER = 257;
const SHATTERED_REMAINS = 527;
const VISIBLE_TAG_PUNISH_INSTANCE_ID = "corp_30_fixture_1";
const VISIBLE_TAG_PUNISH_DEFINITION_ID = 30;

describe("match 5F6D runner decision checkpoints", () => {
  it("preserves the known remaining run budget across a trace", () => {
    expectCheckpointToPass(fixture(traceRunBudgetJson));
  });
  it("takes Executive Wiretaps first with no spare memory", () => {
    const checkpoint = fixture(stackSearchFirstPickJson);
    expectStackPick(checkpoint, 297);
    checkpoint.expectation = { choice: { selectedDefinitionIdsPrefix: [223] } };
    expect(runAiDecisionCheckpoint(checkpoint)).toMatchObject({
      ok: false,
      code: "behavior_regression",
      message: expect.stringContaining("choice"),
    });
  });

  it.each([
    ["D62", newsgroupD62Json, "draw"],
    ["D74", newsgroupD74Json, "remote-or-income"],
    ["D75", newsgroupD75Json, "remote-or-income"],
    ["D83", newsgroupD83Json, "hq"],
    ["D84", newsgroupD84Json, "hq"],
  ] as const)(
    "checks %s against the one-click Newsgroup and basic credit alternatives",
    (_name, json, goal) => {
      const checkpoint = fixture(json);
      const { input, decision, selectedAction } =
        expectCheckpointToPass(checkpoint);
      const state = checkpoint.engine.testOnlyGameState;
      const source = installedNewsgroup(checkpoint);
      const income = input.legalActions.filter(
        (a) =>
          a.type === "activated_card_ability" &&
          a.source === source &&
          a.payload?.effectKind === "gain_credits",
      );
      const basic = input.legalActions.filter(
        (a) => a.type === "gain_credit" && a.source === "basic_action",
      );
      expect(income).toHaveLength(1);
      expect(basic).toHaveLength(1);
      expect(income[0]!.payload).toMatchObject({
        cardId: source,
        cardImplementationAbilityTiming: "runner_main",
      });
      for (const [offer, amount] of [
        [income[0]!, 2],
        [basic[0]!, 1],
      ] as const) {
        expect(offer.payload).toMatchObject({
          effectKind: "gain_credits",
          gainCreditsAmount: amount,
        });
        const after = spendClick(checkpoint, offer);
        expect(after.runner.credits).toBe(state.runner.credits + amount);
      }
      expect(decision).toMatchObject({
        fallbackUsed: false,
        timeoutUsed: false,
      });
      expect(selectedAction!.actionId).not.toBe(basic[0]!.actionId);
      if (goal === "draw") {
        expect(selectedAction).toMatchObject({
          type: "draw_card",
          source: "basic_action",
          payload: { projectedNetHandDelta: 1 },
        });
        const after = spendClick(checkpoint, selectedAction!);
        expect(after.runner.grip).toHaveLength(state.runner.grip.length + 1);
        return;
      }
      const serverId = goal === "hq" ? "hq" : "r2";
      const runs = input.legalActions.filter(
        (a) =>
          a.type === "start_run" &&
          a.source === "basic_action" &&
          a.payload?.serverId === serverId,
      );
      expect(runs).toHaveLength(1);
      const after = spendClick(checkpoint, runs[0]!);
      expect(after.run?.attackedServerId).toBe(serverId);
      expect(after.runner.credits).toBe(state.runner.credits);
      if (
        goal === "remote-or-income" &&
        selectedAction!.actionId === income[0]!.actionId
      )
        return;
      const { root, executor, action, plan } = expectCurrentPlanBinding(
        input,
        decision!,
        {
          root:
            goal === "hq" ? "runner.pressure_central" : "runner.contest_remote",
          target: { kind: "server", id: serverId },
        },
      );
      expect(executor.instanceId).toBe(root.instanceId);
      expect(action.actionId).toBe(runs[0]!.actionId);
      expect(plan.route).toMatchObject({
        capabilityId:
          goal === "hq" ? "pressure_hq_information" : "contest_remote",
      });
    },
  );

  it("keeps the minimal winning bid under the Trace-Limit model", () => {
    expectCheckpointToPass(
      mutateFixture(unwinnableTraceControlJson, (checkpoint) => {
        publishOpenTraceBid(checkpoint);
      }),
    );
  });

  it("does not take the tag when a visible active punish payoff remains", () => {
    const activeTagPunish = mutateFixture(traceRunBudgetJson, (checkpoint) => {
      const state = checkpoint.engine.testOnlyGameState;
      const archived = state.corp.archives.filter(
        (id) => state.cardInstances[id]!.definitionId === SHATTERED_REMAINS,
      );
      expect(archived).toHaveLength(1);
      const shatteredRemains = archived[0]!;
      state.corp.archives = state.corp.archives.filter(
        (instanceId) => instanceId !== shatteredRemains,
      );
      const remote = state.corp.servers.find((server) => server.id === "r1");
      if (!remote) throw new Error("Expected Remote 1");
      remote.root.push(VISIBLE_TAG_PUNISH_INSTANCE_ID);
      state.cardInstances[VISIBLE_TAG_PUNISH_INSTANCE_ID] = {
        ...state.cardInstances[shatteredRemains]!,
        instanceId: VISIBLE_TAG_PUNISH_INSTANCE_ID,
        definitionId: VISIBLE_TAG_PUNISH_DEFINITION_ID,
        zone: { side: "corp", zone: "serverRoot", serverId: "r1" },
        faceup: true,
        rezzed: true,
      };
      delete state.cardInstances[shatteredRemains];
      const trace = state.trace;
      if (!trace) throw new Error("Expected an active trace");
      state.trace = {
        ...trace,
        traceLimit: 5,
        effectiveTraceLimit: 5,
        corpBidMax: 4,
        corpBid: 2,
        traceValue: 2,
        runnerLink: 0,
      };
      const legacyTrace = state.trace as typeof state.trace & {
        baseTraceStrength?: number;
        traceStrength?: number;
      };
      delete legacyTrace.baseTraceStrength;
      delete legacyTrace.traceStrength;
      const traceStarted = checkpoint.engine.eventPrefix.find(
        (event) => event.publicPayload.traceStarted === true,
      );
      if (!traceStarted) throw new Error("Expected trace-start event");
      traceStarted.publicPayload.traceLimit = 5;
      traceStarted.publicPayload.effectiveTraceLimit = 5;
      traceStarted.publicPayload.corpBidMax = 4;
      delete traceStarted.publicPayload.baseTraceStrength;
      delete traceStarted.publicPayload.traceStrength;
      const corpBidResolved = checkpoint.engine.eventPrefix
        .slice()
        .reverse()
        .find((event) => event.publicPayload.traceStep === "corp_bid");
      if (!corpBidResolved) throw new Error("Expected Corp trace-bid event");
      corpBidResolved.publicPayload.traceLimit = 5;
      corpBidResolved.publicPayload.effectiveTraceLimit = 5;
      corpBidResolved.publicPayload.corpBidMax = 4;
      corpBidResolved.publicPayload.corpBid = 2;
      corpBidResolved.publicPayload.traceValue = 2;
      corpBidResolved.publicPayload.runnerLink = 0;
      corpBidResolved.publicPayload.corpCreditBid = 2;
      delete corpBidResolved.publicPayload.baseTraceStrength;
      delete corpBidResolved.publicPayload.traceStrength;
      publishOpenTraceBid(checkpoint);
      const choice = state.pendingChoice;
      if (!choice || choice.kind !== "bid_amount")
        throw new Error("Expected Runner trace-bid choice");
      choice.prompt = "Runner Link-Bid wählen (Trace 2, Link 0)";
      checkpoint.source.kind = "synthetic_companion";
      checkpoint.source.findingId = "5F6D-C04-VISIBLE-TAG-PUNISH";
      checkpoint.expectation = {
        choice: { mustSelectValues: [2] },
      };
    });

    expectCheckpointToPass(activeTagPunish);
  });

  it("does not invent a Newsgroup action when the card is no longer installed", () => {
    const newsgroup = installedNewsgroup(fixture(newsgroupD62Json));
    const withoutNewsgroup = mutateFixture(newsgroupD62Json, (checkpoint) => {
      const state = checkpoint.engine.testOnlyGameState;
      state.runner.rig.programs = state.runner.rig.programs.filter(
        (instanceId) => instanceId !== newsgroup,
      );
      state.runner.heap.push(newsgroup);
      state.cardInstances[newsgroup] = {
        ...state.cardInstances[newsgroup]!,
        zone: { side: "runner", zone: "heap" },
      };
      checkpoint.source.kind = "synthetic_companion";
      checkpoint.source.findingId = "5F6D-C02-NEWSGROUP-NOT-INSTALLED";
      checkpoint.expectation = {
        forbiddenActions: [
          {
            type: "activated_card_ability",
            sourceDefinitionId: NEWSGROUP_FILTER,
          },
        ],
      };
    });
    const { input } = expectCheckpointToPass(withoutNewsgroup);
    expect(
      input.legalActions.some(
        (a) =>
          a.type === "activated_card_ability" &&
          (a.source === newsgroup || a.payload?.cardId === newsgroup),
      ),
    ).toBe(false);
  });

  it("may take Cloak first when credits and memory make it immediately usable", () => {
    const fundedCloak = mutateFixture(
      stackSearchFirstPickJson,
      (checkpoint) => {
        const state = checkpoint.engine.testOnlyGameState;
        state.runner.credits = 8;
        state.runner.memoryLimit = 5;
        checkpoint.source.kind = "synthetic_companion";
        checkpoint.source.findingId = "5F6D-C03-FUNDED-CLOAK-FIRST";
        checkpoint.expectation = {
          choice: {
            selectedDefinitionIdsPrefix: [223],
          },
        };
      },
    );

    expectStackPick(fundedCloak, 223);
  });
});

function expectStackPick(
  checkpoint: AiDecisionCheckpointV1,
  definitionId: number,
) {
  const result = expectCheckpointToPass(checkpoint);
  const state = checkpoint.engine.testOnlyGameState,
    options = result.input.playerView.pendingChoice!.options;
  expect(options.filter((o) => o.card?.definitionId === 223)).toHaveLength(2);
  expect(options.filter((o) => o.card?.definitionId === 297)).toHaveLength(1);
  const selected = result.decision!.selectedChoices!;
  const ids = selected.selectedOptionIds;
  if (!Array.isArray(ids)) throw Error("Missing stack order");
  const order = ids.map((id) => options.find((o) => o.id === id)?.card);
  expect(order[0]?.definitionId).toBe(definitionId);
  expect(new Set(order.map((c) => c?.instanceId))).toEqual(
    new Set(state.runner.stack.slice(0, 5)),
  );
  const applied = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    clientKnownStateVersion: state.stateVersion,
    actionId: result.selectedAction!.actionId,
    selectedChoices: selected,
  });
  if (!applied.ok) throw Error(applied.error.message);
  expect(applied.state.runner.grip).toEqual([
    ...state.runner.grip,
    order[0]!.instanceId,
  ]);
  expect(applied.state.runner.stack).toEqual([
    ...order.slice(1).map((c) => c!.instanceId),
    ...state.runner.stack.slice(5),
  ]);
}
function installedNewsgroup(checkpoint: AiDecisionCheckpointV1) {
  const state = checkpoint.engine.testOnlyGameState;
  const cards = state.runner.rig.programs.filter(
    (id) => state.cardInstances[id]!.definitionId === NEWSGROUP_FILTER,
  );
  expect(cards).toHaveLength(1);
  return cards[0]!;
}

function spendClick(checkpoint: AiDecisionCheckpointV1, action: LegalAction) {
  const state = structuredClone(checkpoint.engine.testOnlyGameState);
  state.eventLog = structuredClone(checkpoint.engine.eventPrefix);
  expect(action.costs).toEqual([{ clicks: 1 }]);
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  const clicks = state.runner.clicks;
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw new Error(result.error.message);
  expect(result.state.runner.clicks).toBe(clicks - 1);
  return result.state;
}

function fixture(value: unknown): AiDecisionCheckpointV1 {
  return bindHistoricalRunEventCadence(
    structuredClone(value) as AiDecisionCheckpointV1,
    [
      "cp-5f6d-06-newsgroup-dominance-d83",
      "cp-5f6d-07-newsgroup-dominance-d84",
    ],
  );
}

function mutateFixture(
  value: unknown,
  mutation: (fixture: AiDecisionCheckpointV1) => void,
): AiDecisionCheckpointV1 {
  const result = fixture(value);
  mutation(result);
  result.engine.stateHash = hashGameState(result.engine.testOnlyGameState);
  return result;
}

function expectCheckpointToPass(checkpoint: AiDecisionCheckpointV1) {
  const result = runAiDecisionCheckpoint(checkpoint);
  expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
  return result;
}
