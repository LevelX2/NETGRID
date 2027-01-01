import type { AiDecisionInput } from "@netgrid/shared";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import {
  assessCorpAgendaWindowRisk,
  type CorpAgendaWindowRisk,
} from "./corp-agenda-window-risk";
import { readCorpActionRiskProjection } from "./corp-action-risk-projection";

export type OpeningProtection = Readonly<{
  rez: number;
  maximumPoints: number;
  exposure: number;
  terminal: boolean;
  agendaAccess: number | null;
}>;

export type OpeningDefense = Readonly<{
  runnerClicks: number;
  runnerCredits: number;
  withoutRez: OpeningProtection;
  defenseFirst: OpeningProtection;
  keepingScore: OpeningProtection | null;
}>;

type Known = Extract<CorpAgendaWindowRisk, { knowledge: "known" }>;
type Assessment =
  | { known: true; profile: OpeningDefense }
  | { known: false; reason: string };

function summarize(
  risk: Known,
  agendaFort: string | undefined,
): OpeningProtection {
  let agendaAccess: number | null = null;
  if (agendaFort !== undefined) {
    const p = risk.servers.find(
      (s) => s.serverId === agendaFort,
    )?.accessProbability;
    if (!p || p.denominator <= 0)
      throw Error("corp_turn:missing_agenda_exposure");
    agendaAccess = p.numerator / p.denominator;
  }
  return {
    rez: risk.jointRezCredits,
    maximumPoints: risk.maximumAccessiblePoints,
    exposure: risk.conditionalPointExposure,
    terminal: risk.terminalAccessPossible,
    agendaAccess,
  };
}

// One budget for all credible attacks, with a separate price for preserving
// the scoring window. Among equal protections use the cheapest commitment.
function compare(a: OpeningProtection, b: OpeningProtection) {
  return (
    Number(a.terminal) - Number(b.terminal) ||
    a.exposure - b.exposure ||
    (a.agendaAccess ?? 0) - (b.agendaAccess ?? 0) ||
    a.maximumPoints - b.maximumPoints ||
    a.rez - b.rez
  );
}

export function assessOpeningDefense(
  input: AiDecisionInput,
  scoreReserve: number,
): Assessment {
  const end = input.legalActions.find(
    (a) => a.type === "end_turn" && a.source === "game_rule",
  );
  if (!end || input.side !== "corp" || input.playerView.own.clicks !== 0)
    return { known: false, reason: "missing_closing_window" };
  const projection = readCorpActionRiskProjection(input, end);
  if (!projection.complete || !projection.runnerWindow.complete)
    return { known: false, reason: "missing_runner_window" };
  const view = projection.runnerWindow.projectedView;
  if (view.own.credits !== input.playerView.own.credits)
    return { known: false, reason: "closing_cash_changed" };
  return priceRunnerWindow(
    {
      ...input,
      playerView: { ...view, legalActions: [], publicEvents: [] },
      legalActions: [],
    },
    scoreReserve,
  );
}

// Restricted to the three-click opening. Enumerate physical copies rather
// than pricing every server independently against the entire treasury.
export function priceRunnerWindow(
  input: AiDecisionInput,
  scoreReserve: number,
): Assessment {
  const v = input.playerView;
  if (
    input.side !== "corp" ||
    v.side !== "corp" ||
    v.activeSide !== "runner" ||
    v.timingPoint !== "runner_action.main" ||
    !Number.isSafeInteger(scoreReserve) ||
    scoreReserve < 0 ||
    !Number.isSafeInteger(v.opponent.clicks) ||
    v.opponent.clicks <= 0
  )
    return { known: false, reason: "window_binding" };
  const forts = v.servers.filter((s) =>
    visibleInstalledRoot(s).some((c) => c.type === "agenda"),
  );
  const ice = v.servers.flatMap((s) =>
    s.ice.filter((c) => !c.rezzed).map((c) => ({ server: s.id, card: c })),
  );
  if (forts.length > 1 || ice.length > 3)
    return { known: false, reason: "opening_scope" };
  const choices = [{ cost: 0, sources: new Set<string>() }];
  const seen = new Set<string>();
  for (const { server, card } of ice) {
    const q = card.effectiveRezCostQuote;
    if (
      !card.known ||
      seen.has(card.instanceId) ||
      !q?.complete ||
      q.context !== "installed" ||
      q.cardId !== card.instanceId ||
      q.targetServerId !== server ||
      q.projectedServerId !== server ||
      q.expiresAtStateVersion !== v.stateVersion ||
      q.costKind !== "fixed" ||
      q.mandatoryAdditionalCosts?.agendaPoints !== 0 ||
      !Number.isSafeInteger(q.finalCredits) ||
      q.finalCredits < 0
    )
      return { known: false, reason: "runner_window_rez_quote" };
    seen.add(card.instanceId);
    for (const old of choices.slice()) {
      const cost = old.cost + q.finalCredits;
      if (cost <= v.own.credits)
        choices.push({
          cost,
          sources: new Set([...old.sources, card.instanceId]),
        });
    }
  }
  const profiles: OpeningProtection[] = [];
  for (const choice of choices) {
    const risk = assessCorpAgendaWindowRisk(input, 0, choice.sources);
    if (risk.knowledge !== "known")
      return { known: false, reason: risk.reason };
    if (risk.jointRezCredits > choice.cost)
      throw Error("corp_turn:joint_rez_overrun");
    profiles.push(summarize(risk, forts[0]?.id));
  }
  const withoutRez = profiles[0]!;
  profiles.sort(compare);
  return {
    known: true,
    profile: {
      runnerCredits: v.opponent.credits,
      runnerClicks: v.opponent.clicks,
      withoutRez,
      defenseFirst: profiles[0]!,
      keepingScore:
        profiles.find((x) => x.rez + scoreReserve <= v.own.credits) ?? null,
    },
  };
}
