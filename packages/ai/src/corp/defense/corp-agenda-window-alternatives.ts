import type { AiDecisionInput } from "@netgrid/shared";
import { agendaAccessEntries } from "./agenda-access-budget";
import { compareExactProbabilities } from "../../runtime/corp-score-protection-assessment";
import {
  assessCorpAgendaWindowRisk,
  bindAgendaDefenseWindow,
  type AgendaRezLedger,
  type CorpAgendaWindowRisk,
  type AgendaRiskNotes,
  type AgendaRiskObstacle,
} from "./corp-agenda-window-risk";

export type JointBill = Extract<AgendaRiskObstacle, { kind: "joint_budget" }>;
type DefenseBasis =
  | JointBill
  | {
      kind: "funded";
      risk: Extract<CorpAgendaWindowRisk, { knowledge: "known" }>;
    };
const sourceLimit = 7;

// Bind the unrestricted bill and its counterfactuals to the very same
// projected board. No branch-specific receipt can be supplied by a caller.
export function agendaDefenseOffers(
  input: AiDecisionInput,
  notes: AgendaRiskNotes,
  scope: "board" | "access_only" = "board",
) {
  const ledger: AgendaRezLedger = new WeakMap();
  const risk = assessCorpAgendaWindowRisk(input, 0, undefined, notes, ledger);
  // A zero total can still include a free activation. Only an empty
  // selection already represents full restraint.
  const basis =
    risk.knowledge === "unknown"
      ? notes.get(risk)
      : ledger.get(risk)!.size
        ? { kind: "funded" as const, risk }
        : undefined;
  if (!basis || basis.kind === "protection") return { risk };
  const sets = enumerate(input, basis, notes.economy, ledger, scope);
  return { risk, offers: { basis, sets, ledger } };
}

// An alternative which restores a score deadline may not quietly
// substitute a loss at some other site for the same global point bound.
export function preservesAgendaAccess(
  original: Extract<CorpAgendaWindowRisk, { knowledge: "known" }>,
  proposed: Extract<CorpAgendaWindowRisk, { knowledge: "known" }>,
) {
  return (
    proposed.maximumAccessiblePoints <= original.maximumAccessiblePoints &&
    proposed.conditionalPointExposure <= original.conditionalPointExposure &&
    original.servers.every((before) => {
      const after = proposed.servers.find(
        (s) => s.serverId === before.serverId,
      );
      if (!after) return false;
      const order = compareExactProbabilities(
        after.accessProbability,
        before.accessProbability,
      );
      return order !== undefined && order <= 0;
    })
  );
}

// Shared Defense quotes. The eligible set is a permission, not an
// instruction to rez. The normal protection owner chooses the actual bill.
export function quoteAgendaDefenseSets(
  input: AiDecisionInput,
  bill: JointBill,
  economy?: AgendaRiskNotes["economy"],
) {
  return enumerate(input, bill, economy, new WeakMap());
}

function enumerate(
  input: AiDecisionInput,
  bill: DefenseBasis,
  economy: AgendaRiskNotes["economy"],
  ledger: AgendaRezLedger,
  scope: "board" | "access_only" = "board",
) {
  const view = input.playerView;
  const available = view.own.credits;
  const reserve =
    bill.kind === "funded" ? bill.risk.reservedScoreCredits : bill.reserve;
  if (
    input.side !== "corp" ||
    view.activeSide !== "runner" ||
    view.timingPoint !== "runner_action.main" ||
    (bill.kind === "funded"
      ? bill.risk.stateVersion !== view.stateVersion
      : bill.available !== available ||
        bill.shortfall <= 0 ||
        bill.shortfall !== bill.rez + reserve - available)
  )
    throw Error("corp_rez_review:window");

  // A measured end with only held agendas buys no hypothetical protection
  // at a vacant fort. Use the same physical entries as assessBudget,
  // including off-server access. Recompute after any later installation.
  const entries =
    scope === "access_only" ? agendaAccessEntries(input).entries : undefined;
  if (scope === "access_only" && !entries)
    throw Error("corp_rez_review:access_entries");
  const targets = entries ? entries.map((e) => e.server) : view.servers;
  const sources = targets.flatMap((server) =>
    server.ice
      .filter((ice) => !ice.rezzed)
      .map((ice) => ({ source: ice.instanceId, server: server.id })),
  );
  const ids = sources.map((s) => s.source);
  if (new Set(ids).size !== ids.length || ids.some((id) => !id))
    throw Error("corp_rez_review:source");
  const base = {
    version: view.stateVersion,
    available,
    reserve,
    sources,
  };
  if (sources.length > sourceLimit)
    return { ...base, kind: "limit" as const, sourceLimit };

  const notes: AgendaRiskNotes = new WeakMap();
  if (economy) notes.economy = economy;
  const assess = bindAgendaDefenseWindow(input, reserve, notes, ledger);
  const count = 2 ** sources.length;
  const rows = Array.from({ length: count }, (_, mask) => {
    const eligible = ids.filter((_, i) => mask & (1 << i));
    const permitted = new Set(eligible);
    // A paid, unrestricted quote and its ledger already belong to this window.
    const risk =
      mask === count - 1 && bill.kind === "funded"
        ? bill.risk
        : assess(permitted);
    if (risk.stateVersion !== base.version)
      throw Error("corp_rez_review:version");
    const note = notes.get(risk);
    // Allowing every source must reproduce the exact original obstacle.
    if (
      bill.kind === "joint_budget" &&
      mask === count - 1 &&
      (note?.kind !== "joint_budget" ||
        note.rez !== bill.rez ||
        note.items.length !== bill.items.length ||
        !note.items.every((a, i) => {
          const b = bill.items[i]!;
          return (
            a.source === b.source &&
            a.server === b.server &&
            a.credits === b.credits
          );
        }))
    )
      throw Error("corp_rez_review:original");
    if (risk.knowledge === "unknown")
      return note?.kind === "joint_budget"
        ? {
            mask,
            eligible,
            kind: "unfunded" as const,
            shortfall: note.shortfall,
            selected: note.items,
          }
        : { mask, eligible, kind: "open" as const, reason: risk.reason };

    const costs = ledger.get(risk);
    if (!costs) throw Error("corp_rez_review:missing_receipt");
    const selected = Array.from(costs, ([source, credits]) => {
      const match = sources.find((s) => s.source === source);
      if (!match || !permitted.has(source))
        throw Error("corp_rez_review:foreign_source");
      return { ...match, credits };
    });
    if (
      risk.reservedScoreCredits !== reserve ||
      selected.reduce((sum, item) => sum + item.credits, 0) !==
        risk.jointRezCredits ||
      risk.jointRezCredits + reserve > available
    )
      throw Error("corp_rez_review:price");
    return {
      mask,
      eligible,
      kind: "quoted" as const,
      selected,
      rez: risk.jointRezCredits,
      risk,
      maximum: risk.maximumAccessiblePoints,
      exposure: risk.conditionalPointExposure,
      terminal: risk.terminalAccessPossible,
      servers: risk.servers,
      uncertainties: risk.uncertainties,
    };
  });

  return { ...base, kind: "enumerated" as const, rows };
}

// A protected transfer from HQ may compete against a *payable* hold
// even when all individual requests together exceed cash. Keep one
// complete budget, never independent minima from different subsets.
export function safestFundedHold(input: AiDecisionInput, bill: JointBill) {
  const sets = quoteAgendaDefenseSets(input, bill);
  if (sets.kind === "limit" || sets.rows.some((row) => row.kind === "open"))
    return;
  return sets.rows
    .filter((row) => row.kind === "quoted")
    .sort(
      (a, b) =>
        Number(a.terminal) - Number(b.terminal) ||
        a.maximum - b.maximum ||
        a.exposure - b.exposure ||
        a.rez - b.rez ||
        a.mask - b.mask,
    )[0]?.risk;
}

export function inspectAgendaDefenseSets(
  input: AiDecisionInput,
  target: string,
  bill: JointBill,
) {
  const result = quoteAgendaDefenseSets(input, bill);
  if (result.kind === "limit") return { ...result, target };
  const { rows: quotes, ...rest } = result;
  const base = { ...rest, target };
  const rows = quotes.map((q) => {
    if (q.kind !== "quoted") return q;
    const { risk, ...receipt } = q;
    const local = risk.servers.find((s) => s.serverId === target);
    if (!local) throw Error("corp_rez_review:missing_receipt");
    return { ...receipt, access: local.accessProbability };
  });
  // Independent extrema are not necessarily attainable together.
  const quoted = rows.filter((row) => row.kind === "quoted");
  const minimumAccess = quoted.reduce<(typeof quoted)[number] | null>(
    (best, row) => {
      if (!best) return row;
      const cmp = compareExactProbabilities(row.access, best.access);
      if (cmp === undefined) throw Error("corp_rez_review:probability");
      return cmp < 0 || (cmp === 0 && row.rez < best.rez) ? row : best;
    },
    null,
  );
  return {
    ...base,
    kind: "enumerated" as const,
    rows,
    quoted: quoted.length,
    unfunded: rows.filter((row) => row.kind === "unfunded").length,
    open: rows.filter((row) => row.kind === "open").length,
    minimumAccessMask: minimumAccess?.mask ?? null,
    minimumMaximum: quoted.length
      ? Math.min(...quoted.map((r) => r.maximum))
      : null,
    blocksTerminal: quoted.filter((row) => !row.terminal).length,
    blocksTarget: quoted.filter((row) => row.access.numerator === 0).length,
    blocksBoth: quoted.filter(
      (row) => !row.terminal && row.access.numerator === 0,
    ).length,
  };
}
