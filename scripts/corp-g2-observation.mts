/** G2 offline evidence only. No observer result is an evaluator input or a label. */
import assert from "node:assert/strict";
import type { CorpStrategyBatch } from "../packages/ai/src/simulation/corp-strategy-recorder";
import type { CorpStrategicInput } from "../packages/ai/src/simulation";
import type { AiSimulationAppliedActionCapture } from "../packages/ai/src/simulation/ai-simulation-config";
import { agendaPoints } from "../packages/engine/src/game/win-conditions";
import { complete } from "./corp-paired-model.mts";

type Window = CorpStrategyBatch["windows"][number];
type Option = CorpStrategicInput["alternatives"][number];
type Receipt = NonNullable<
  NonNullable<Window["domain"]>["search"]["strategicChoice"]
>;
type Review = NonNullable<CorpStrategyBatch["positionReviews"]>[number];
type LabelCall = Pick<
  CorpStrategicInput["context"]["position"],
  "runnerPoints" | "corpPoints"
>;
const preferredRoles = new Set(["score", "defense", "economy"]);

export const observationSchema = "netgrid-corp-g2-observation-v1";

export function projectedAttack(option: Pick<Option, "outlook">) {
  const before = option.outlook?.before.attack;
  const after = option.outlook?.after.attack;
  const valid = (a: typeof before): a is NonNullable<typeof before> =>
    !!a &&
    typeof a.terminal === "boolean" &&
    Number.isFinite(a.maximum) &&
    a.maximum >= 0;
  if (!valid(before) || !valid(after)) return null;
  return {
    maximumBefore: before.maximum,
    maximumAfter: after.maximum,
    maximumDelta: after.maximum - before.maximum,
    terminalBefore: before.terminal,
    terminalAfter: after.terminal,
  };
}

export function unchangedComparison(
  x: CorpStrategicInput,
  reference: readonly number[],
  influence: number,
) {
  const incomplete = !x.alternatives.every(complete);
  return {
    policy: "every_alternative_must_be_complete" as const,
    incomplete,
    blockedByIncompleteProjection: influence > 0 && incomplete,
    zeroInfluence: influence === 0,
    // Preserve values and ordering exactly; no mutation, sorting or tie break.
    unchangedValues: incomplete || influence === 0 ? reference : null,
  };
}

type FirstAction = { direct: boolean; actionId: string };
export function historicalSelection(
  windows: readonly Window[],
  calls: ReadonlyMap<number, LabelCall>,
  actions: readonly FirstAction[],
  matchedReviews: ReadonlySet<number>,
) {
  const result = {
    eligible: 0,
    eligibleDecisions: 0,
    sixPointProtection: 0,
    reachableScore: 0,
    excluded: {} as Record<string, number>,
  };
  const eligibleDecisions = new Set<number>();
  const skip = (reason: string) => {
    result.excluded[reason] = (result.excluded[reason] ?? 0) + 1;
  };
  for (const w of windows) {
    const { index } = w;
    const r = w.domain?.search.strategicChoice;
    const x = calls.get(index),
      a = actions[index];
    if (!r || !x || r.block || !r.values) {
      skip(r?.block ?? "no_free_comparison");
      continue;
    }
    if (w.kind !== "plan" || !a?.direct || matchedReviews.has(index)) {
      skip("binding");
      continue;
    }
    assert.equal(
      r.bindings[r.selected]?.action,
      a.actionId,
      "pair:actual_reference_binding",
    );
    const incumbent = r.options[r.selected]!;
    if (!complete(incumbent)) {
      skip("incomplete_incumbent");
      continue;
    }
    for (const [j, o] of r.options.entries()) {
      if (j === r.selected) continue;
      if (r.bindings[j]?.action === a.actionId) {
        skip("same_command");
        continue;
      }
      if (!complete(o)) {
        skip("incomplete_alternative");
        continue;
      }
      // Intentionally keep the historical six-point threshold and old union.
      if (
        x.runnerPoints === 6 &&
        o.provider === "defense" &&
        o.outlook?.before.attack &&
        o.outlook.after.attack &&
        (o.outlook.after.attack.maximum < o.outlook.before.attack.maximum ||
          (o.outlook.before.attack.terminal &&
            !o.outlook.after.attack.terminal))
      )
        result.sixPointProtection++;
      if (o.outlook!.after.points - x.corpPoints > 0) result.reachableScore++;
      result.eligible++;
      eligibleDecisions.add(index);
    }
  }
  result.eligibleDecisions = eligibleDecisions.size;
  return result;
}

type PlanBindings = NonNullable<Window["planOffers"]>["bindings"];
export function observeComparedOffers(
  receipt: Pick<Receipt, "bindings" | "rejected" | "options">,
  planBindings: PlanBindings | null,
  defenseVariants: boolean,
) {
  const commands = new Set(receipt.bindings.map((b) => b.action));
  const candidates = new Set([
    ...receipt.bindings.map((b) => b.candidate),
    ...receipt.rejected.map((r) => r.candidate),
  ]);
  const boundTargets = new Map<string, Set<string>>();
  for (const b of planBindings ?? []) {
    if (
      !b.actionId ||
      !(b.project || b.need || b.parent) ||
      !(b.agenda || b.fort)
    )
      continue;
    const targets = boundTargets.get(b.actionId) ?? new Set<string>();
    targets.add(JSON.stringify([b.agenda, b.fort]));
    boundTargets.set(b.actionId, targets);
  }
  const projections = receipt.options.map(projectedAttack);
  return {
    generatedStrategicCandidates: candidates.size,
    generatedPlanRows: planBindings?.length ?? null,
    collapsedSameCommand: receipt.rejected.filter(
      (r) => r.reason === "same_command",
    ).length,
    collapsedEquivalentFacts: receipt.rejected.filter(
      (r) => r.reason === "equivalent_facts",
    ).length,
    distinctOfferedFirstCommands: commands.size,
    boundCommandsWithDifferentTargets:
      planBindings === null
        ? null
        : Array.from(boundTargets.values()).filter((v) => v.size > 1).length,
    // Candidate-pruning receipts have no complete command/target for every
    // rejected row. The count above is an observed lower bound, not a reconstruction.
    preCollapseScope:
      planBindings === null ? "unknown" : "native_plan_offer_rows",
    defenseVariantsConfigured: defenseVariants,
    additionalDefenseOffers: receipt.bindings.filter(
      (b) => b.additionalDefense === true,
    ).length,
    projectionSummary: {
      known: projections.filter((p) => p !== null).length,
      unknown: projections.filter((p) => p === null).length,
      maximumDecreased: projections.filter((p) => p && p.maximumDelta < 0)
        .length,
      maximumIncreased: projections.filter((p) => p && p.maximumDelta > 0)
        .length,
      terminalDangerRemoved: projections.filter(
        (p) => p?.terminalBefore && !p.terminalAfter,
      ).length,
      terminalDangerCreated: projections.filter(
        (p) => p && !p.terminalBefore && p.terminalAfter,
      ).length,
    },
    projections,
  };
}

export function compactAppliedEvidence(
  d: Pick<
    AiSimulationAppliedActionCapture,
    | "side"
    | "actionIndex"
    | "stateBefore"
    | "stateAfter"
    | "legalAction"
    | "application"
  >,
) {
  const { stateBefore: before, stateAfter: after, legalAction } = d;
  const source = legalAction.source;
  const from = before.cardInstances[source];
  const to = after.cardInstances[source];
  const newEvents = after.eventLog.slice(before.eventLog.length);
  const oldRun = before.run,
    newRun = after.run;
  const run = oldRun ?? newRun;
  return {
    index: d.actionIndex,
    side: d.side,
    actionId: legalAction.actionId,
    actionType: legalAction.type,
    direct: d.application.kind === "direct",
    turn: before.turnSerial ?? null,
    corpPointsBefore: agendaPoints(before, "corp"),
    corpPointsAfter: agendaPoints(after, "corp"),
    scoreEvents: newEvents.filter((e) => e.type === "score_agenda").length,
    scoreAreaAdditions: after.corp.scoreArea.filter(
      (id) => !before.corp.scoreArea.includes(id),
    ).length,
    winner: after.winner,
    installedIce:
      legalAction.type === "install_card" &&
      to?.zone.zone === "serverIce" &&
      to.zone.side === "corp" &&
      from?.zone.zone !== "serverIce"
        ? { instance: source, fort: to.zone.serverId }
        : null,
    rezzed:
      (legalAction.type === "rez_ice" || legalAction.type === "rez_card") &&
      from?.rezzed === false &&
      to?.rezzed === true
        ? source
        : null,
    run: run
      ? {
          id: run.runId,
          fort: run.attackedServerId,
          encounteredIce:
            oldRun?.encounteredIceId ?? newRun?.encounteredIceId ?? null,
          successful:
            oldRun?.successful === true || newRun?.successful === true,
          ended: !!oldRun && oldRun.runId !== newRun?.runId,
        }
      : null,
  };
}

export type AppliedEvidence = ReturnType<typeof compactAppliedEvidence>;

export function observeFirstTurn(
  applied: readonly AppliedEvidence[],
  entry: number,
  free: boolean | null,
  freedomAt: ReadonlyMap<number, boolean> = new Map(),
) {
  const head = applied[entry];
  if (!head || head.turn === null || head.index !== entry)
    return { status: "unobserved" as const };
  const line: AppliedEvidence[] = [];
  for (const a of applied.slice(entry)) {
    if (a.turn !== head.turn) break;
    line.push(a);
    if (a.winner) break;
  }
  const last = line.at(-1)!;
  const scores = line.filter(
    (a) => a.side === "corp" && a.actionType === "score_agenda",
  );
  const classify = (value: boolean | null | undefined) =>
    value === undefined || value === null
      ? ("unknown" as const)
      : value
        ? ("free" as const)
        : ("bound" as const);
  return {
    status: "observed" as const,
    turn: head.turn,
    entry,
    lastIndex: last.index,
    scores: scores.map((a) => ({
      index: a.index,
      binding: classify(a.index === entry ? free : freedomAt.get(a.index)),
      agendasAdded: a.scoreAreaAdditions,
      scoreEvents: a.scoreEvents,
      pointsDelta: a.corpPointsAfter - a.corpPointsBefore,
    })),
    scoreActionIndices: scores.map((a) => a.index),
    scoredAgendas: line.reduce(
      (n, a) =>
        n +
        (a.side === "corp" && a.actionType === "score_agenda"
          ? a.scoreAreaAdditions
          : 0),
      0,
    ),
    pointsBefore: head.corpPointsBefore,
    pointsAfter: last.corpPointsAfter,
    pointsDelta: last.corpPointsAfter - head.corpPointsBefore,
    winner: last.winner,
    terminalWithinTurn: last.winner !== null,
    terminalOnEntry: head.winner !== null,
    entryBinding: classify(free),
  };
}

export function observeFollowThrough(
  origin: number,
  reviews: readonly Review[] | undefined,
) {
  if (!reviews) return { status: "unknown" as const, steps: [] };
  const steps = reviews
    .filter((r) => r.origin === origin)
    .map((r) => {
      const status = r.matched
        ? "executed"
        : r.reason === "better_line" && r.advantage !== null && r.advantage > 3
          ? "justified_change"
          : r.reason === "not_offered"
            ? "offer_missing"
            : r.reason === "not_legal" ||
                r.reason === "budget_changed" ||
                r.reason === "new_turn"
              ? "prerequisite_lost"
              : "unknown";
      return {
        status,
        index: r.index,
        offset: r.offset,
        nativeReason: r.reason,
        advantage: r.advantage,
      };
    });
  return {
    status: steps.length ? ("observed" as const) : ("unknown" as const),
    steps,
  };
}

export function observeChosenAdditionalIce(
  window: Window,
  receipt: Receipt,
  applied: readonly AppliedEvidence[],
) {
  const binding = receipt.bindings[receipt.selected];
  const option = receipt.options[receipt.selected];
  if (!binding?.additionalDefense || !option) return null;
  const first = applied[window.index];
  assert(
    first?.direct && first.actionId === binding.action && first.installedIce,
    "g2_observation:additional_ice_action_not_bound",
  );
  const { instance, fort } = first.installedIce;
  const exactRows = (window.planOffers?.bindings ?? []).flatMap((b, i) => {
    const position = window.planOffers?.offers[i];
    return position &&
      b.actionId === binding.action &&
      b.fort === fort &&
      position.purpose.module === "corp.defend_servers" &&
      position.step?.type === "install_card"
      ? [position]
      : [];
  });
  const reserves = new Set(
    exactRows.map((row) =>
      row.purpose.module !== "corp.defend_servers" || !row.budget.afterDefense
        ? null
        : typeof row.purpose.funded === "boolean"
          ? row.purpose.funded &&
            row.budget.afterDefense.preservesCredits &&
            row.budget.afterDefense.preservesClicks
          : null,
    ),
  );
  const quote = option.installation?.rez ?? null;
  const rest = applied.slice(window.index + 1);
  const firstRez = rest.find((a) => a.rezzed === instance);
  const exactEncounters = rest.filter(
    (a) => a.run?.fort === fort && a.run.encounteredIce === instance,
  );
  const encounterIds = new Set(exactEncounters.map((a) => a.run!.id));
  // A later successful breach or stopped run is observed, not proof this ICE
  // caused the stop; an encounter alone isn't evidence that no stop was needed.
  const exposed = rest.filter(
    (a) => a.run?.fort === fort && encounterIds.has(a.run.id),
  );
  return {
    installCredits: option.immediate.credits,
    quotedRezCredits: quote,
    fundedAfterReserves:
      quote !== null && reserves.size === 1 ? [...reserves][0] : null,
    firstRezIndex: firstRez?.index ?? null,
    exactEncounterCount: encounterIds.size,
    runSucceededAfterEncounter: exposed.some((a) => a.run?.successful)
      ? true
      : null,
    exactEncounterEndedCount: new Set(
      exposed.filter((a) => a.run?.ended).map((a) => a.run!.id),
    ).size,
    protectionCausality: "not_established" as const,
  };
}
