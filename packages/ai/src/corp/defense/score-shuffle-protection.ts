import type { AiDecisionInput } from "@netgrid/shared";
import { corpScoreShuffleInventory } from "./corp-central-defense-facts-adapter";
import { corpServerProtectionClaims } from "./corp-server-protection-reserve";

export type ScoreShuffle = Readonly<{
  cardIds: readonly string[];
  creditsBeforePayout: number;
  creditsAfterPayout: number;
  reserved: number;
  hq: { maximumPoints: number; expectedPoints: number };
  rd: { maximumPoints: number; expectedPoints: number };
  terminalTargets: number;
  reducesTerminalTargets: boolean;
  fundedTerminalClaims: number;
  covered: boolean;
}>;

/** Compare the same paid ICE with each possible HQ/R&D inventory. The empty
 * subset is a real alternative. Equal point multisets have identical access
 * and income; keep the first representative in Hand's disposition order. */
export function scoreShuffleAlternatives(
  input: AiDecisionInput,
  agendaId: string,
  rate: number,
  before: number,
  ordered?: readonly string[],
): ScoreShuffle[] {
  const { own, opponent, agendaPointsToWin } = input.playerView;
  if (
    own.corpCreditGainDebt ||
    own.installRezOnlyCredits ||
    own.corpEndTurnCreditObligation?.creditsDue ||
    !Number.isSafeInteger(before) ||
    before < 0
  )
    return [];
  const inventory = corpScoreShuffleInventory(input, agendaId);
  if (!inventory) return [];
  const cards = own.gripOrHq.filter(
    (c) =>
      c.known &&
      c.type === "agenda" &&
      c.instanceId !== agendaId &&
      (!ordered || ordered.includes(c.instanceId)),
  );
  if (!cards.length) return [];
  const index = (id: string) => (ordered ? ordered.indexOf(id) : 0);
  cards.sort(
    (a, b) =>
      index(a.instanceId) - index(b.instanceId) ||
      a.instanceId.localeCompare(b.instanceId),
  );
  const groups = new Map<string, { ids: string[]; points: number[] }>();
  groups.set("", { ids: [], points: [] });
  for (const card of cards) {
    if (!Number.isSafeInteger(card.agendaPoints) || card.agendaPoints! < 0)
      return [];
    for (const group of [...groups.values()]) {
      const points = [...group.points, card.agendaPoints!].sort(
        (a, b) => a - b,
      );
      const key = points.join(",");
      if (!groups.has(key))
        groups.set(key, { ids: [...group.ids, card.instanceId], points });
    }
  }
  const lines: ScoreShuffle[] = [];
  for (const { ids, points } of groups.values()) {
    const exposure = inventory(ids);
    if (!exposure) continue;
    const after = before + rate * points.reduce((a, b) => a + b, 0);
    const claims = corpServerProtectionClaims(input, agendaId, {
      centralOnly: true,
      scoreExposure: exposure,
      includeMaterialTax: true,
      availableCorpCredits: Math.max(own.credits, after),
    });
    let reserved = 0;
    let fundedTerminalClaims = 0;
    for (const c of claims.claims) {
      if (
        (!c.terminal && c.effect === "tax") ||
        reserved + c.credits > Math.max(own.credits, after)
      )
        continue;
      reserved += c.credits;
      if (c.terminal && reserved <= after) fundedTerminalClaims++;
    }
    const terminalTargets = (["hq", "rd"] as const).filter(
      (site) =>
        exposure[site].maximumPoints + opponent.agendaPoints >=
          agendaPointsToWin && !claims.stoppedWithoutRez.includes(site),
    ).length;
    lines.push({
      cardIds: ids,
      creditsBeforePayout: before,
      creditsAfterPayout: after,
      reserved,
      ...exposure,
      terminalTargets,
      fundedTerminalClaims,
      reducesTerminalTargets:
        !!lines.length && terminalTargets < lines[0]!.terminalTargets,
      covered: !claims.unknownServerIds.length && reserved <= after,
    });
  }
  return lines;
}

/** Preserve a protected non-terminal hand by default. For an exposed HQ
 * reduce the number of winning entrances before trading away more agendas. */
export function protectedScoreShuffle(lines: readonly ScoreShuffle[]) {
  const held = lines.find((line) => !line.cardIds.length);
  if (!held) return;
  return lines
    .filter(
      (line) =>
        line.covered &&
        line.cardIds.length &&
        line.terminalTargets <= held.terminalTargets &&
        (!held.covered || line.terminalTargets < held.terminalTargets),
    )
    .sort(
      (a, b) =>
        a.terminalTargets - b.terminalTargets ||
        b.fundedTerminalClaims - a.fundedTerminalClaims ||
        Math.max(a.hq.expectedPoints, a.rd.expectedPoints) -
          Math.max(b.hq.expectedPoints, b.rd.expectedPoints) ||
        a.cardIds.length - b.cardIds.length ||
        a.creditsAfterPayout - b.creditsAfterPayout,
    )[0];
}
