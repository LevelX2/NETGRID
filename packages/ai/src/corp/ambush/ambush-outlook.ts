import type { AiDecisionInput, PlayerView, VisibleCard } from "@netgrid/shared";
import { isRemoteServerId } from "@netgrid/shared";
import { reconstructBeliefState } from "../../belief-state";
import type { CorpAmbushSignal } from "../../plans/corp-tactical-plan-contracts";
import { accessEffectsInZone } from "../../runtime/corp-access-effects";
import { projectKnownCorpCardAccessEffect } from "../../runtime/known-corp-card-access-effect-projection";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import { legalActionResourceCost } from "../../runtime/action-cost";
import {
  accessBudget,
  accessExposure,
  accessInstallPreparation,
  ambushInstallExposure,
  type AmbushInstallExposure,
} from "./ambush-access-facts";
import { ambushSiteAccess } from "./ambush-install-facts";

type Board = Omit<PlayerView, "legalActions" | "publicEvents">;
type Site = Board["servers"][number];

// The owner's heuristic is not an outcome of an access.
function consequence({
  threat: _priority,
  ...observed
}: ReturnType<typeof accessExposure>) {
  return observed;
}

export function offeredAccess({
  installed,
  forgoneInHq,
  ...terms
}: AmbushInstallExposure) {
  return {
    ...terms,
    installed: consequence(installed),
    forgoneInHq: consequence(forgoneInHq),
  };
}

// No owner claim or reserved budget is inferred from this quote. Even a
// deferred direct install has a destination, a cost and a displaced HQ effect.
export function directPlacementAccess(
  input: AiDecisionInput,
  action: AiDecisionInput["legalActions"][number],
) {
  if (
    action.type !== "install_card" ||
    action.payload?.placement !== "root" ||
    typeof action.payload.serverId !== "string"
  )
    return;
  const source = input.playerView.own.gripOrHq.find(
    (c) => c.instanceId === action.source,
  );
  if (!source?.known || !source.definitionId) return;
  const effects = accessEffectsInZone(source.definitionId, "installed");
  if (!effects.length) return;
  const cost = legalActionResourceCost(action, "credits");
  const prep =
    cost !== undefined &&
    accessInstallPreparation(
      input,
      source,
      action,
      action.payload.serverId,
      effects,
      cost,
      0,
    );
  return prep && cost !== undefined
    ? offeredAccess(ambushInstallExposure(input, source)(cost, prep))
    : { status: "unknown" as const };
}

function location(site: Site | undefined) {
  return !site
    ? "hand"
    : isRemoteServerId(site.id)
      ? "remote"
      : site.id === "hq"
        ? "hq"
        : site.id === "rd"
          ? "rd"
          : "archives";
}

function visibleRoute(input: AiDecisionInput, site: Site) {
  const route = ambushSiteAccess(input, site);
  return route.knowledge === "known"
    ? {
        reachable: route.runnerAccessSuccessProbability.numerator > 0,
        creditsLeft: route.runnerCreditsRemainingOnBestAccessPath,
      }
    : null;
}

// Collect by physical source BEFORE applying a plan's admission rules. A
// funding offer, legal direct install or later replacement may have a
// different owner. Only anonymous consequences leave this closure.
export function prepareAmbushReview(
  input: AiDecisionInput,
  signals: readonly CorpAmbushSignal[],
) {
  const subjects = new Map<
    string,
    {
      card: VisibleCard;
      site?: Site;
      purpose: NonNullable<CorpAmbushSignal["patternKind"]>;
    }
  >();
  function track(card: VisibleCard, site?: Site) {
    if (!card.known || !card.definitionId) return;
    const signal = signals.find((s) => s.sourceInstanceId === card.instanceId);
    if (
      !signal &&
      !accessEffectsInZone(card.definitionId, "installed").length &&
      !accessEffectsInZone(card.definitionId, "hq").length
    )
      return;
    subjects.set(card.instanceId, {
      card,
      ...(site ? { site } : {}),
      purpose: signal?.patternKind ?? "access_ambush",
    });
  }
  for (const card of input.playerView.own.gripOrHq) track(card);
  for (const site of input.playerView.servers)
    for (const card of visibleInstalledRoot(site)) track(card, site);
  if (!subjects.size) return;
  const memory =
    reconstructBeliefState(input).corpOpponentModel?.runnerKnownCorpCardMemory;
  return (view: Board, window: Board | undefined, defense: number | null) => {
    const board = window ?? view;
    const current = accessBudget({
      ...input,
      legalActions: [],
      playerView: { ...board, legalActions: [], publicEvents: [] },
    });
    const general = current.playerView.own.credits;
    const installed = new Map<string, { site: Site; card: VisibleCard }>();
    for (const site of board.servers)
      for (const card of visibleInstalledRoot(site))
        if (subjects.has(card.instanceId))
          installed.set(card.instanceId, { site, card });
    return Array.from(subjects, ([id, prior]) => {
      const here = installed.get(id);
      const site = here?.site;
      const card =
        here?.card ?? board.own.gripOrHq.find((c) => c.instanceId === id);
      const change =
        !card || (!site && prior.site)
          ? ("released" as const)
          : site && prior.site?.id !== site.id
            ? ("placed" as const)
            : site &&
                (prior.card.advancementCounters ?? 0) !==
                  (card.advancementCounters ?? 0)
              ? ("developed" as const)
              : site && prior.card.rezzed !== card.rezzed
                ? ("activation" as const)
                : ("held" as const);
      const evidence =
        site && prior.site?.id === site.id
          ? memory?.find(
              (e) =>
                e.area === "root" &&
                e.serverId === site.id &&
                e.cardInstanceId === id &&
                e.definitionId === card?.definitionId,
            )
          : undefined;
      const exposure =
        card?.known && card.definitionId
          ? projectKnownCorpCardAccessEffect({
              input: current,
              sourceCard: card,
              sourceDefinitionId: card.definitionId,
              zone: site ? "installed" : "hq",
            })
          : undefined;
      const payment = exposure?.activationCreditCost;
      // The runner window has already expired temporary credits. No
      // voluntary activation, ICE purchase or access payment is booked.
      return {
        purpose: prior.purpose,
        agenda: prior.card.type === "agenda",
        change,
        from: location(prior.site),
        to: card ? location(site) : null,
        occupiesSlot:
          !!site && (card?.type === "asset" || card?.type === "agenda"),
        counters: card?.advancementCounters ?? 0,
        rezzed: card?.rezzed ?? false,
        revealedBy: card?.rezzed
          ? ("public_rez" as const)
          : (evidence?.learnedBy ?? null),
        route: site ? visibleRoute(current, site) : null,
        withoutAccess: { payment: 0, available: window ? general : null },
        onAccess: exposure
          ? {
              ...consequence(accessExposure(current, exposure)),
              affordable: exposure.corpCanPayActivation ?? null,
              gapAfterDefense:
                payment !== undefined && defense !== null
                  ? Math.max(0, payment + defense - general)
                  : null,
            }
          : null,
      };
    });
  };
}

type AmbushPosition = ReturnType<
  NonNullable<ReturnType<typeof prepareAmbushReview>>
>;

// This is a property of the measured path, including later moves. An
// incidental effect on a scoring agenda is not the price of scoring it.
export function preparesAmbush(after: {
  readonly ambush?: readonly Pick<
    AmbushPosition[number],
    "change" | "agenda"
  >[];
}) {
  return (
    after.ambush?.some(
      (a) =>
        !a.agenda &&
        (a.change === "placed" ||
          a.change === "developed" ||
          a.change === "activation"),
    ) === true
  );
}
