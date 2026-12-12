import { isRemoteServerId } from "@netgrid/shared";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { bindPublicBoardStealQuoteCompanion } from "../../public-board-steal-quotes.test-support";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  pureEndRunEncounterPayment,
  pureEndRunEncounterEconomics,
} from "../../runner/run-window/run-window-pure-etr-economics";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);

function checkpoint(name: string) {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        `../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-474-${name}.json`,
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
  };
  assertReplayFacts(cp.validation);
  const input = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
  if (!input.playerView.run) bindPublicBoardStealQuoteCompanion(input);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  return input;
}

type Position = ReturnType<typeof checkpoint>;
function installation(input: Position, definitionId: number, credits: number) {
  const cards = input.playerView.own.gripOrHq!.filter(
    (c) => c.definitionId === definitionId,
  );
  expect(cards).toHaveLength(1);
  const offers = input.legalActions.filter(
    (a) =>
      a.type === "install_card" &&
      a.source === cards[0]!.instanceId &&
      !a.payload?.runnerProgramTrashBeforeInstall,
  );
  expect(offers).toHaveLength(1);
  expect(offers[0]).toMatchObject({
    payload: { cardId: cards[0]!.instanceId },
    costs: [{ clicks: 1, credits }],
    expiresAtStateVersion: input.playerView.stateVersion,
  });
  return offers[0]!;
}

function pumpOffers(input: Position) {
  const pumps = input.legalActions.filter((a) => a.type === "pump_breaker");
  expect(pumps).toHaveLength(2);
  function pump(definitionId: number, credits: number) {
    const cards = input.playerView.own.rig!.filter(
      (c) => c.definitionId === definitionId,
    );
    expect(cards).toHaveLength(1);
    const cardId = cards[0]!.instanceId;
    const action = pumps.find((a) => a.source === cardId)!;
    expect(action).toMatchObject({
      costs: [{ credits }],
      payload: {
        breakerId: cardId,
        iceId: input.playerView.run!.encounteredIce!.instanceId,
        pumpStrengthAmount: 1,
      },
    });
    return action;
  }
  return [pump(286, 3), pump(251, 2)] as const;
}

function expectPump(input: Position, actionId: string) {
  const { root, executor, action, plan } = expectCurrentPlanBinding(
    input,
    chooseAiAction(input),
    {
      root: "runner.pressure_central",
      target: { kind: "server", id: "hq" },
      executor: "runner.convert_run_window",
    },
  );
  expect(action.actionId).toBe(actionId);
  expect(executor).toMatchObject({
    parentInstanceId: root.instanceId,
    target: { kind: "window", id: "run:" + input.playerView.run!.runId },
  });
  expect(plan).toMatchObject({
    stateVersion: input.playerView.stateVersion,
    route: { capabilityId: "convert_active_run_window" },
  });
}

describe("pairing 474: exact coverage identity and complete ETR payment", () => {
  it.each(["r9-g1-d142", "r9-g17-d176"])(
    "keeps productive legal installations owned at native %s",
    (name) => {
      const input = checkpoint(name);
      const dwarf = installation(input, 233, 6);
      const decision = chooseAiAction(input);
      const developmentCase = name === "r9-g1-d142";
      const { plan, root, executor, action, portfolio } =
        expectCurrentPlanBinding(
          input,
          decision,
          developmentCase
            ? {
                root: "runner.develop_board_and_hand",
                target: { kind: "card", id: "233" },
              }
            : {
                root: "runner.rig_and_coverage",
                target: { kind: "capability", id: "breaker_wall" },
              },
        );
      expect(root.instanceId).toBe(executor.instanceId);
      expect(plan).toMatchObject({
        lane: "plan",
        stateVersion: input.playerView.stateVersion,
      });
      expect(decision.evidence).toContain("plan_first_runtime:true");
      const development = portfolio.instances.find(
        (i) =>
          i.moduleId === "runner.develop_board_and_hand" &&
          i.target?.id === "233",
      )!;
      expect(development.moduleState).toMatchObject({
        signal: {
          assignedDomainPlanIds: [],
          actionIds: [dwarf.actionId],
        },
      });
      if (developmentCase) {
        expect(executor.instanceId).toBe(development.instanceId);
        expect(action.actionId).toBe(dwarf.actionId);
      } else {
        expect(action.actionId).toBe(installation(input, 286, 4).actionId);
        expect(plan.route).toMatchObject({
          capabilityId: "install_breaker_wall",
        });
        const servers = input.playerView.servers.filter(
          (s) => isRemoteServerId(s.id) && s.root.length > 0,
        );
        expect(servers).toHaveLength(1);
        const serverId = servers[0]!.id;
        const insideJob = input.playerView.own.gripOrHq!.find(
          (c) => c.definitionId === 306,
        )!;
        expect(input.legalActions).toContainEqual(
          expect.objectContaining({
            type: "play_event",
            source: insideJob.instanceId,
            costs: [{ clicks: 1, credits: 2 }],
            payload: expect.objectContaining({
              serverId,
              bypassFirstIce: true,
            }),
          }),
        );
        const remote = portfolio.instances.find(
          (p) =>
            p.moduleId === "runner.contest_remote" &&
            p.target?.kind === "server" &&
            p.target.id === serverId,
        );
        expect(remote).toMatchObject({
          openNeedIds: [],
          evidenceRefs: expect.arrayContaining([
            expect.objectContaining({
              code: "runner_direct_run_converts_now:" + serverId,
            }),
          ]),
        });
      }
    },
  );

  it("selects the six-credit full Worm sequence over ten-credit Krash at the same bound run step", () => {
    const input = checkpoint("r9-g5-d256");
    const [worm, krash] = pumpOffers(input);
    expect(pureEndRunEncounterPayment(input, worm)?.cost).toBe(6);
    expect(pureEndRunEncounterPayment(input, krash)?.cost).toBe(10);
    expectPump(input, worm.actionId);
  });
  it("prefers breaker-bound funds over spending cash on the nominally cheaper sequence", () => {
    const input = checkpoint("r9-g5-d256");
    input.playerView.own.rig!.find((c) => c.definitionId === 251)!.hostedOn =
      "spin-chip";
    input.playerView.own.rig!.push({
      instanceId: "spin-chip",
      definitionId: 197,
      known: true,
      type: "hardware",
      subtypes: ["chip"],
      counterDisplays: [
        {
          id: "hosted-bits",
          amount: 10,
          displayKind: "restricted_pool",
          label: "Run-Bits",
          ariaLabel: "10 Run-Bits",
          creditPool: {
            kind: "restricted_credit",
            uses: ["using_icebreaker_during_run"],
            requireHostedBreakerForIcebreakerUse: true,
          },
        },
      ],
    });
    const [worm, krash] = pumpOffers(input);
    const wormPayment = pureEndRunEncounterPayment(input, worm)!;
    const krashPayment = pureEndRunEncounterPayment(input, krash)!;
    expect(wormPayment).toMatchObject({ cost: 6, cashCost: 6 });
    expect(krashPayment).toMatchObject({ cost: 10, cashCost: 0 });
    expect(
      pureEndRunEncounterEconomics(input, krashPayment)!.value,
    ).toBeGreaterThan(pureEndRunEncounterEconomics(input, wormPayment)!.value);
    expectPump(input, krash.actionId);
  });

  it("prices the inner known wall after resetting encounter-only pumps", () => {
    const input = checkpoint("r9-g5-d256");
    input.playerView.own.credits = 20;
    const outer = input.playerView.run!.encounteredIce!;
    const inner = structuredClone(outer);
    inner.instanceId = "inner-fire-wall";
    inner.effectiveRunQuote!.iceInstanceId = inner.instanceId;
    input.playerView.servers.find((s) => s.id === "hq")!.ice = [inner, outer];
    input.playerView.run!.position = {
      kind: "ice",
      serverId: "hq",
      iceIndex: 1,
    };
    input.playerView.own.rig!.find(
      (c) => c.definitionId === 251,
    )!.strengthAfterEncounter = 0;
    const payments = pumpOffers(input).map(
      (a) => pureEndRunEncounterPayment(input, a)!,
    );
    expect(
      payments.map((p) => pureEndRunEncounterEconomics(input, p)?.totalCost),
    ).toEqual([12, 16]);
    input.playerView.run!.badPublicityCredits = 8;
    const runCreditPayments = pumpOffers(input).map(
      (a) => pureEndRunEncounterPayment(input, a)!,
    );
    expect(
      runCreditPayments.map(
        (p) => pureEndRunEncounterEconomics(input, p)?.cashCost,
      ),
    ).toEqual([4, 8]);
    inner.known = false;
    inner.rezzed = false;
    delete inner.effectiveRunQuote;
    expect(
      payments.every(
        (p) => pureEndRunEncounterEconomics(input, p) === undefined,
      ),
    ).toBe(true);
  });

  it("uses bad-publicity credits once while retaining the cheaper complete payment", () => {
    const input = checkpoint("r9-g5-d256");
    input.playerView.run!.badPublicityCredits = 8;
    const payments = pumpOffers(input).map(
      (a) => pureEndRunEncounterPayment(input, a)!,
    );
    expect(payments.map((p) => p.cashCost)).toEqual([0, 2]);
    expect(
      payments.map((p) => pureEndRunEncounterEconomics(input, p)?.cashCost),
    ).toEqual([0, 2]);
    const [worm] = pumpOffers(input);
    expectPump(input, worm.actionId);
  });
});
