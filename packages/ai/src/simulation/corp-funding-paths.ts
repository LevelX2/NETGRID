import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type {
  CorpTurnForecast,
  CorpTurnOption,
  CorpTurnStep,
} from "@netgrid/engine";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { exactImmediateCreditGainAmount } from "../actions/action-effect-classification";
import { actionClickCost, actionCreditCost } from "../runtime/action-cost";
import { visibleInstalledRoot } from "../runtime/visible-server-cards";
import type { DrawQuote } from "./corp-draw-linear";
import {
  assessDrawWindow,
  remainingAgendaInHq,
  unavailable,
  type DrawProject,
} from "./corp-draw-runner-window";

type Step = Extract<CorpTurnStep, { known: true }>;
type Move = Omit<CorpTurnOption, "matches">;
type Card = {
  kind: "operation" | "payout" | "agenda" | "ice";
  definitionId: number;
  origin: "hq" | "draw" | "installed";
  copy: number;
};
type Source = Card | { kind: "credit" };
type Receipt = Source & { cost: number; cashAfter: number; clicksLeft: number };
export type FundingPath = {
  steps: Receipt[];
  quote: DrawQuote;
  canHold?: boolean | null;
  protection?:
    | {
        status: "known";
        funded: boolean;
        access: number;
        shortBy: number | null;
      }
    | { status: "open"; reason: string };
};

// Branch only on information already available at this node. Further draws
// require a distribution and a new decision, never a peek inside the forecast.
export function fixedIncome(card: VisibleCard) {
  if (card.type !== "operation" || card.definitionId === undefined)
    return false;
  const abilities = planningCardByDefinitionId(card.definitionId)?.engine
    .abilities;
  const play = abilities?.filter((a) => a.kind === "on_play");
  const effect = play?.[0]?.effects[0];
  return (
    play?.length === 1 &&
    play[0]!.effects.length === 1 &&
    effect?.kind === "gain_credits" &&
    effect.per === undefined &&
    effect.recipient !== "runner"
  );
}

// A private instance selects an offer. Only a local copy number is reported.
function sources(project: DrawProject, input: AiDecisionInput, drawn?: string) {
  const view = input.playerView;
  const cards = new Map<string, Card>();
  const copies = new Map<number, number>();
  function add(card: VisibleCard, kind: Card["kind"], origin: Card["origin"]) {
    if (!card.known || card.definitionId === undefined) return;
    const { definitionId, instanceId } = card;
    const copy = (copies.get(definitionId) ?? 0) + 1;
    copies.set(definitionId, copy);
    cards.set(instanceId, { kind, definitionId, origin, copy });
  }
  for (const card of view.own.gripOrHq) {
    const origin = card.instanceId === drawn ? "draw" : "hq";
    if (card.instanceId === project.agenda) add(card, "agenda", origin);
    else if (card.type === "ice") add(card, "ice", origin);
    else if (fixedIncome(card)) add(card, "operation", origin);
  }
  for (const site of view.servers)
    for (const card of visibleInstalledRoot(site))
      if (card.rezzed) add(card, "payout", "installed");
  return cards;
}

function roots(input: AiDecisionInput, forecast: CorpTurnForecast): Move[] {
  return input.legalActions.flatMap((a): Move[] => {
    if (
      a.type !== "gain_credit" &&
      a.type !== "install_card" &&
      a.type !== "play_operation" &&
      !(
        a.type === "activated_card_ability" &&
        !a.payload?.targetCardId &&
        exactImmediateCreditGainAmount(a)
      )
    )
      return [];
    if (
      a.side !== "corp" ||
      a.timingPoint !== "corp_action.main" ||
      a.expiresAtStateVersion !== forecast.version
    )
      throw Error("corp_funding:offer_binding");
    return [
      {
        type: a.type,
        source: a.source,
        server:
          typeof a.payload?.serverId === "string" ? a.payload.serverId : null,
        clicks: actionClickCost(a),
        credits: actionCreditCost(a),
        ...(a.type === "activated_card_ability"
          ? { activation: "payout" as const }
          : {}),
        project: () => forecast.start(a.actionId),
      },
    ];
  });
}

function sourceFor(
  cards: ReadonlyMap<string, Card>,
  move: Move,
  site: string,
): Source | undefined {
  if (move.type === "gain_credit" && move.source === "basic_action")
    return { kind: "credit" };
  const card = cards.get(move.source);
  if (!card) return;
  if (card.kind === "payout")
    return move.activation === "payout" ? card : undefined;
  if (card.kind === "operation")
    return move.type === "play_operation" ? card : undefined;
  return move.type === "install_card" && move.server === site
    ? card
    : undefined;
}

function receipt(before: Step["view"], step: Step, move: Move, source: Source) {
  const a = before.own,
    b = step.view.own;
  const spent = source.kind !== "credit" && source.kind !== "payout";
  const expected = a.gripOrHq.filter(
    (c) => !spent || c.instanceId !== move.source,
  );
  if (
    step.view.stateVersion <= before.stateVersion ||
    b.clicks !== a.clicks - move.clicks ||
    b.stackOrRdCount !== a.stackOrRdCount ||
    b.agendaPoints !== a.agendaPoints ||
    b.installRezOnlyCredits ||
    b.maxHandSize !== a.maxHandSize ||
    expected.length !== a.gripOrHq.length - Number(spent) ||
    expected.length !== b.gripOrHq.length ||
    expected.some((c) => !b.gripOrHq.some((k) => k.instanceId === c.instanceId))
  )
    return false;
  const gross = b.credits - a.credits + move.credits;
  switch (source.kind) {
    case "credit":
      return move.clicks === 1 && move.credits === 0 && gross === 1;
    case "payout":
      return step.activation === "payout" && gross > 0;
    case "operation":
      return gross > 0;
    default:
      return gross === 0;
  }
}

// Rebind an actual newly created remote. A second "new_remote" offer would
// split the project over two different servers.
function targetAfter(
  site: string,
  before: Step["view"],
  after: Step["view"],
  move: Move,
  source: Source,
) {
  if (source.kind !== "agenda" && source.kind !== "ice") return site;
  const sites = after.servers.filter((s) =>
    (source.kind === "ice" ? s.ice : visibleInstalledRoot(s)).some(
      (c) => c.instanceId === move.source,
    ),
  );
  const id = sites[0]?.id;
  if (
    !id ||
    sites.length !== 1 ||
    (site === "new_remote"
      ? before.servers.some((s) => s.id === id)
      : site !== id)
  )
    return;
  return id;
}

function price(
  project: DrawProject,
  inHand: boolean,
  window: Step["runnerWindow"],
  clicks: number,
): Omit<FundingPath, "steps"> {
  if (inHand)
    return { quote: remainingAgendaInHq(project, window, clicks).linear };
  const result = assessDrawWindow(project, window, clicks);
  if (result.status === "open") return { quote: result };
  // This is the independent protection requirement for this exact fort.
  // A positive balance under the joint attack quote cannot certify it.
  const check = result.scoring;
  const protection =
    check.status === "known"
      ? {
          status: check.status,
          funded: check.funded,
          access: check.access,
          shortBy: check.shortBy,
        }
      : check;
  return {
    quote: result.linear,
    canHold: result.defense.status === "known" ? result.defense.funded : null,
    protection,
  };
}

// Each prefix is a separate opportunity to keep the remaining clicks.
// Before a draw, require a real first move. After a draw, keeping is itself
// a continuation. A limit is an unknown branch, not permission to rank a subset.
export function fundingPaths(
  project: DrawProject,
  input: AiDecisionInput,
  forecast: CorpTurnForecast,
  drawn?: string,
) {
  const { playerView: view } = input;
  if (
    forecast.version !== view.stateVersion ||
    input.side !== "corp" ||
    input.matchId !== project.input.matchId
  )
    throw Error("corp_funding:binding");
  const cards = sources(project, input, drawn);
  const paths: FundingPath[] = [];
  const inHand = view.own.gripOrHq.some((c) => c.instanceId === project.agenda);
  const pathLimit = 256;
  let visits = 0;
  function walk(
    before: Step["view"],
    offers: readonly Move[],
    site: string,
    hq: boolean,
    steps: Receipt[],
  ) {
    if (!before.own.clicks) return;
    if (steps.length === 4) {
      paths.push({ steps, quote: unavailable("forecast_depth") });
      return;
    }
    for (const move of offers) {
      const source = sourceFor(cards, move, site);
      if (!source) continue;
      if (++visits > pathLimit) {
        paths.push({ steps, quote: unavailable("funding_path_limit") });
        return;
      }
      if (
        !Number.isSafeInteger(move.clicks) ||
        move.clicks < 1 ||
        move.clicks > before.own.clicks ||
        !Number.isSafeInteger(move.credits) ||
        move.credits < 0 ||
        move.credits > before.own.credits
      ) {
        paths.push({ steps, quote: unavailable("funding_cost") });
        continue;
      }
      const step = move.project();
      if (
        !step.known ||
        step.terminal ||
        !receipt(before, step, move, source)
      ) {
        paths.push({
          steps,
          quote: unavailable(
            !step.known
              ? step.reason
              : step.terminal
                ? "terminal"
                : "funding_effect",
          ),
        });
        continue;
      }
      const target = targetAfter(site, before, step.view, move, source);
      if (!target) {
        paths.push({ steps, quote: unavailable("funding_target") });
        continue;
      }
      const { clicks, credits } = step.view.own;
      const next = [
        ...steps,
        {
          ...source,
          cost: move.credits,
          cashAfter: credits,
          clicksLeft: clicks,
        },
      ];
      const held = hq && source.kind !== "agenda";
      paths.push({
        steps: next,
        ...price(project, held, step.runnerWindow, clicks),
      });
      walk(step.view, step.continuations, target, held, next);
      if (visits > pathLimit) return;
    }
  }
  if (drawn)
    paths.push({
      steps: [],
      ...price(project, inHand, forecast.wait(), view.own.clicks),
    });
  walk(view, roots(input, forecast), project.target, inHand, []);
  if (!paths.length)
    paths.push({ steps: [], quote: unavailable("no_funding_offer") });
  return paths;
}
