import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { projectRunnerVisibleIceDamage } from "../runner-damage-threat-assessment";
import { isVisibleHardEndRunSubroutine } from "./visible-subroutine-semantics";
import type { KnownRezzedIcePathAssessment } from "./visible-run-analysis-contracts";
import type {
  RunnerRunRouteQuote,
  RunnerRunRouteReachability,
} from "./runner-run-route-quote";
import type { VisibleIceRunHazard } from "./visible-run-analysis-contracts";

export type RunnerRedirectOutcome = {
  reachability: RunnerRunRouteReachability | "unknown";
  value: number;
  damage: number;
  coreDamage: number;
  programLossRisk: number;
  lethal: boolean;
  openingDamage?: number;
  openingFlatline?: boolean;
};

type RunnerRedirectDamage = {
  amount: number;
  coreDamage: number;
  flatline: boolean;
};

export function assessRunnerRedirectOutcome(params: {
  accessValue: number;
  route?: RunnerRunRouteQuote;
  opening?: RunnerRedirectDamage;
  pathDamage?: RunnerRedirectDamage;
  hazards?: readonly VisibleIceRunHazard[];
  forcedProgramLoss?: number;
  runEndProgramLoss?: number;
  hasInstalledPrograms?: boolean;
  paymentCost?: number;
  handCount: number;
  openingIceIndex: number;
  openingSubroutineIds: readonly string[];
}): RunnerRedirectOutcome {
  const route = params.route;
  const reachability = route?.reachability ?? "unknown";
  const canAccess =
    reachability === "guaranteed_access" ||
    reachability === "conditional_access";
  const direct = canAccess
    ? (params.pathDamage ?? params.opening)
    : params.opening;
  const isOpeningHazard = (hazard: VisibleIceRunHazard) =>
    hazard.iceIndex === params.openingIceIndex &&
    params.openingSubroutineIds.includes(hazard.subroutineId);
  const hazards =
    params.hazards?.filter(
      (hazard) => hazard.unavoidable && (canAccess || isOpeningHazard(hazard)),
    ) ?? [];
  const openingTraceDamage = hazards
    .filter(isOpeningHazard)
    .reduce((sum, hazard) => sum + (hazard.expectedDamage ?? 0), 0);
  const openingDamage = params.opening
    ? params.opening.amount + openingTraceDamage
    : undefined;
  const openingFlatline =
    params.opening?.flatline === true ||
    (openingDamage !== undefined && openingDamage > params.handCount);
  const traceDamage = hazards.reduce(
    (sum, hazard) => sum + (hazard.expectedDamage ?? 0),
    0,
  );
  const damage = (direct?.amount ?? 0) + traceDamage;
  const coreDamage = direct?.coreDamage ?? 0;
  const programLossRisk =
    (params.forcedProgramLoss ?? 0) +
    (params.runEndProgramLoss ?? 0) +
    (params.hasInstalledPrograms
      ? hazards.filter(({ kind }) => kind === "trace_trash").length
      : 0);
  const lethal =
    openingFlatline || direct?.flatline === true || damage > params.handCount;
  // Credits, grip and installed programs are independent costs of the same
  // line. Unknown ICE stays conditional and carries no invented damage.
  const access = canAccess && route?.fundingGap === 0 ? params.accessValue : 0;
  const uncertainAccess =
    reachability === "conditional_access" && access > 0
      ? Math.max(0, access - 60)
      : access;
  return {
    reachability,
    value:
      uncertainAccess -
      ((route?.knownCost ?? 0) + (params.paymentCost ?? 0)) * 30 -
      damage * 90 -
      coreDamage * 70 -
      programLossRisk * 300,
    damage,
    coreDamage,
    programLossRisk,
    lethal,
    ...(openingDamage !== undefined ? { openingDamage, openingFlatline } : {}),
  };
}

/** Common known-position consequence quote, used both before a run and after
 * the current encounter. The caller supplies the already bound budget and ICE
 * path. No follow-up offer, rez or hidden damage discard is invented. */
export function quoteRunnerRedirectOutcome(params: {
  input: AiDecisionInput;
  ice: readonly VisibleCard[];
  path: KnownRezzedIcePathAssessment;
  route: RunnerRunRouteQuote;
  accessValue: number;
  entryCredits: number;
  handCount: number;
  paymentCost?: number;
  preventedDamagePool?: number;
  accessDamage?: {
    amount: number;
    damageType: "net" | "meat" | "core";
    sourceDefinitionId: number;
  };
}): RunnerRedirectOutcome {
  const { input, ice, path, route } = params;
  const openingIce = ice.at(-1);
  const paidOptions = {
    handCount: params.handCount,
    runDamagePreventionRemaining:
      params.preventedDamagePool ??
      input.playerView.run?.damagePreventionPool?.remaining ??
      0,
    ...(path.paidSubroutineBreaks
      ? { paidSubroutineBreaks: path.paidSubroutineBreaks }
      : {}),
    ...(path.fullyBrokenIceInstanceIds
      ? { fullyBrokenIceInstanceIds: path.fullyBrokenIceInstanceIds }
      : {}),
  };
  const damage = (
    cards: readonly VisibleCard[],
    generalCredits: number,
    includeAccess: boolean,
  ): RunnerRedirectDamage => {
    const quoted = projectRunnerVisibleIceDamage(input, cards, {
      ...paidOptions,
      generalCredits,
      ...(includeAccess && params.accessDamage
        ? { postPathDamage: params.accessDamage }
        : {}),
    });
    return {
      amount: quoted.projectedDamage,
      coreDamage: quoted.projectedCoreDamage,
      flatline: quoted.assessment !== undefined,
    };
  };
  const openingSubroutines = openingIce?.effectiveRunQuote?.subroutines ?? [];
  const firstStop = openingSubroutines.findIndex(
    (subroutine) =>
      isVisibleHardEndRunSubroutine(subroutine) &&
      !path.paidSubroutineBreaks?.some(
        (paid) =>
          paid.iceInstanceId === openingIce?.instanceId &&
          paid.subroutineId === subroutine.id,
      ),
  );
  const openingPrefix = openingSubroutines.slice(
    0,
    firstStop === -1 ? undefined : firstStop,
  );
  const opening = !openingIce
    ? { amount: 0, coreDamage: 0, flatline: false }
    : openingIce.known && openingIce.rezzed && openingIce.effectiveRunQuote
      ? damage(
          [
            {
              ...openingIce,
              effectiveRunQuote: {
                ...openingIce.effectiveRunQuote,
                subroutines: openingPrefix,
              },
            },
          ],
          params.entryCredits,
          false,
        )
      : undefined;
  const forcedProgramLoss =
    openingIce?.rezzed &&
    !path.fullyBrokenIceInstanceIds?.includes(openingIce.instanceId)
      ? openingPrefix.filter(
          (subroutine) =>
            subroutine.type === "trash_installed_program" &&
            subroutine.amount !== 0 &&
            (subroutine.eligibleProgramTargetCount ??
              input.playerView.own.rig?.filter(
                (card) => card.type === "program",
              ).length ??
              0) > 0 &&
            !path.paidSubroutineBreaks?.some(
              (paid) =>
                paid.iceInstanceId === openingIce.instanceId &&
                paid.subroutineId === subroutine.id,
            ),
        ).length
      : 0;
  const hazards =
    path.visibleIceRunHazardsBeforeBlock ?? path.visibleIceRunHazards;
  return assessRunnerRedirectOutcome({
    accessValue: params.accessValue,
    route,
    ...(opening ? { opening } : {}),
    ...(route.reachability !== "no_access"
      ? {
          pathDamage: damage(ice, path.creditsAfterPath, true),
        }
      : {}),
    ...(hazards ? { hazards } : {}),
    ...(params.paymentCost !== undefined
      ? { paymentCost: params.paymentCost }
      : {}),
    runEndProgramLoss: path.runEndTrashSourceIds?.length ?? 0,
    hasInstalledPrograms:
      input.playerView.own.rig?.some(
        (card) => card.type === "program" && card.faceup === true,
      ) === true,
    forcedProgramLoss,
    handCount: params.handCount,
    openingIceIndex: ice.length - 1,
    openingSubroutineIds: openingPrefix.map(({ id }) => id),
  });
}

export function worstRunnerRedirectOutcome(
  outcomes: readonly RunnerRedirectOutcome[],
): RunnerRedirectOutcome | undefined {
  return outcomes.reduce<RunnerRedirectOutcome | undefined>(
    (worst, outcome) =>
      !worst ||
      (outcome.lethal && !worst.lethal) ||
      (outcome.lethal === worst.lethal && outcome.value < worst.value)
        ? outcome
        : worst,
    undefined,
  );
}
