import { beforeAll, describe, expect, it } from "vitest";
import { compareCorpProtection } from "../plans/corp-protection-allocation";
import { traceAllocationOrders } from "./corp-allocation-audit";
import {
  applyAction,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { removeFromAllZones } from "../../../engine/src/game/state/zone-mutation";
import { evaluateCorpAllocation } from "../plans/corp-allocation-evaluation";
import { observeAllocationValues } from "./corp-allocation-shadow";
import { corpAllocationRequests } from "./corp-allocation-requests";
import { corpPlanOffers } from "./corp-plan-offers";
import { traceCorpCreditUses } from "./corp-credit-uses";
import { explainCorpCredits } from "./corp-credit-follow-up";
import { imperialGuardStudy } from "./corp-imperial-guard.test-support";
import { priorityCause } from "./corp-priority-explanation";
import { openingLine } from "./corp-plan-binding.test-support";
import { simulateCorpProbe } from "./corp-probe-opening.test-support";
import { classicFormatProfile, createDeckSnapshot } from "@netgrid/decks";
import { RUNTIME_CARDS } from "../ai-hints";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import type { CorpRankingProbe } from "../runtime/corp-ranking-probe";
import {
  prepareCorpDeck,
  simulateAiGame,
  type CorpStrategyBatch,
  type AiSimulationSummary,
} from "../simulation";
import type { AiSimulationDecisionCheckpointCapture } from "./ai-simulation-config";
import { standardSnapshot } from "./rd-express.test-support";
import {
  inspectIceCompetition,
  requireCorpDomain,
} from "./corp-ice-competition";
import {
  readCorpIntent,
  createCorpStrategyRecorder,
  pressureChanges,
} from "./corp-strategy-recorder";
import { projectCorpPosition } from "./corp-position-features";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import {
  exportAiRuntimeCheckpoint,
  restoreAiRuntimeCheckpoint,
} from "../evaluation/decision-checkpoints/runtime-checkpoint";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import type { CorpAgendaProbe } from "../plans/corp-agenda-probe";
import { simulationEngineRuntimeOptions } from "./engine-selection";

function deck(id: string) {
  const d = standardSnapshot(id),
    profile = classicFormatProfile("unlimited");
  return createDeckSnapshot(
    {
      ...d,
      deckId: d.sourceDeckId,
      createdAt: "2026-12-13",
      updatedAt: "2026-12-13",
    },
    { profile, cardsById: RUNTIME_CARDS, requireAiSupported: true },
    { rulesBaselineId: profile.rulesBaselineIds[0]! },
  );
}
const seed = "technical-strategy-C2-v1";
const config = {
  seed,
  matchId: seed,
  maxActions: 42,
  corpDifficulty: "hard",
  runnerDifficulty: "hard",
  rulesFormatId: "unlimited",
  deckSnapshots: {
    corp: deck("standard_corp_ivory_bastion"),
    runner: deck("standard_runner_bit_denial_lock"),
  },
} as const;
describe("private strategic Corp observation", () => {
  let first: AiSimulationDecisionCheckpointCapture;
  let batch: CorpStrategyBatch;
  let observed: AiSimulationSummary, reference: AiSimulationSummary;
  const calls: CorpStrategyBatch[] = [];
  const cases = new Map<
    number,
    {
      frame: AiSimulationDecisionCheckpointCapture;
      memory: ReturnType<typeof exportAiRuntimeCheckpoint>;
    }
  >();
  beforeAll(() => {
    reference = simulateAiGame({ ...config, replayPolicy: "always" });
    observed = simulateAiGame({
      replayPolicy: "always",
      ...config,
      corpStrategyAdvice: {
        source: "reviewed_external_analysis",
        revision: 1,
        binding: prepareCorpDeck(
          config.deckSnapshots.corp,
          config.rulesFormatId,
        ).binding,
        hypotheses: [
          {
            goal: "central_protection",
            reconsiderOn: "central_pressure_changed",
          },
        ],
      },
      corpStrategyCapture: (value) => calls.push(value),
      testOnlyDecisionCheckpointCapture: {
        actionIndices: Array.from({ length: config.maxActions }, (_, i) => i),
        capture(frame) {
          if (
            (frame.side === "runner" && frame.actionIndex === 7) ||
            (frame.side === "corp" &&
              frame.input.playerView.timingPoint === "corp_action.main" &&
              !frame.input.playerView.pendingChoice)
          )
            cases.set(frame.actionIndex, {
              frame,
              memory: exportAiRuntimeCheckpoint(
                frame.input,
                frame.deckSnapshot.deckSnapshotId,
              ),
            });
          if (
            !first &&
            frame.side === "corp" &&
            frame.input.playerView.timingPoint === "corp_action.main" &&
            !frame.input.playerView.pendingChoice
          )
            first = frame;
        },
      },
    });
    batch = calls[0]!;
  }, 90000);

  it("binds every main decision through the executed plan without affecting choices, hashes or replay", () => {
    expect(calls).toHaveLength(1);
    expect(observed.errors).toEqual([]);
    expect(observed.replayOk && reference.replayOk).toBe(true);
    expect(observed.actionSequence).toEqual(reference.actionSequence);
    expect(observed.finalStateHash).toBe(reference.finalStateHash);
    expect(batch.study.corpWin).toBeNull();
    expect(batch.study.finalStateHash).toBe(reference.finalStateHash);
    expect(batch.preparation.binding.deckHash).toBe(
      config.deckSnapshots.corp.deckHash,
    );
    const main = reference.actionSequence.flatMap((a, i) =>
      a.side === "corp" &&
      a.timingPoint === "corp_action.main" &&
      a.actionType !== "resolve_choice"
        ? [i]
        : [],
    );
    expect(batch.windows.map((w) => w.index)).toEqual(main);
    expect(batch.windows[0]?.index).toBe(first.actionIndex);
    expect(batch.windows[0]?.features).toEqual(
      projectCorpPosition(first.input),
    );
    expect(
      batch.windows[0]?.hand.find((g) => g.goal === "protected_score")?.groups,
    ).toContainEqual({
      name: "ice",
      inDeck: 18,
      inHand: batch.windows[0]!.features.hqIce,
    });
    for (const [i, w] of batch.windows.entries()) {
      expect(w.allocationRequests).toEqual(corpAllocationRequests(w));
      const action = batch.study.agendaWindows[i]!;
      expect(action.stateHashAfter).toBe(
        reference.actionSequence[w.index]!.stateHashAfter,
      );
      expect(w.before.stateVersion).toBe(action.stateVersion);
      if (action.resolution.kind === "plan") {
        expect(w.comparison?.winner).toMatchObject({
          plan: action.resolution.planId,
          candidate: action.resolution.candidateId,
          step: action.resolution.stepId,
          actionId: action.resolution.actionId,
        });
      }
    }
    expect(batch.transitions.every((t) => !main.includes(t.index))).toBe(true);
    expect(batch.windows.some((w) => w.kind === "committed")).toBe(true);
    const seen = new Set<number>();
    const firstPlans = batch.windows.filter((w) => {
      if (w.kind !== "plan" || seen.has(w.features.turnSerial)) return false;
      seen.add(w.features.turnSerial);
      return true;
    });
    expect(firstPlans.length).toBeGreaterThan(0);
    expect(batch.firstPlans).toEqual(firstPlans.map((w) => w.index));
    expect(batch.links.length).toBeGreaterThan(0);
    for (const link of batch.links) {
      const from = batch.windows.find((w) => w.index === link.from);
      const to = batch.windows.find((w) => w.index === link.to);
      expect(link.from).toBeLessThan(link.to);
      expect(from?.domain?.binding.current).toBe(to?.domain?.binding.previous);
    }
    expect(
      batch.windows.some((w) => w.domain?.central.status === "known"),
    ).toBe(true);
    expect(batch.schema).toBe("corp-strategy-v8");
    expect(batch.allocations).toHaveLength(
      batch.windows.flatMap((w) => w.allocationRequests).length,
    );
    expect(batch.offerDeck.external?.hypotheses).toEqual([
      { goal: "central_protection", reconsiderOn: "central_pressure_changed" },
    ]);
    expect(JSON.stringify(observed)).not.toContain(
      "reviewed_external_analysis",
    );
    expect(JSON.stringify(observed)).not.toContain(batch.schema);
    expect(first.input).not.toHaveProperty("corpRankingProbe");
    expect(batch.study).not.toHaveProperty("windows");
  });

  it("distinguishes changing ranks, real commitment and pressure from an actual switch", () => {
    const held = batch.windows.find((w) => w.before.leader !== w.intent.active);
    expect(held?.before.leader).toBe("corp.asset_economy");
    expect(held?.intent.active).toBe("corp.ice_tax_glacier");
    expect(held?.intent.transition).toBe("continued");
    expect(held?.before.previous?.strategy).toBe(held?.intent.active);
    expect(held?.before.ranked[0]?.strategy).toBe(held?.before.leader);
    expect(held?.intent.reason).toBe("revalidation_not_triggered");
    expect(batch.windows.some((w) => w.changes.includes("ranking"))).toBe(true);
    expect(batch.windows.some((w) => w.changes.includes("new_turn"))).toBe(
      true,
    );
  });

  it("keeps the same view invariant under a private Runner hand/stack swap and rejects stale observations", () => {
    const replay = (state: typeof first.state) => {
      const probe: CorpRankingProbe = {};
      const input = buildAiDecisionInput(state, "corp", {
        ownDeckSnapshot: first.deckSnapshot,
        corpRankingProbe: probe,
        difficulty: "hard",
        actionNumber: first.actionIndex,
      });
      return {
        ranking: probe.before!,
        intent: readCorpIntent(input, probe.before!),
        features: projectCorpPosition(input),
      };
    };
    const initial = replay(first.state);
    const changed = structuredClone(first.state);
    const { grip, stack } = changed.runner;
    const a = grip[0]!,
      i = stack.findIndex(
        (k) =>
          changed.cardInstances[k]!.definitionId !==
          changed.cardInstances[a]!.definitionId,
      );
    expect(i).toBeGreaterThanOrEqual(0);
    const b = stack[i]!;
    grip[0] = b;
    stack[i] = a;
    changed.cardInstances[a]!.zone = { side: "runner", zone: "stack" };
    changed.cardInstances[b]!.zone = { side: "runner", zone: "grip" };
    stack.reverse();
    expect(replay(changed)).toEqual(initial);
    expect(() =>
      readCorpIntent(first.input, {
        ...initial.ranking,
        stateVersion: initial.ranking.stateVersion + 1,
      }),
    ).toThrow("intent_binding");
    const recorder = createCorpStrategyRecorder(batch.preparation);
    expect(() => recorder.finish(observed, batch.study)).toThrow(
      "incomplete_sequence",
    );
    expect(() => requireCorpDomain({})).toThrow("incomplete_domain");
  });

  it("separates a visible R&D run from a pressure estimate based only on Runner credits", () => {
    const before = projectCorpPosition(first.input);
    const copy = structuredClone(first.input);
    const events = copy.playerView.publicEvents;
    const run = {
      ...events.at(-1)!,
      type: "start_run",
      publicPayload: {
        actor: "runner" as const,
        actionType: "start_run",
        serverId: "rd" as const,
      },
    };
    events[events.length - 1] = run;
    copy.eventTail = [run];
    const after = projectCorpPosition(copy);
    expect(after.corpCredits).toBe(before.corpCredits);
    expect(after.rdPressure).toBeGreaterThan(before.rdPressure);
    expect(pressureChanges(before, after).sort()).toEqual([
      "observed_pressure",
      "pressure_estimate",
    ]);
    const credit = structuredClone(first.input);
    credit.playerView.opponent.credits = before.runnerCredits < 6 ? 6 : 5;
    expect(pressureChanges(before, projectCorpPosition(credit))).toEqual([
      "pressure_estimate",
    ]);
  });

  it("tracks funded protection before the same agenda becomes admissible", () => {
    const index = batch.windows.findIndex((w) =>
      w.comparison?.protectionEntries.some(
        (p) => p.selected && p.protectionFirst,
      ),
    );
    expect(index).toBeGreaterThanOrEqual(0);
    const window = batch.windows[index]!;
    const entry = window.comparison!.protectionEntries.find((p) => p.selected)!;
    expect(entry).toMatchObject({
      agendaAdmitted: false,
      protectionFirst: true,
      fundedStep: true,
      actionId: batch.study.agendaWindows[index]!.actionId,
    });
    expect(entry.centralOffers).toEqual(
      expect.arrayContaining([
        { fort: "hq", projected: false, filters: ["no_install_projection"] },
        { fort: "rd", projected: false, filters: ["score_precedes_layer"] },
      ]),
    );
    expect(window.comparison!.pairs).toEqual([]);
    const next = batch.windows[index + 1]!;
    expect(
      next.domain!.final.some(
        (p) => p.agenda === entry.agenda && p.feasible && p.protection?.funded,
      ),
    ).toBe(true);
    expect(next.comparison!.winner.module).toBe("corp.score_agenda");
  });

  describe("C2 central offers", () => {
    it("admits each funded ICE at either central before binding the exact winning route", () => {
      const { rows } = openingLine(cases.get(3)!, cases.get(7)!, "original");
      const first = rows[0]!;
      const domain = first.domain!;
      const funded = domain.defense.filter(
        (entry) =>
          entry.purpose === "central" &&
          entry.funded &&
          entry.preserves &&
          entry.effect === "satisfied",
      );
      expect(funded).toHaveLength(4);
      expect(new Set(funded.map((entry) => entry.ice)).size).toBe(2);
      expect(domain.band.actions.slice().sort()).toEqual(
        funded.map((entry) => entry.actionId).sort(),
      );
      const options = domain.search.heads.filter(
        (head) => head.module === "corp.defend_servers",
      );
      expect(options).toHaveLength(4);
      // Candidate IDs are state-bound. Compare the projected operation
      // in this search with the same LegalAction in the next real window.
      const funding = domain.search.heads.find(
        (h) => h.module === "corp.economy" && h.actionId === rows[1]!.actionId,
      )!;
      for (const route of funded) {
        const head = options.find((h) => h.actionId === route.actionId)!;
        expect(head).toMatchObject({
          plan: first.applied!.plan,
          step: first.applied!.step,
          priority: "P3",
          searched: true,
          equalToWinner: true,
          centralInstall: {
            actionId: route.actionId,
            ice: route.ice,
            fort: route.fort,
            installClicks: 1,
            installCredits: 0,
            rezCredits: 4,
            scoreReserveCredits: 0,
            previousSelection:
              route.fort === "hq"
                ? "other_central"
                : route.ice === first.source
                  ? "preferred"
                  : "other_ice",
          },
        });
        expect(head.centralInstall!.lines).toContainEqual([
          head.candidate,
          funding.candidate,
        ]);
        for (const line of head.centralInstall!.lines) {
          expect(
            line.filter((id) => options.some((o) => o.candidate === id)),
          ).toEqual([head.candidate]);
        }
      }
      // The scheduler's provisional binding is HQ. Only the common search
      // chooses R&D. Re-selecting the local action here would undo that choice.
      expect(
        options.find((h) => h.actionId === first.provisional)?.centralInstall
          ?.fort,
      ).toBe("hq");
      expect(first.applied).toEqual(first.searched);
      expect(first.actionId).toBe(first.searched!.actionId);
      expect(first.fort).toBe("rd");
      expect(rows[2]!.source).not.toBe(first.source);
      expect(rows[1]!.action).toBe("play_operation");
      expect(rows[2]!.fort).toBe("hq");
      expect(
        rows
          .filter((row) => row.action === "rez_ice")
          .map((row) => row.credits),
      ).toEqual([4, 0]);
    });

    it("protects R&D on the last click when the same ICE at HQ permits an agenda steal", () => {
      const play = (forcedInstall?: string) =>
        openingLine(cases.get(3)!, cases.get(7)!, {
          clicks: 1,
          ...(forcedInstall ? { forcedInstall } : {}),
        }).rows;
      const chosen = play();
      const first = chosen[0]!;
      const hq = first.domain!.search.heads.find(
        (h) =>
          h.centralInstall?.ice === first.source &&
          h.centralInstall?.fort === "hq" &&
          h.searched,
      );
      expect(hq).toBeDefined();
      expect(first.fort).toBe("rd");
      expect(first.actionId).toBe(first.searched!.actionId);
      expect(chosen.map((row) => row.action)).toEqual([
        "install_card",
        "end_turn",
        "start_run",
        "rez_ice",
        "continue_run",
      ]);
      const other = play(hq!.actionId);
      expect(other[0]!.view).toEqual(first.view);
      expect(other[0]!.source).toBe(first.source);
      expect(other[0]!.fort).toBe("hq");
      expect(other.map((row) => row.action)).toEqual([
        "install_card",
        "end_turn",
        "start_run",
        "access_card",
        "steal_agenda",
      ]);
    });
  });

  describe("C2 turn binding", () => {
    function compare(scenario: Parameters<typeof openingLine>[2]) {
      const held = openingLine(cases.get(3)!, cases.get(7)!, scenario);
      const fresh = openingLine(cases.get(3)!, cases.get(7)!, scenario, true);
      expect(held.atFour.view).toEqual(fresh.atFour.view);
      return { held, fresh };
    }

    it("binds the shared operation to both rez costs and the exact remaining HQ step", () => {
      const { held, fresh } = compare("original");
      expect(held.rows.map((x) => x.hash)).toEqual(
        reference.actionSequence.slice(3, 13).map((x) => x.stateHashAfter),
      );
      const [first, operation, hq] = held.rows;
      expect(first!.fort).toBe("rd");
      expect(first!.domain!.resources.services).toContainEqual(
        expect.objectContaining({
          fort: "hq",
          actions: [hq!.actionId],
        }),
      );
      expect(operation!.applied).toEqual(operation!.searched);
      expect(operation!.applied).toMatchObject({
        priority: "P3",
        module: "corp.economy",
        parent: first!.applied!.plan,
        root: "corp.defend_servers",
        fundingOrder: {
          kind: "defense",
          target: 8,
          gain: 3,
          remaining: 0,
          ice: hq!.source,
          fort: "hq",
          need: operation!.applied!.need,
          pair: { fort: "rd", ice: first!.source, credits: 4, gap: 3 },
          reservation: { requiredClicks: 1, requiredCredits: 8 },
        },
        economyLine: { credits: 8, clicks: 1 },
      });
      expect(operation!.domain!.search.heads).toContainEqual(
        expect.objectContaining({
          priority: "P4",
          parent: null,
          actionId: operation!.actionId,
          fundingOrder: expect.objectContaining({ kind: "income", gain: 3 }),
          searched: false,
        }),
      );
      expect(operation!.resolution).toMatchObject({
        continuation: false,
        replan: "higher_priority_plan_available",
      });
      expect(operation!.continuation?.evidenceCodes).toContain(
        "income_now_funds_second_central",
      );
      expect(operation!.domain!.binding.previous).toBe(
        first!.domain!.binding.current,
      );
      expect(operation!.domain!.binding.current).not.toBe(
        first!.domain!.binding.current,
      );
      expect(hq!.domain!.resources.services).toContainEqual(
        expect.objectContaining({
          id: operation!.applied!.need,
          actions: [hq!.actionId],
        }),
      );
      expect(hq!.resolution).toMatchObject({ continuation: true });
      expect(held.rows[3]!.resolution).toMatchObject({
        continuation: false,
        replan: "route_completed",
      });
      expect(hq!.domain!.binding.predecessor).toBe(
        operation!.domain!.binding.current,
      );
      expect(operation!.action).toBe("play_operation");
      expect(hq!.fort).toBe("hq");
      expect(fresh.atFour.applied).toEqual(held.atFour.applied);
      expect(fresh.atFour.action).toBe("play_operation");
      expect(fresh.rows[2]!.fort).toBe("hq");
      expect(fresh.rows.slice(2).map((x) => x.hash)).toEqual(
        held.rows.slice(2).map((x) => x.hash),
      );
      expect(
        held.rows.filter((x) => x.action === "rez_ice").map((x) => x.credits),
      ).toEqual([4, 0]);
      expect(held.rows.some((x) => x.action === "access_card")).toBe(false);
    });

    it("spends the last click on the second central only when both rez costs fit", () => {
      const play = (credits: number, clicks: 1 | 2) =>
        openingLine(cases.get(3)!, cases.get(7)!, {
          afterFirst: { credits, clicks },
        });
      const full = play(8, 1);
      const short = play(7, 1);
      expect(full.atFour).toMatchObject({
        action: "install_card",
        fort: "hq",
        applied: { priority: "P3", module: "corp.defend_servers" },
        resolution: { continuation: false, replan: "urgent_interrupt" },
      });
      const interruption = full.atFour.domain!.binding.interruption;
      expect(interruption).toMatchObject({
        candidate: full.atFour.applied!.candidate,
        fort: "hq",
        credits: 8,
      });
      const cause = () =>
        priorityCause(
          full.atFour.domain!,
          full.atFour.applied!,
          full.atFour.view.stateVersion,
        );
      expect(cause()).toMatchObject({
        category: "deadline",
        reason: "second_central",
      });
      interruption!.service = "other";
      expect(cause).toThrow("interruption_binding");
      expect(short.atFour.domain!.binding.interruption).toBeUndefined();
      expect(full.atFour.continuation?.evidenceCodes).toEqual(
        expect.arrayContaining([
          "funded_second_central_deadline",
          "required_credits:8",
          "remaining_clicks:0",
        ]),
      );
      expect(
        full.rows.filter((r) => r.action === "rez_ice").map((r) => r.credits),
      ).toEqual([4, 0]);
      expect(full.rows.some((r) => r.action === "access_card")).toBe(false);
      expect(short.atFour).toMatchObject({
        action: "play_operation",
        applied: { fundingOrder: { kind: "income" } },
        resolution: { continuation: true },
      });
      expect(
        full.atFour.domain!.search.heads.some(
          (h) => h.actionId === short.atFour.actionId,
        ),
      ).toBe(true);
      expect(
        short.atFour.domain!.search.heads.some(
          (h) => h.actionId === full.atFour.actionId,
        ),
      ).toBe(true);
      expect(short.rows.filter((r) => r.action === "access_card")).toHaveLength(
        1,
      );
      const waiting = play(8, 2);
      expect(waiting.atFour.domain!.binding.interruption).toBeUndefined();
      expect(waiting.atFour.action).toBe("play_operation");
      expect(waiting.atFour.resolution).toMatchObject({ continuation: true });
      expect(
        waiting.rows
          .filter((r) => r.action === "rez_ice")
          .map((r) => r.credits),
      ).toEqual([7, 3]);
      const missing = play(4, 2);
      expect(missing.atFour.applied!.fundingOrder?.kind).toBe("income");
      expect(missing.rows.filter((r) => r.action === "rez_ice")).toHaveLength(
        1,
      );
    });

    it("recognizes terminal HQ exposure after a legal draw replaces the planned operation", () => {
      const { rows } = openingLine(cases.get(3)!, cases.get(7)!, "draw");
      expect(rows[0]!.domain!.central.hq?.threat).toBe("none");
      expect(rows[1]!.action).toBe("draw_card");
      expect(rows[2]).toMatchObject({
        action: "install_card",
        fort: "hq",
        applied: { priority: "P2" },
        domain: { central: { target: "hq", hq: { threat: "terminal" } } },
        resolution: {
          continuation: false,
          replan: "material_outcome_deviation",
        },
      });
    });

    it("releases the last click for the selected, funded P2 stop at a bound phase change", () => {
      const { held, fresh } = compare("last_click");
      expect(held.rows[0]!.applied!.priority).toBe("P3");
      expect(held.atFour.domain!.central.rd).toMatchObject({
        threat: "terminal",
        ice: 0,
      });
      expect(held.atFour.searched!.priority).toBe("P2");
      expect(held.atFour.applied).toEqual(held.atFour.searched);
      expect(held.atFour.resolution).toMatchObject({
        continuation: false,
        replan: "urgent_interrupt",
      });
      const binding = held.atFour.domain!.binding;
      expect(held.atFour.continuation).toMatchObject({
        status: "preempted",
        boundaryKind: "urgent_interrupt",
        previousCommitmentId: binding.previous,
        takeoverRootPlanInstanceId: held.atFour.searched!.rootPlan,
        evidenceCodes: expect.arrayContaining([
          "defense_server:rd",
          "retained_module:corp.economy",
          "required_clicks:1",
          "remaining_clicks:0",
          "required_credits:4",
          "remaining_credits:8",
        ]),
      });
      expect(binding.previous).toBe(held.rows[0]!.domain!.binding.current);
      expect(binding.current).toBeTruthy();
      expect(binding.current).not.toBe(binding.previous);
      expect(held.rows.map((x) => x.hash)).toEqual(
        fresh.rows.map((x) => x.hash),
      );
      expect(held.winner).toBeFalsy();
      expect(fresh.atFour.applied!.actionId).toBe(
        held.atFour.searched!.actionId,
      );
      expect(fresh.atFour.fort).toBe("rd");
      expect(fresh.rows.map((x) => x.action)).toEqual([
        "install_card",
        "install_card",
        "end_turn",
        "start_run",
        "rez_ice",
        "continue_run",
      ]);
      expect(fresh.rows.at(-1)!.credits).toBe(1);
      expect(fresh.winner).toBeFalsy();
      const other = openingLine(cases.get(3)!, cases.get(7)!, "other_top");
      expect(other.atFour.view).toEqual(held.atFour.view);
      expect(other.atFour.applied).toEqual(held.atFour.applied);
      expect(other.rows.some((x) => x.action === "access_card")).toBe(false);
      expect(other.winner).toBeFalsy();
    });

    it("compares against the active economic phase even if the opening plan was already P2", () => {
      const { held, fresh } = compare("already_terminal");
      expect(held.rows[0]!.applied!.priority).toBe("P2");
      expect(held.atFour.resolution).toMatchObject({
        replan: "urgent_interrupt",
      });
      expect(held.atFour.applied).toEqual(held.atFour.searched);
      expect(held.rows.map((x) => x.hash)).toEqual(
        fresh.rows.map((x) => x.hash),
      );
    });

    it("retains the binding with existing coverage or enough time to install afterwards", () => {
      for (const scenario of ["covered", "time_left"] as const) {
        const safe = openingLine(cases.get(3)!, cases.get(7)!, scenario);
        // With coverage in place another layer cannot avert an access.
        // With time left the P2 install remains available after funding.
        expect(safe.atFour.searched!.priority).toBe(
          scenario === "covered" ? "P4" : "P2",
        );
        expect(safe.atFour.applied!.priority).toBe("P4");
        if (scenario === "covered")
          expect(safe.atFour.applied).toEqual(safe.atFour.searched);
        else
          expect(safe.rows[2]).toMatchObject({
            action: "install_card",
            fort: "rd",
          });
        expect(safe.atFour.action).toBe("play_operation");
        expect(safe.atFour.resolution).toMatchObject({ continuation: true });
        expect(safe.rows.some((x) => x.action === "rez_ice")).toBe(true);
        expect(safe.rows.some((x) => x.action === "access_card")).toBe(false);
        expect(safe.rows.at(-1)!.credits).toBe(4);
      }
    });

    it("does not claim a stop when the last click cannot fund the rez", () => {
      const { held, fresh } = compare("unfunded");
      expect(held.atFour.searched!.priority).toBe("P2");
      expect(held.atFour.resolution).toMatchObject({ continuation: true });
      expect(held.atFour.action).toBe("play_operation");
      expect(fresh.atFour.action).toBe("play_operation");
      expect(held.winner).toBe("runner");
    });
  });

  function vary(
    offset: number,
    credits: number,
    clicks: number,
    open?: "hq" | "rd",
    swap = false,
  ) {
    const source = batch.windows.find((w) =>
      w.comparison?.protectionEntries.some(
        (p) => p.selected && p.protectionFirst,
      ),
    )!;
    const { frame, memory } = cases.get(source.index + offset)!;
    const state = structuredClone(frame.state);
    state.corp.credits = credits;
    state.corp.clicks = clicks;
    if (open) {
      const server = state.corp.servers.find((s) => s.id === open)!;
      expect(server.ice).toHaveLength(1);
      const id = server.ice[0]!;
      removeFromAllZones(state, id);
      state.corp.archives.unshift(id);
      Object.assign(state.cardInstances[id]!, {
        faceup: true,
        rezzed: false,
        zone: { side: "corp", zone: "archives" },
      });
    }
    if (swap) {
      const { grip, stack } = state.runner;
      const a = grip[0]!,
        b = stack[0]!;
      grip[0] = b;
      stack[0] = a;
      state.cardInstances[a]!.zone = { side: "runner", zone: "stack" };
      state.cardInstances[b]!.zone = { side: "runner", zone: "grip" };
    }
    expect(validateGameState(state).ok).toBe(true);
    releaseAiMatchRuntime(state.matchId);
    try {
      restoreAiRuntimeCheckpoint(
        frame.input,
        frame.deckSnapshot.deckSnapshotId,
        memory,
        { preserveLiveCommitment: true },
      );
      const ranking: CorpRankingProbe = {};
      const input = buildAiDecisionInput(state, "corp", {
        corpRankingProbe: ranking,
        difficulty: "hard",
        decisionId: frame.input.decisionId,
        actionNumber: frame.actionIndex,
        ownDeckSnapshot: frame.deckSnapshot,
      });
      const probe: CorpAgendaProbe = { strategy: {} };
      const decision = chooseAiAction(input, {
        ...simulationEngineRuntimeOptions(state, "corp"),
        corpAgendaProbe: probe,
      });
      const action = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
      const domain = requireCorpDomain(probe.strategy!);
      const context = {
        domain,
        index: frame.actionIndex,
        before: ranking.before!,
        intent: readCorpIntent(input, ranking.before!),
        hand: batch.windows.find((w) => w.index === frame.actionIndex)!.hand,
        features: projectCorpPosition(input),
      };
      return {
        context,
        domain,
        action,
        state,
        probe,
        decision,
        winner: domain.search.heads.find(
          (h) =>
            probe.resolution?.kind === "plan" &&
            h.candidate === probe.resolution.candidateId,
        )!,
      };
    } finally {
      releaseAiMatchRuntime(state.matchId);
    }
  }
  function collect({ context: c }: ReturnType<typeof vary>) {
    return corpPlanOffers(c.domain, c.before.stateVersion, c.index);
  }
  it("distinguishes a waiting project from a displaced sibling without claiming either can score", () => {
    const traces = batch.windows.flatMap((w) => w.planOffers?.trace ?? []);
    expect(traces).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          reason: "corp_score_protection_required",
          outcome: "waiting",
        }),
        expect.objectContaining({
          reason: "corp_last_click_score_install_deferred",
          outcome: "waiting",
        }),
        expect.objectContaining({
          reason: "corp_resident_score_parent_dominates_sibling_route",
          outcome: "removed",
        }),
      ]),
    );
    const frame = batch.windows.find((w) =>
      w.planOffers?.trace.some(
        (t) =>
          t.reason === "corp_score_protection_required" &&
          t.outcome === "waiting",
      ),
    )!;
    const i = frame.planOffers!.trace.findIndex(
      (t) =>
        t.reason === "corp_score_protection_required" &&
        t.outcome === "waiting",
    );
    const copy = structuredClone(frame.domain!);
    const p = copy.reconciled.find(
      (x) => x.project === frame.planOffers!.bindings[i]!.project,
    )!;
    p.disposition = null;
    expect(
      corpPlanOffers(copy, frame.before.stateVersion, frame.index).trace[i]
        ?.outcome,
    ).toBe("unresolved");
  });

  it("closes the score target before switching to general liquidity and later scores that exact agenda", () => {
    const captures: CorpStrategyBatch[] = [];
    const result = simulateAiGame({
      replayPolicy: "always",
      ...config,
      maxActions: 126,
      corpStrategyCapture: (value) => captures.push(value),
    });
    expect(result.errors).toEqual([]);
    expect(result.replayOk).toBe(true);
    const windows = captures[0]!.windows;
    const at = (index: number) => windows.find((w) => w.index === index)!;
    const request = at(75).comparison!.winner;
    expect(request.fundingOrder).toMatchObject({
      kind: "score",
      fort: "r1",
      basis: "score_protection_gap",
      target: 5,
      remaining: 1,
      gain: 1,
    });
    const close = at(76).comparison!.winner;
    expect(close).toMatchObject({
      rootPlan: request.rootPlan,
      need: request.need,
      actionId: request.actionId,
      fundingOrder: { ...request.fundingOrder, balance: 5, remaining: 0 },
    });
    const extra = at(77).comparison!.winner;
    expect(extra).toMatchObject({
      root: "corp.economy",
      parent: null,
      need: null,
      actionId: close.actionId,
      fundingOrder: { kind: "liquidity", target: 9, balance: 6, remaining: 3 },
    });
    expect(extra.fundingOrder).not.toHaveProperty("agenda");
    expect(at(78).features.corpCredits).toBe(6);
    const order = close.fundingOrder!;
    if (order.kind !== "score") throw Error("expected_score_funding");
    const steps = windows
      .slice(windows.indexOf(at(87)))
      .map((w) => {
        const winner = w.comparison!.winner;
        return w.domain!.resources.steps.find(
          (s) => s.actionId === winner.actionId,
        )!;
      })
      .filter((s) => s.source === order.agenda);
    expect(steps.map((s) => s.type)).toEqual([
      "install_card",
      ...Array(5).fill("advance_card"),
      "score_agenda",
    ]);
    expect(steps[0]!.fort).toBe(order.fort);
    expect(captures[0]!.study.corpWin).toBe(1);
  }, 60000);

  it("measures each confirmed credit only once and keeps future observations out of the funding request", () => {
    const credit = batch.creditUses.find((x) => x.index === 18)!;
    expect(credit.before).toMatchObject({ credits: 0, clicks: 3 });
    expect(credit.after).toMatchObject({ credits: 1, clicks: 2 });
    expect(credit.uses).toMatchObject([
      {
        kind: "develop_liquidity",
        owner: "corp.economy",
        residual: false,
        target: 8,
        priority: "P6",
        parent: null,
      },
    ]);
    const i = batch.windows.findIndex((w) => w.index === credit.index);
    const prior = batch.windows.slice(0, i + 1);
    const actions = batch.study.agendaWindows.slice(0, i + 1);
    const truncated = traceCorpCreditUses(prior, actions).at(-1)!;
    expect(truncated.uses).toEqual(credit.uses);
    expect(truncated.after).toBeNull();
    expect(truncated.next).toBeNull();
    expect(
      explainCorpCredits({
        ...batch,
        windows: prior,
        creditUses: [truncated],
      }).get(credit.index),
    ).toMatchObject({
      targetReached: null,
      followUp: "observation_boundary",
      affordability: null,
      next: null,
    });
    const altered = structuredClone(credit);
    altered.after!.credits++;
    expect(() =>
      explainCorpCredits({ ...batch, creditUses: [altered] }),
    ).toThrow("corp_credit:follow_up_pool");
    const stale = structuredClone(batch.study.agendaWindows);
    stale[i + 1]!.stateVersion++;
    expect(() => traceCorpCreditUses(batch.windows, stale)).toThrow(
      "corp_credit:adjacency",
    );
  });

  // Probe a legal agenda install from the recorded turn. Free play can
  // instead draw or protect a central before this funding window opens.
  function agendaInstallTrace(frame: AiSimulationDecisionCheckpointCapture) {
    const { state, actionIndex, deckSnapshot } = frame;
    const install = frame.input.legalActions.find(
      (action) =>
        action.type === "install_card" &&
        action.payload?.serverId === "new_remote" &&
        action.source &&
        RUNTIME_CARDS[state.cardInstances[action.source]!.definitionId!]!
          .type === "agenda",
    );
    if (!install)
      throw Error(`Missing C4 agenda installation at ${actionIndex}`);
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: install.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!applied.ok) throw Error(applied.error.message);
    const next = applied.state;
    expect(validateGameState(next).ok).toBe(true);
    const replay = replayEvents(
      state,
      next.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok && replay.actualFinalStateHash).toBe(hashState(next));

    releaseAiMatchRuntime(next.matchId);
    try {
      const index = actionIndex + 1;
      const input = buildAiDecisionInput(next, "corp", {
        difficulty: "hard",
        ownDeckSnapshot: deckSnapshot,
        corpRankingProbe: {},
        actionNumber: index,
        decisionId: `C4-install-${index}`,
      });
      const probe: CorpAgendaProbe = { strategy: {} };
      const decision = chooseAiAction(input, {
        ...simulationEngineRuntimeOptions(next, "corp"),
        corpAgendaProbe: probe,
      });
      expect(decision.selectionKind).toBe("direct");
      const domain = requireCorpDomain(probe.strategy!);
      const { trace } = corpPlanOffers(domain, next.stateVersion, index);
      // Verify the live response in the same branch as the funding trace.
      if (!decision.actionId) throw Error("Missing C4 response");
      const response = applyAction(next, {
        matchId: next.matchId,
        side: "corp",
        actionId: decision.actionId,
        clientKnownStateVersion: next.stateVersion,
        ...(decision.selectedChoices
          ? { selectedChoices: decision.selectedChoices }
          : {}),
      });
      if (!response.ok) throw Error(response.error.message);
      const played = replayEvents(
        state,
        response.state.eventLog.slice(state.eventLog.length),
      );
      expect(played.ok && played.actualFinalStateHash).toBe(
        hashState(response.state),
      );
      expect(trace.some((t) => t.outcome === "unresolved")).toBe(false);
      return trace;
    } finally {
      releaseAiMatchRuntime(next.matchId);
    }
  }

  it.each([
    ["C1", "standard_corp_trq25_p3r_1", 82],
    ["C4", "standard_corp_universal_fast_advance", 46],
  ] as const)(
    "separates competing income, a missed deadline and missing quotes in %s",
    (name, id, maxActions) => {
      const seed = "technical-strategy-" + name + "-v1";
      const batches: CorpStrategyBatch[] = [];
      const probes = new Map<number, AiSimulationDecisionCheckpointCapture>();
      const guard = imperialGuardStudy();
      const game = simulateAiGame({
        replayPolicy: "always",
        ...config,
        seed,
        matchId: seed,
        maxActions,
        deckSnapshots: { ...config.deckSnapshots, corp: deck(id) },
        ...(name === "C1"
          ? { testOnlyDecisionCheckpointCapture: guard.checkpoints }
          : {
              testOnlyDecisionCheckpointCapture: {
                actionIndices: [4, 38, 40],
                capture: (frame: AiSimulationDecisionCheckpointCapture) => {
                  probes.set(frame.actionIndex, frame);
                },
              },
            }),
        corpStrategyCapture: (value) => batches.push(value),
      });
      expect(game.errors).toEqual([]);
      expect(game.replayOk).toBe(true);
      const windows = batches[0]!.windows;
      const rows = windows.flatMap((w) => w.planOffers?.trace ?? []);
      expect(rows.some((t) => t.outcome === "unresolved")).toBe(false);
      const missing = rows.filter(
        (t) => t.stage === "central_scan" && t.outcome === "uncertified",
      );
      expect(missing).toHaveLength(name === "C1" ? 25 : 1);
      expect(missing.every((t) => t.quoteFailure?.source === "engine")).toBe(
        true,
      );
      expect(missing[0]!.quoteFailure?.reason).toBe(
        name === "C1"
          ? "variable_rez_choice_required"
          : "rez_lifecycle_dependency",
      );
      const frame = windows.find((w) =>
        w.planOffers?.trace.includes(missing[0]!),
      )!;
      const domain = structuredClone(frame.domain!);
      const index = frame.planOffers!.trace.indexOf(missing[0]!);
      const action = frame.planOffers!.bindings[index]!.actionId;
      const initial = domain.resources.initialCenters.find(
        (c) => c.actionId === action,
      )!;
      if (initial.assessment.status !== "unknown")
        throw Error("expected an open assessment");
      delete initial.assessment.quoteFailure;
      const result = corpPlanOffers(
        domain,
        frame.before.stateVersion,
        frame.index,
      );
      expect(result.trace[index]).toMatchObject({
        stage: "central_scan",
        outcome: "unresolved",
      });
      expect(result.trace[index]!.quoteFailure).toBeUndefined();
      if (name === "C1") {
        const uses = batches[0]!.creditUses;
        const paid = explainCorpCredits(batches[0]!);
        expect(paid.get(53)).toMatchObject({
          purpose: "defense",
          goal: { site: "hq" },
          next: { site: "rd" },
          followUp: "different_site",
          affordability: null,
        });
        expect(paid.get(65)).toMatchObject({
          purpose: "score",
          target: 6,
          after: 4,
          targetReached: false,
          followUp: "different_step",
        });
        const threshold = uses.find(
          (x) =>
            paid.get(x.index)?.purpose === "prepare_operation" &&
            paid.get(x.index)?.affordability === "crossed_cost",
        )!;
        expect(paid.get(threshold.index)).toMatchObject({
          purpose: "prepare_operation",
          target: 5,
          targetReached: true,
          followUp: "target_action",
          affordability: "crossed_cost",
        });
        const exchanged = structuredClone(threshold);
        exchanged.next!.source = "different-copy";
        expect(() =>
          explainCorpCredits({ ...batches[0]!, creditUses: [exchanged] }),
        ).toThrow("corp_credit:follow_up_step");
        const shared = uses.find((x) => x.index === 65)!;
        expect(shared.uses).toHaveLength(3);
        expect(new Set(shared.uses.map((u) => u.plan)).size).toBe(3);
        const score = shared.uses.find((u) => u.candidate === shared.applied)!;
        const defense = shared.uses.find(
          (u) => u.owner === "corp.defend_servers",
        )!;
        const cash = shared.uses.find((u) => u.owner === "corp.economy")!;
        expect(shared.applied).toBe(shared.searched);
        const heads = windows.find((w) => w.index === 65)!.domain!.search.heads;
        const orders = shared.uses.map(
          (u) => heads.find((h) => h.candidate === u.candidate)!,
        );
        expect(
          orders.every((h) => h.actionId === shared.actionId && h.searched),
        ).toBe(true);
        expect(orders.map((h) => h.fundingOrder)).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              kind: "score",
              agenda: score.agenda,
              fort: "r1",
              deadline: "multi_turn",
              target: 6,
              remaining: 2,
              gain: 1,
            }),
            expect.objectContaining({
              kind: "defense",
              ice: defense.ice,
              fort: "hq",
              target: 7,
              remaining: 3,
              gain: 1,
            }),
            expect.objectContaining({
              kind: "liquidity",
              target: 8,
              remaining: 4,
              gain: 1,
            }),
          ]),
        );
        expect(
          orders.find((h) => h.candidate === shared.applied)!.fundingOrder
            ?.kind,
        ).toBe("score");
        expect(score).toMatchObject({
          owner: "corp.score_agenda",
          fort: "r1",
          priority: "P4",
          target: 6,
          gap: 3,
          deadline: "multi_turn",
          line: { equalPriority: true, stop: "observation_boundary" },
        });
        expect(defense).toMatchObject({
          fort: "hq",
          priority: "P6",
          target: 7,
          gap: 4,
          line: { equalPriority: false },
        });
        expect(cash).toMatchObject({
          kind: "develop_liquidity",
          residual: false,
          priority: "P6",
          target: 8,
          gap: 5,
        });
        expect(defense.line!.value).toBeGreaterThan(score.line!.value);
        expect(shared.before).toMatchObject({ credits: 3, clicks: 1 });
        expect(shared.after).toMatchObject({ credits: 4, clicks: 0 });
        expect(shared.next).toMatchObject({
          type: "end_turn",
          fort: null,
          after: null,
          resolution: {
            continuation: false,
            replan: "scheduled_information_boundary",
          },
        });
        const other = uses.find((x) => x.index === 53)!;
        const request = other.uses.find((u) => u.candidate === other.applied)!;
        expect(request).toMatchObject({
          owner: "corp.defend_servers",
          priority: "P3",
          fort: "hq",
          target: 11,
        });
        expect(request.ice).toBeTruthy();
        expect(other.next).toMatchObject({
          type: "install_card",
          fort: "rd",
          source: request.ice,
          resolution: { continuation: false, replan: "material_target_drift" },
        });
        guard.verify(batches[0]!);
        const equal = uses.find(
          (x) =>
            x.uses.some(
              (u) => u.owner === "corp.defend_servers" && u.priority === "P6",
            ) &&
            x.uses.some(
              (u) => u.owner === "corp.economy" && u.priority === "P6",
            ),
        )!;
        expect(equal.uses).toHaveLength(2);
        expect(
          equal.uses.every((u) => u.priority === "P6" && u.line?.equalPriority),
        ).toBe(true);
        expect(
          equal.uses.find((u) => u.candidate === equal.applied)?.owner,
        ).toBe("corp.defend_servers");
        expect(equal.next?.resolution?.replan).toBe("route_completed");
        expect(
          windows.find((w) => w.index === threshold.index)!.comparison!.winner
            .fundingOrder,
        ).toMatchObject({
          kind: "prepare_operation",
          target: 5,
          remaining: 0,
          operation: threshold.next!.source,
        });
        expect(threshold.uses).toMatchObject([
          {
            kind: "prepare_immediate_operation",
            owner: "corp.economy",
            target: 5,
            gap: 1,
            priority: "P4",
          },
          {
            kind: "parent_funding",
            owner: "corp.defend_servers",
            fort: "hq",
            target: 7,
            gap: 3,
            priority: "P6",
            line: { equalPriority: false },
          },
        ]);
        expect(threshold.next).toMatchObject({
          type: "play_operation",
          resolution: { continuation: true },
          after: { credits: 9 },
        });
        const i = windows.findIndex((w) => w.index === 65);
        const snapshot = structuredClone(windows[i]!);
        const n = snapshot.domain!.resources.admittedIncome.find(
          (n) => n.id === score.funding,
        )!;
        n.parent!.need = defense.parent!.need;
        expect(() =>
          traceCorpCreditUses(
            [snapshot],
            [batches[0]!.study.agendaWindows[i]!],
          ),
        ).toThrow("corp_credit:purpose_binding");
        const compared = windows.find((w) =>
          w.planOffers?.trace.some(
            (t) => t.reason === "protection_draw_no_competing_payout",
          ),
        )!;
        const need = compared.domain!.resources.income.find(
          (n) => n.competingDraw,
        )!;
        const draw = compared.domain!.resources.services.find(
          (s) => s.id === need.competingDraw,
        );
        expect(draw?.kind).toBe("score_protection_draw");
        expect(
          need.actions.some((id) =>
            compared.domain!.resources.steps.some(
              (s) => s.actionId === id && s.type === "gain_credit",
            ),
          ),
        ).toBe(true);
        expect(rows).toContainEqual(
          expect.objectContaining({
            outcome: "uncertified",
            quoteFailure: {
              source: "engine",
              reason: "mandatory_rez_cost_projection_required",
            },
          }),
        );
      } else {
        expect([...probes.keys()]).toEqual([4, 38, 40]);
        expect(agendaInstallTrace(probes.get(38)!)).toContainEqual(
          expect.objectContaining({
            stage: "economy_route",
            outcome: "waiting",
            reason: "score_funding_deadline_unreachable",
          }),
        );
        expect(agendaInstallTrace(probes.get(4)!)).toContainEqual(
          expect.objectContaining({
            outcome: "waiting",
            consolidation: "same_project",
            reason: "corp_score_protection_required",
          }),
        );
      }
      const funding =
        name === "C4" ? agendaInstallTrace(probes.get(40)!) : rows;
      expect(funding).toContainEqual(
        expect.objectContaining({
          outcome: "waiting",
          reason: "no_funding_candidate",
        }),
      );
    },
    90000,
  );

  it("does not report a C4 funding deadline for the agenda stolen from HQ", () => {
    const seed = "technical-strategy-C4-v1";
    const batches: CorpStrategyBatch[] = [];
    const game = simulateCorpProbe(
      {
        ...config,
        seed,
        matchId: seed,
        maxActions: 43,
        deckSnapshots: {
          ...config.deckSnapshots,
          corp: deck("standard_corp_universal_fast_advance"),
        },
        corpStrategyCapture: (value) => batches.push(value),
      },
      "fundingDeadline",
    );
    expect(game.errors).toEqual([]);
    expect(game.replayOk).toBe(true);
    const windows = batches[0]!.windows;
    const rows = windows.flatMap((w) => w.planOffers?.trace ?? []);
    expect(rows.some((t) => t.outcome === "unresolved")).toBe(false);
    // The alternate opening now steals the original agenda before the next
    // Corp turn. The positive deadline and exhausted-click traces above
    // follow replay-verified installs from the undisturbed C4 position.
    expect(game.actionSequence[32]).toMatchObject({
      actionType: "steal_agenda",
      targetServerId: "hq",
    });
    const afterSteal = windows.filter((w) => w.index > 32);
    expect(afterSteal.map((w) => w.index)).toEqual([39, 40, 41, 42]);
    expect(
      afterSteal
        .flatMap((w) => w.planOffers?.trace ?? [])
        .filter(
          (t) =>
            t.reason === "score_funding_deadline_unreachable" ||
            t.reason === "no_funding_candidate",
        ),
    ).toEqual([]);
    expect(rows).toContainEqual(
      expect.objectContaining({
        outcome: "waiting",
        stage: "score_discovery",
        scoreOrigin: 0,
        reason: "corp_score_protection_required",
      }),
    );
  }, 90000);
  it("records the four owners and keeps the passive site distinct from executing its defense", () => {
    const windows = batch.windows.flatMap((w) =>
      w.planOffers ? [w.planOffers] : [],
    );
    const offers = windows.flatMap((w) => w.offers);
    expect(new Set(offers.map((o) => o.purpose.module))).toEqual(
      new Set([
        "corp.score_agenda",
        "corp.establish_scoring_remote",
        "corp.defend_servers",
        "corp.economy",
      ]),
    );
    expect(batch.offerDeck.automatic.primary).toEqual(
      batch.preparation.automatic.primary,
    );
    for (const w of windows) {
      expect(w.bindings).toHaveLength(w.offers.length);
      expect(w.trace).toHaveLength(w.offers.length);
      expect(w.schema).toBe("corp-plan-offers-v2");
      for (const [i, o] of w.offers.entries()) {
        expect(!!o.step).toBe(!!w.bindings[i]?.actionId);
        expect(w.trace[i]?.reason).toBeTruthy();
        if (o.purpose.module === "corp.establish_scoring_remote")
          expect(o.step).toBeNull();
        for (const goal of o.deckGoals)
          expect(
            batch.offerDeck.automatic.opportunities.some(
              (a) => a.goal === goal,
            ),
          ).toBe(true);
      }
    }
    expect(JSON.stringify(offers)).not.toMatch(
      /actionId|winner|priority|stateVersion|deckHash|instanceId|candidateId|runnerHand/i,
    );
  });
  it("preserves two distinct beneficiaries of the very same funded ICE head and its competing central use", () => {
    const trial = vary(0, 7, 3, "hq");
    const w = collect(trial);
    const requests = corpAllocationRequests(trial.context);
    const shared = w.competingUses.find(
      (g) => g.key === "ice:" + requests[0]!.binding.ice,
    )!;
    const protection = shared.offers.filter(
      (i) =>
        w.bindings[i]!.actionId === requests[0]!.binding.scoreAction &&
        w.offers[i]?.purpose.module === "corp.defend_servers" &&
        w.offers[i]?.beneficiary === "corp.score_agenda",
    );
    expect(protection).toHaveLength(2);
    expect(new Set(protection.map((i) => w.bindings[i]!.need)).size).toBe(2);
    expect(shared.offers.some((i) => w.offers[i]!.destination === "hq")).toBe(
      true,
    );
    for (const i of protection) {
      expect(w.offers[i]).toMatchObject({
        purpose: { effect: "satisfied", funded: true },
        step: { type: "install_card" },
        budget: {
          afterDefense: { preservesCredits: true, preservesClicks: true },
        },
      });
    }
    expect(collect(vary(0, 7, 3, "hq", true)).offers).toEqual(w.offers);
    trial.domain.search.heads = [];
    trial.domain.resources.selected = [];
    trial.domain.band.actions = [];
    expect(collect(trial).offers).toEqual(w.offers);
    const invalid = trial.domain.resources.scans.find((s) => s.routes.length)!;
    invalid.need = "different";
    expect(() => collect(trial)).toThrow("protection_binding");
  });
  it("keeps a preparation separate from the direct route with the very same milestone", () => {
    const trial = vary(0, 7, 3, "hq");
    const resources = trial.domain.resources;
    const service = resources.services.find(
      (s) => s.kind === "score_protection_install",
    )!;
    expect(service).toBeDefined();
    service.kind = "score_protection_staging_install";
    const offers = collect(trial);
    const matches = offers.trace.filter(
      (_, i) =>
        offers.bindings[i]?.actionId === service.actions[0] &&
        offers.bindings[i]?.need === service.need &&
        offers.offers[i]?.purpose.module === "corp.defend_servers",
    );
    expect(matches).toEqual([
      expect.objectContaining({ stage: "protection_scan", outcome: "removed" }),
      expect.objectContaining({
        stage: "defense_service",
        outcome: "retained",
        reason: service.kind,
        defenseService: resources.services.indexOf(service),
      }),
    ]);
    expect(matches[0]).not.toHaveProperty("defenseService");
    const first = resources.initialCenters[0]!;
    first.version--;
    expect(() => collect(trial)).toThrow("central_binding");
    first.version++;
    first.source = "different-copy";
    expect(() => collect(trial)).toThrow("central_binding");
  });

  it("does not turn a missing rez quote into a zero cost or a successful protection", () => {
    const trial = vary(0, 5, 3);
    const w = collect(trial);
    const i = w.bindings.findIndex(
      (b, i) =>
        b.actionId === trial.action.actionId &&
        w.trace[i]?.stage === "protection_scan",
    );
    expect(w.offers[i]).toMatchObject({
      purpose: { effect: null, funded: null },
      risk: "unquoted",
      budget: { rezCredits: null, afterDefense: null },
    });
    expect(w.trace[i]?.quoteFailure).toMatchObject({ source: "reserve" });
    const step = trial.domain.resources.steps.find(
      (s) => s.actionId === trial.action.actionId,
    )!;
    step.version++;
    expect(() => collect(trial)).toThrow("step_binding");
  });
  it("keeps a second funded project visible before Defense commits to one protection request", () => {
    const trial = vary(0, 7, 3);
    const { domain, action } = trial;
    const routes = domain.resources.scans.filter((s) =>
      s.routes.some(
        (r) =>
          r.actionId === action.actionId &&
          r.budget.knowledge === "known" &&
          r.budget.funded &&
          r.budget.effect === "satisfied",
      ),
    );
    expect(new Set(routes.map((s) => s.project)).size).toBe(2);
    expect(domain.resources.allocation.scores.map((s) => s.project)).toEqual(
      routes.map((s) => s.project),
    );
    expect(domain.resources.selected.map((p) => p.project)).toEqual([
      routes[0]!.project,
    ]);
    const offers = collect(trial);
    const deferred = offers.bindings.findIndex(
      (b, i) =>
        b.project === routes[1]!.project &&
        b.actionId === action.actionId &&
        offers.trace[i]?.stage === "protection_scan",
    );
    expect(offers.trace[deferred]).toMatchObject({
      outcome: "removed",
      reason: "earlier_protection_request",
    });
    expect(domain.band.project).toBe(routes[0]!.project);
    const second = domain.admission.plans.find(
      (p) => p.key === routes[1]!.project,
    );
    expect(second?.blockers).toContain("corp_score_route_unavailable");
    expect(second?.enumerated).toEqual([]);
    expect(
      domain.resources.installations.some(
        (x) =>
          x.assessment.status === "effect_missing" &&
          x.assessment.reason ===
            "corp_ice_install_cannot_reduce_engine_certified_zero_access_probability",
      ),
    ).toBe(true);
  });
  it.each(["hq", "rd"] as const)(
    "projects rival uses of one ICE before the %s priority overrides score",
    (fort) => {
      const { context, domain, action, state, probe, decision } = vary(
        0,
        6,
        3,
        fort,
      );
      const applied = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: action.actionId,
        clientKnownStateVersion: state.stateVersion,
      });
      if (!applied.ok) throw Error(applied.error.message);
      const window = {
        ...batch.study.agendaWindows.find(
          (w) => w.actionIndex === context.index,
        )!,
        actionId: action.actionId,
        actionType: action.type,
        stateVersion: state.stateVersion,
        stateHashAfter: hashState(applied.state),
        selection: decision.selectionKind!,
        retained: probe.retained === true,
        resolution: probe.resolution!,
      };
      const comparison = inspectIceCompetition(domain, window);
      const frame = {
        ...context,
        allocationRequests: corpAllocationRequests(context),
        comparison,
        changes: [],
      };
      const rows = traceAllocationOrders([frame], [window]);
      expect(rows).toMatchObject([
        {
          priority: true,
          reason: "higher_priority",
          action: action.actionId,
          follow: [{ source: action.source, fort }],
          end: "incomplete",
        },
      ]);
      // Only a bounded sequence of later confirmed windows is attributed to the order.
      const later = {
        ...frame,
        index: frame.index + 3,
        domain: null,
        comparison: null,
        allocationRequests: [],
      };
      const next = {
        ...window,
        actionIndex: later.index,
        actionType: "end_turn" as const,
        actionId: "end",
        turnSerial: window.turnSerial + 2,
        resolution: { kind: "engine_window" as const },
      };
      expect(
        traceAllocationOrders([frame, later], [window, next])[0],
      ).toMatchObject({
        end: "expired",
        confirmed: false,
        horizonComplete: true,
        scoredAt: null,
      });
      expect(
        traceAllocationOrders(
          [frame, { ...later, changes: ["observed_pressure"] }],
          [window, next],
        )[0]?.end,
      ).toBe("new_information");
      const bad = structuredClone(frame);
      bad.allocationRequests[0]!.binding.version++;
      expect(() => traceAllocationOrders([bad], [window])).toThrow(
        "audit_binding",
      );
      const requests = corpAllocationRequests(context);
      expect(requests).toHaveLength(1);
      const { binding, input } = requests[0]!;
      expect(binding.ice).toBe(action.source);
      expect(binding.centralAction).toBe(action.actionId);
      expect(binding.scoreAction).not.toBe(action.actionId);
      expect(domain.band).toMatchObject({ kind: "generic", priority: "P3" });
      expect(input).toMatchObject({
        situation: { credits: 6, clicks: 3 },
        tools: { ice: { inDeck: 18 } },
        central: { fort },
        score: { rezCredits: 2, reserveCredits: 4 },
      });
      expect(JSON.stringify(input)).not.toMatch(
        /actionId|project|stateVersion|seed|winner|priority|hash|cardId|deckId/i,
      );
      const altered = structuredClone(context);
      altered.domain.search.heads = [];
      altered.domain.resources.selected = [];
      altered.domain.band.actions = [];
      expect(corpAllocationRequests(altered)).toEqual(requests);
      altered.domain.resources.allocation.version++;
      expect(() => corpAllocationRequests(altered)).toThrow("window_binding");
    },
  );

  it("keeps a private swap invisible and accepts interchangeable scorers without granting action authority", () => {
    const request = corpAllocationRequests(vary(0, 6, 3, "hq").context)[0]!;
    expect(
      corpAllocationRequests(vary(0, 6, 3, "hq", true).context)[0]!.input,
    ).toEqual(request.input);
    const original = structuredClone(request.input);
    const shadow = observeAllocationValues(request.input);
    expect(shadow.reference).toEqual({ central: 0, score: 1 });
    expect(shadow.proposed).not.toBeNull();
    expect(request.input.schema).toBe("corp-allocation-v2");
    for (const key of ["central", "score"] as const) {
      expect(shadow.proposed![key]).toBe(
        Object.values(shadow.contributions!).reduce(
          (sum, t) => sum + t[key],
          0,
        ),
      );
    }
    const changed = structuredClone(request.input);
    const alter = {
      ...changed,
      situation: { ...changed.situation, hqPressure: 1 },
    };
    const alternate = observeAllocationValues(alter);
    expect(alternate.contributions).toEqual({
      ...shadow.contributions,
      runner: { central: 1, score: request.input.situation.remotePressure },
    });
    expect(
      observeAllocationValues({
        ...changed,
        score: { ...changed.score, advanceClicks: null },
      }),
    ).toMatchObject({ preference: "unknown", proposed: null });
    expect(
      observeAllocationValues(
        corpAllocationRequests(vary(0, 6, 3, "hq", true).context)[0]!.input,
      ),
    ).toEqual(shadow);
    const contaminated = {
      ...request.input,
      central: { ...request.input.central, winner: "score" },
    };
    expect(() =>
      evaluateCorpAllocation(contaminated, () => ({ central: 1, score: 0 })),
    ).toThrow("input_fields");
    const invalid = {
      ...request.input,
      score: { ...request.input.score, rezCredits: NaN },
    };
    expect(() =>
      evaluateCorpAllocation(invalid, () => ({ central: 1, score: 0 })),
    ).toThrow("input_values");
    const tie = evaluateCorpAllocation(request.input, (input) => {
      expect(input).toEqual(original);
      expect(input).not.toHaveProperty("binding");
      return { central: 0, score: 0 };
    });
    expect(tie).toEqual({ central: 0, score: 0 });
    expect(
      evaluateCorpAllocation(request.input, () => ({ central: 1, score: 2 })),
    ).toEqual({ central: 1, score: 2 });
    for (const value of [
      { central: NaN, score: 0 },
      { central: 0, score: Infinity },
      { central: 0, score: 0, actionId: "override" },
    ])
      expect(() => evaluateCorpAllocation(request.input, () => value)).toThrow(
        "invalid_values",
      );
    expect(request.input).toEqual(original);
  });

  it("keeps staging, missing effect and separate copies out of the comparison", () => {
    expect(corpAllocationRequests(vary(0, 5, 3, "hq").context)).toEqual([]);
    expect(corpAllocationRequests(vary(0, 6, 3).context)).toEqual([]);
    const { context } = vary(0, 7, 3, "hq");
    const requests = corpAllocationRequests(context);
    expect(new Set(requests.map((r) => r.binding.project)).size).toBe(2);
    const offers = context.domain.resources.allocation;
    offers.centers = offers.centers.map((c) => ({ ...c, ice: "other" }));
    expect(corpAllocationRequests(context)).toEqual([]);
  });

  it("distinguishes the same install as staging or funded and detects last-click deferral", () => {
    const full = vary(0, 6, 3),
      short = vary(0, 5, 3),
      last = vary(0, 6, 1);
    expect(short.action.source).toBe(full.action.source);
    expect(short.action.payload?.serverId).toBe(full.action.payload?.serverId);
    expect(short.domain.resources.finalSupport[0]?.kind).toBe(
      "score_protection_staging_install",
    );
    expect(full.domain.resources.finalSupport[0]?.kind).toBe(
      "score_protection_install",
    );
    expect(
      short.domain.resources.scans[0]?.routes.find(
        (r) => r.actionId === short.action.actionId,
      )?.budget,
    ).toMatchObject({
      knowledge: "unknown",
      reason: "post_install_source_rez_reserve_frame_unavailable",
    });
    expect(
      last.domain.direct.some(
        (p) => p.disposition === "corp_last_click_score_install_deferred",
      ),
    ).toBe(true);
    expect(last.domain.band.kind).toBe("score");
  });
  it("binds partial income to the exact funding request after ICE installation", () => {
    const trial = vary(1, 4, 2);
    const { domain, winner, action } = trial;
    const w = collect(trial);
    const i = w.bindings.findIndex(
      (b) =>
        b.actionId === action.actionId &&
        b.parent?.plan === winner.parent &&
        b.parent?.need === winner.need,
    );
    expect(w.offers[i]).toMatchObject({
      beneficiary: "corp.score_agenda",
      purpose: { module: "corp.economy", milestone: "parent_funding" },
    });
    expect(w.trace[i]).toMatchObject({
      reason: "partial_guaranteed",
      outcome: "retained",
    });
    const funding = domain.resources.finalFunding.find(
      (f) => f.need === winner.need && f.parent === winner.parent,
    );
    expect(funding).toMatchObject({
      owner: "corp.score_agenda",
      head: action.actionId,
      status: "partial_guaranteed",
    });
    expect(
      domain.resources.offers.some(
        (f) => f.id === funding?.id && f.actions.includes(action.actionId),
      ),
    ).toBe(true);
    expect(
      domain.resources.assessed.some(
        (f) => f.id === funding?.id && f.head === action.actionId,
      ),
    ).toBe(true);
    expect(winner.module).toBe("corp.economy");
  });

  it("rejects ambiguous capture modes or missing pre-game sources", () => {
    expect(() =>
      simulateAiGame({
        replayPolicy: "always",
        ...config,
        corpStrategyAdvice: {
          source: "reviewed_external_analysis",
          revision: 1,
          binding: batch.preparation.binding,
          hypotheses: [
            { goal: "protected_score", reconsiderOn: "score_window_changed" },
          ],
        },
      }),
    ).toThrow("advice_without_capture");
    const sink = () => {
      throw Error("unexpected capture");
    };
    expect(() =>
      simulateAiGame({
        replayPolicy: "always",
        ...config,
        corpStrategyCapture: sink,
        corpStudyCapture: sink,
      }),
    ).toThrow("duplicate_capture");
    expect(() =>
      simulateAiGame({
        replayPolicy: "always",
        ...config,
        corpStrategyCapture: sink,
        runnerControllerMode: "random_legal_bot",
      }),
    ).toThrow("incompatible_controller");
    expect(() =>
      simulateAiGame({ replayPolicy: "always", corpStrategyCapture: sink }),
    ).toThrow("missing_corp_snapshot");
  });
});

describe("same ICE for a central and a scoring remote", () => {
  function fixture() {
    const evidence = {
      threat: "material" as const,
      ice: 0,
      access: 2,
      multiaccess: true,
      recentRunsOrAccesses: 2,
      successfulTurns: 1,
      expectedAgendaLoss: { numerator: 1, denominator: 2 },
    };
    const route = {
      ice: "ice-1",
      installCredits: 0,
      installClicks: 1,
      rezCredits: 4,
      funded: true,
      preserves: true,
      effect: "satisfied" as const,
    };
    const head = {
      plan: "defense",
      step: "install",
      stepFingerprint: "defense-install-step",
      invocation: "defense-install-invocation",
      module: "corp.defend_servers" as const,
      priority: "P4" as const,
      searched: true,
      equalToWinner: true,
    };
    const domain: Parameters<typeof inspectIceCompetition>[0] = {
      sites: { gate: "opening" },
      discovered: [],
      band: {
        kind: "generic",
        priority: "P4",
        actions: ["z"],
        project: null,
        need: null,
        eligible: [],
        services: [],
        placement: null,
      },
      admission: { excluded: [], plans: [] },
      resources: {
        allocation: { version: 1, index: 0, centers: [], scores: [] },
        steps: [],
        campaigns: [],
        payment: null,
        refusals: [],
        income: [],
        admittedIncome: [],
        initialCenters: [],
        scoreDefense: [],
        services: [],
        installations: [],
        scans: [],
        selected: [],
        finalSupport: [],
        offers: [],
        assessed: [],
        finalFunding: [],
      },
      binding: {
        previous: null,
        current: "turn-1",
        predecessor: null,
        node: "install",
      },
      central: {
        status: "known",
        target: "rd",
        nearTie: [],
        hq: evidence,
        rd: evidence,
      },
      legalIce: [
        { ice: "ice-1", actionId: "z", fort: "rd" },
        { ice: "ice-1", actionId: "w", fort: "remote-1" },
      ],
      exclusions: [],
      direct: [],
      reconciled: [],
      protection: [],
      final: [
        {
          project: "score",
          fort: "remote-1",
          agenda: "agenda",
          actions: [],
          points: 1,
          deadline: null,
          pressure: null,
          sameTurn: null,
          phase: "install_agenda",
          installStatus: null,
          installUnknown: null,
          advanceClicks: 3,
          scoreCredits: 3,
          milestone: null,
          feasible: true,
          disposition: null,
          closeout: false,
          fundingGap: 0,
          creditsUntilNextTurn: 3,
          protection: {
            id: "need",
            credits: 3,
            clicks: 1,
            funded: false,
            knowledge: "known",
            unknown: null,
          },
        },
      ],
      defense: [
        {
          ...route,
          actionId: "z",
          fort: "rd",
          project: null,
          need: null,
          purpose: "central",
          disposition: "productive",
        },
        {
          ...route,
          actionId: "w",
          fort: "remote-1",
          project: "score",
          need: "need",
          purpose: "score",
          disposition: "protection",
        },
      ],
      search: {
        scoreSites: [],
        exclusions: [],
        selected: "cz",
        heads: [
          {
            ...head,
            candidate: "cz",
            root: "corp.defend_servers",
            rootPlan: "defense",
            rootKey: "portfolio",
            parent: null,
            need: null,
            actionId: "z",
          },
          {
            ...head,
            candidate: "cw",
            root: "corp.score_agenda",
            rootPlan: "parent",
            rootKey: "score",
            parent: "parent",
            need: "need",
            actionId: "w",
          },
        ],
      },
    };
    const window: Parameters<typeof inspectIceCompetition>[1] = {
      turnSerial: 4,
      actionIndex: 17,
      stateHashAfter: "after",
      stateVersion: 17,
      actionId: "z",
      actionType: "install_card",
      selection: "direct",
      retained: false,
      unnamed: 0,
      repeated: 0,
      opportunities: [],
      resolution: {
        kind: "plan",
        continuation: false,
        planId: "defense",
        candidateId: "cz",
        stepId: "install",
        routeKey: "route",
        actionId: "z",
        stateVersion: 17,
      },
    };
    return { domain, window };
  }

  it.each([
    [
      "standard_corp_ivory_bastion",
      "cec18e01a972da3018b81706fa5777f9",
      43,
      [5, 3],
      "standard_runner_ice_destruction_runner",
    ],
    [
      "standard_corp_trq25_p3r_1",
      "98ac7af3e10d12b92b26d53bfa0c8e50",
      106,
      [9, 7],
      "standard_runner_bit_denial_lock",
    ],
  ] as const)(
    "compares actual score support across projects for %s",
    (corp, seed, lastSearchIndex, gaps, runner) => {
      const batches: CorpStrategyBatch[] = [];
      const result = simulateAiGame({
        replayPolicy: "always",
        ...config,
        matchId: "corp-project-" + corp,
        seed,
        simulationRngSeed: seed + ":sim-rng",
        maxActions: lastSearchIndex + 3,
        deckSnapshots: { runner: deck(runner), corp: deck(corp) },
        corpStrategyCapture: (b) => batches.push(b),
      });
      expect(result.replayOk).toBe(true);
      const { windows, study } = batches[0]!;
      // A speculative Archives run can shift the Corp turn. Bind the
      // consecutive funding decisions by their project and shortfall.
      const first = windows.find((w) => {
        const support = w.domain?.search.scoreSupport;
        return (
          support?.reason === "guaranteed_funding_before_staging" &&
          support.remaining === gaps[0]
        );
      });
      expect(first).toBeDefined();
      const index = first!.index;
      for (const [delta, remaining] of gaps.entries()) {
        const w = windows.find((w) => w.index === index + delta)!;
        const search = w.domain!.search;
        const proof = search.scoreSupport!;
        expect(proof).toMatchObject({
          reason: "guaranteed_funding_before_staging",
          gain: 1,
          remaining,
          selected: search.selected,
        });
        expect(proof.stagedProject).not.toBe(proof.fundedProject);
        expect(search.retainedBy).toBeUndefined();
        expect(
          search.heads.find((h) => h.candidate === proof.proposed),
        ).toMatchObject({
          priority: "P4",
          rootKey: proof.stagedProject,
          need: proof.stagedNeed,
          equalToWinner: true,
          module: "corp.defend_servers",
        });
        expect(w.comparison!.winner).toMatchObject({
          priority: "P4",
          candidate: proof.selected,
          module: "corp.economy",
          rootKey: proof.fundedProject,
          need: proof.fundedNeed,
        });
        expect(
          study.agendaWindows.find((a) => a.actionIndex === index + delta),
        ).toMatchObject({
          actionType: "gain_credit",
          retained: false,
          resolution: {
            kind: "plan",
            continuation: false,
            candidateId: proof.selected,
          },
        });
      }
    },
  );

  it("distinguishes central preselection from the funded opening and tracks the same agenda beyond replanning", () => {
    const seed = "fff37abb05dbfd228fb5c943084c4864";
    const batches: CorpStrategyBatch[] = [];
    const setup = {
      ...config,
      seed,
      simulationRngSeed: seed + ":sim-rng",
      matchId: "corp-protection-opening",
      maxActions: 25,
      deckSnapshots: {
        corp: deck("standard_corp_universal_fast_advance"),
        runner: deck("standard_runner_ice_destruction_runner"),
      },
    };
    const r = simulateAiGame({
      replayPolicy: "always",
      ...setup,
      corpStrategyCapture: (b) => batches.push(b),
    });
    expect(r.replayOk).toBe(true);
    expect(r.actionSequence).toEqual(
      simulateAiGame({ ...setup, replayPolicy: "always" }).actionSequence,
    );
    const { allocations, windows } = batches[0]!;
    expect(allocations).toHaveLength(2);
    expect(allocations.map((x) => x.reason).sort()).toEqual([
      "central_preselection",
      "funded_opening",
    ]);
    const opening = allocations.find((x) => x.reason === "funded_opening")!;
    expect(opening).toMatchObject({
      chosen: "score",
      rivalPriority: "P3",
      confirmed: false,
      end: "replanned",
      horizonComplete: true,
      values: {
        preference: "score",
        window: { status: "next_turn", missing: 0, now: 1, next: 3 },
      },
    });
    expect(windows[0]!.domain!.band).toMatchObject({
      kind: "score",
      priority: "P4",
      decision: {
        kind: "score",
        defense: "P3",
        score: "P4",
        reason: "funded_opening",
        safeCentrals: true,
        fundedStop: true,
        centralTarget: "rd",
        project: opening.binding.project,
        need: opening.binding.need,
        version: opening.binding.version,
        scoreInstall: {
          ice: opening.binding.ice,
          fort: "new_remote",
          installClicks: 1,
          rezCredits: 1,
        },
        centrals: expect.arrayContaining(
          ["hq", "rd"].map((fort) =>
            expect.objectContaining({
              fort,
              ice: opening.binding.ice,
              installClicks: 1,
              rezCredits: 1,
            }),
          ),
        ),
        deadline: {
          agenda: opening.agenda,
          clicksAfterAgendaInstall: 1,
          advancesNeeded: 3,
          advancesNow: 1,
          advancesNext: 3,
        },
        actions: [opening.binding.centralAction],
      },
    });
    const conflict = windows[0]!.domain!.band.decision!;
    const deadline = conflict.deadline!;
    // Hold the two actual install offers fixed. Each failed prerequisite
    // independently restores the central obligation. No synthetic game.
    for (const delta of [
      { defense: "P2" as const },
      { safeCentrals: false },
      { opening: false },
      { fundedStop: false },
      { deadline: null },
      { deadline: { ...deadline, clicksAfterAgendaInstall: -1 } },
      {
        deadline: {
          ...deadline,
          advancesNeeded: deadline.advancesNow + deadline.advancesNext + 1,
        },
      },
    ]) {
      expect(compareCorpProtection({ ...conflict, ...delta })).toEqual({
        kind: "generic",
        reason: "priority",
      });
    }
    expect(
      compareCorpProtection({
        ...conflict,
        deadline: {
          ...deadline,
          advancesNeeded: deadline.advancesNow + deadline.advancesNext,
        },
      }),
    ).toEqual({ kind: "score", reason: "funded_opening" });
    expect(
      compareCorpProtection({ ...conflict, repeatedAccess: true }),
    ).toMatchObject({ kind: "generic", reason: "repeated_access" });
    expect(
      compareCorpProtection({ ...conflict, hqExposure: true }),
    ).toMatchObject({ kind: "generic", reason: "hq_exposure" });
    expect(opening.follow[0]).toMatchObject({
      source: opening.binding.ice,
      fort: "new_remote",
    });
    expect(
      opening.follow.find((s) => s.index === opening.scoredAt),
    ).toMatchObject({ source: opening.agenda, type: "score_agenda" });
    expect(opening.follow.at(-1)?.type).toBe("end_turn");
  });

  it("requires the same physical ICE and a funded plan on both sides", () => {
    const { domain, window } = fixture();
    const pairs = () => inspectIceCompetition(domain, window).pairs;
    expect(pairs()).toMatchObject([
      { chosen: "central", reason: "comparable" },
    ]);
    domain.defense.push({
      ...domain.defense[0]!,
      actionId: "z2",
      ice: "ice-2",
    });
    expect(pairs()[0]?.reason).toBe("alternative_ice");
    domain.defense.pop();
    domain.defense[1]!.funded = false;
    expect(pairs()[0]?.reason).toBe("funding_or_progress");
    domain.defense[1]!.ice = "different-copy";
    expect(pairs()).toEqual([]);
  });
  it("requires a funded prerequisite and keeps other unavailable agendas out", () => {
    const { domain, window } = fixture();
    const reason = () => inspectIceCompetition(domain, window).pairs[0]?.reason;
    domain.final[0]!.feasible = false;
    expect(reason()).toBe("score_need_unproven");
    domain.final[0]!.disposition = "corp_score_protection_required";
    expect(reason()).toBe("protection_first");
    domain.defense[1]!.preserves = false;
    expect(reason()).toBe("funding_or_progress");
  });
  it("separates an enforced priority, a retained plan, a missing parent and a stale winner", () => {
    const { domain, window } = fixture();
    const reason = () => inspectIceCompetition(domain, window).pairs[0]?.reason;
    window.retained = true;
    expect(reason()).toBe("committed");
    window.retained = false;
    domain.search.heads[0]!.priority = "P1";
    expect(reason()).toBe("higher_priority");
    domain.search.heads[0]!.priority = "P4";
    domain.search.heads[1]!.parent = "wrong";
    expect(reason()).toBe("missing_head");
    domain.search.heads[0]!.step = "stale";
    expect(reason).toThrow("unbound_winner");
  });
});
