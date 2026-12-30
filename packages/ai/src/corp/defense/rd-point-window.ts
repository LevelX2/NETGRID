import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { readCorpActionRiskProjection } from "./corp-action-risk-projection";
import { assessCorpAgendaProtectionWindow } from "./agenda-install-risk-projection";
import { readCorpRdPointSample } from "./corp-central-defense-facts-adapter";

// Conditional on seeing this many distinct cards in a uniformly shuffled
// population. Count printed points, not steals, run choices or game wins.
export function priceRdPointWindow(input: AiDecisionInput) {
  const sample = readCorpRdPointSample(input);
  if (!sample) return;
  return countRdOutcomes(sample);
}

function countRdOutcomes(
  sample: NonNullable<ReturnType<typeof readCorpRdPointSample>>,
) {
  const { population, accesses, needed, agendaPointCounts } = sample;
  // Row k counts k-card subsets by their point total capped at match point.
  // Descending k prevents a card from contributing twice to the same subset.
  const subsets = Array.from(
    { length: accesses + 1 },
    () => new Map<number, bigint>(),
  );
  subsets[0]!.set(0, 1n);
  let seen = 0;
  function add(points: number) {
    ++seen;
    for (let k = Math.min(accesses, seen); k > 0; --k) {
      const row = subsets[k]!;
      for (const [total, ways] of subsets[k - 1]!) {
        const value = Math.min(needed, total + points);
        row.set(value, (row.get(value) ?? 0n) + ways);
      }
    }
  }
  for (const [points, count] of agendaPointCounts)
    for (let n = 0; n < count; n++) add(points);
  if (seen > population) throw Error("rd_window:inventory");
  while (seen < population) add(0);
  const row = subsets[accesses]!;
  return {
    population,
    accesses,
    needed,
    sufficient: row.get(needed) ?? 0n,
    combinations: [...row.values()].reduce((a, b) => a + b, 0n),
  };
}

// Price only one public, affordable R&D breach. Neither a witness for
// maximum points nor the current position proves the complete turn budget.
export function singleRdCombination(input: AiDecisionInput, depth: number) {
  const stock = readCorpRdPointSample(input);
  if (
    !stock ||
    depth < 2 ||
    stock.accesses !== depth ||
    [...stock.agendaPointCounts.keys()].some((points) => points >= stock.needed)
  )
    return;
  const counts = countRdOutcomes(stock);
  if (
    !counts.sufficient ||
    counts.sufficient >= counts.combinations ||
    counts.combinations > BigInt(Number.MAX_SAFE_INTEGER)
  )
    return;
  return {
    population: counts.population,
    accesses: counts.accesses,
    needed: counts.needed,
    sufficient: Number(counts.sufficient),
    combinations: Number(counts.combinations),
  };
}

// One ICE action, then the remaining advances. Keep the cash for those
// advances out of the rez budget. A stop must occur in the next Runner
// window with the actual public preparation clicks and the offered ICE.
export function priceRdInstall(input: AiDecisionInput, action: LegalAction) {
  const v = input.playerView;
  const rd = v.servers.find((s) => s.id === "rd");
  const end = input.legalActions.find(
    (a) => a.type === "end_turn" && a.source === "game_rule",
  );
  if (
    !rd ||
    rd.ice.length ||
    !end ||
    action.type !== "install_card" ||
    action.payload?.placement !== "ice" ||
    action.payload.serverId !== "rd"
  )
    return;
  const before = readCorpActionRiskProjection(input, end);
  const after = readCorpActionRiskProjection(input, action);
  if (
    !before.complete ||
    !before.runnerWindow.complete ||
    !after.complete ||
    !after.runnerWindow.complete
  )
    return;
  const board = after.runnerWindow.projectedView;
  const left = after.projectedView.own.clicks;
  const install = v.own.credits - after.projectedView.own.credits;
  if (
    left !== v.own.clicks - 1 ||
    left < 0 ||
    install < 0 ||
    !board.servers
      .find((s) => s.id === "rd")
      ?.ice.some((c) => c.instanceId === action.source) ||
    after.projectedView.own.credits !== board.own.credits ||
    board.own.credits < left ||
    board.own.agendaPoints !== v.own.agendaPoints
  )
    return;
  const assess = (view: typeof board, advances: number) =>
    assessCorpAgendaProtectionWindow(
      input,
      view,
      "rd",
      {
        creditBreakdown: [
          { reserveId: "remaining_advancement", credits: advances },
        ],
        hardClickReserve: 0,
      },
      { numerator: 0, denominator: 1 },
      0,
      { requireCompleteRezAssessment: true },
    );
  const open = assess(before.runnerWindow.projectedView, 0);
  const guarded = assess(board, left);
  if (
    open.knowledge !== "known" ||
    guarded.knowledge !== "known" ||
    open.rezSearchIncomplete ||
    guarded.rezSearchIncomplete ||
    guarded.totalSelectedAgendaPointCost ||
    !guarded.preservesScoreCreditReserve
  )
    return;
  const prior = open.protection.runnerAccessSuccessProbability;
  if (prior.numerator !== prior.denominator || prior.denominator <= 0) return;
  const rez = guarded.totalSelectedRezCost;
  const cash = board.own.credits - left - rez;
  const stop =
    guarded.fundedProtection &&
    cash >= 0 &&
    guarded.protection.runnerAccessSuccessProbability.numerator === 0 &&
    guarded.selectedRezCosts.some(
      (c) => c.iceInstanceId === action.source && !c.variableRezChoice,
    );
  return { install, rez, cash, stop, board };
}
