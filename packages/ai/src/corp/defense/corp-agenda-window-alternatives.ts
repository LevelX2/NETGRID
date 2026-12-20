import type { AiDecisionInput } from "@netgrid/shared";
import { compareExactProbabilities } from "../../runtime/corp-score-protection-assessment";
import {
  assessCorpAgendaWindowRisk,
  type AgendaRezLedger,
  type AgendaRiskNotes,
  type AgendaRiskObstacle,
} from "./corp-agenda-window-risk";

type JointBill = Extract<AgendaRiskObstacle, { kind: "joint_budget" }>;
const sourceLimit = 7;

/** Private post-game diagnostic only. A set permits sources. The defense
 * owner still chooses locally, including replacements and variable prices.
 * This never substitutes a partial result for an unknown strategic quote. */
export function inspectAgendaDefenseSets(
  input: AiDecisionInput,
  target: string,
  bill: JointBill,
) {
  const view = input.playerView;
  if (
    input.side !== "corp" ||
    view.activeSide !== "runner" ||
    view.timingPoint !== "runner_action.main" ||
    bill.available !== view.own.credits ||
    bill.shortfall <= 0 ||
    bill.shortfall !== bill.rez + bill.reserve - bill.available
  )
    throw Error("corp_rez_review:window");

  const sources = view.servers.flatMap((server) =>
    server.ice
      .filter((ice) => !ice.rezzed)
      .map((ice) => ({ source: ice.instanceId, server: server.id })),
  );
  const ids = sources.map((s) => s.source);
  if (new Set(ids).size !== ids.length || ids.some((id) => !id))
    throw Error("corp_rez_review:source");
  const base = {
    version: view.stateVersion,
    target,
    available: bill.available,
    reserve: bill.reserve,
    sources,
  };
  if (sources.length > sourceLimit)
    return { ...base, kind: "limit" as const, sourceLimit };

  const notes: AgendaRiskNotes = new WeakMap();
  const ledger: AgendaRezLedger = new WeakMap();
  const count = 2 ** sources.length;
  const rows = Array.from({ length: count }, (_, mask) => {
    const eligible = ids.filter((_, i) => mask & (1 << i));
    const permitted = new Set(eligible);
    const risk = assessCorpAgendaWindowRisk(
      input,
      bill.reserve,
      permitted,
      notes,
      ledger,
    );
    if (risk.stateVersion !== base.version)
      throw Error("corp_rez_review:version");
    const note = notes.get(risk);
    // Allowing every source must reproduce the exact original obstacle.
    if (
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

    const local = risk.servers.find((s) => s.serverId === target);
    const costs = ledger.get(risk);
    if (!local || !costs) throw Error("corp_rez_review:missing_receipt");
    const selected = Array.from(costs, ([source, credits]) => {
      const match = sources.find((s) => s.source === source);
      if (!match || !permitted.has(source))
        throw Error("corp_rez_review:foreign_source");
      return { ...match, credits };
    });
    if (
      risk.reservedScoreCredits !== bill.reserve ||
      selected.reduce((sum, item) => sum + item.credits, 0) !==
        risk.jointRezCredits ||
      risk.jointRezCredits + bill.reserve > bill.available
    )
      throw Error("corp_rez_review:price");
    return {
      mask,
      eligible,
      kind: "quoted" as const,
      selected,
      rez: risk.jointRezCredits,
      access: local.accessProbability,
      maximum: risk.maximumAccessiblePoints,
      exposure: risk.conditionalPointExposure,
      terminal: risk.terminalAccessPossible,
      servers: risk.servers,
      uncertainties: risk.uncertainties,
    };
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
