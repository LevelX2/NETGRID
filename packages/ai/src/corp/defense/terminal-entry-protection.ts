import {
  compareExactProbabilities,
  type KnownCorpScoreProtectionAssessment,
} from "../../runtime/corp-score-protection-assessment";

type AccessPath = Pick<
  KnownCorpScoreProtectionAssessment,
  "runnerAccessSuccessProbability" | "runnerCreditsRemainingOnBestAccessPath"
>;

export type TerminalEntryProtection = Readonly<{
  access: AccessPath;
  rezCredits: number;
  rezAgendaPoints: number;
}>;

type TerminalEntryInstallation = Readonly<{
  serverId: string;
  access: AccessPath;
  creditsAfterDefense: number;
  agendaPointsAfterDefense: number;
  scoreReserveCredits: number;
}>;

/** Compare the weakest funded entrance first and retain the other entrances' reservations. */
export function strongerFundedTerminalEntry<
  T extends TerminalEntryInstallation,
>(
  entrances: ReadonlyMap<string, TerminalEntryProtection>,
  primary: T,
  alternatives: readonly T[],
): T | undefined {
  const primaryDefense = jointDefense(entrances, primary);
  if (!primaryDefense) return undefined;
  let best = primary;
  let bestDefense = primaryDefense;
  for (const candidate of alternatives) {
    const entrance = entrances.get(candidate.serverId);
    if (!entrance || compareAccess(entrance.access, candidate.access) !== 1)
      continue;
    const defense = jointDefense(entrances, candidate);
    if (
      !defense ||
      defense.credits <
        Math.max(candidate.scoreReserveCredits, primaryDefense.credits) ||
      defense.agendaPoints < Math.max(0, primaryDefense.agendaPoints) ||
      comparePaths(defense.paths, bestDefense.paths) !== -1
    ) {
      continue;
    }
    best = candidate;
    bestDefense = defense;
  }
  return best === primary ? undefined : best;
}

function jointDefense(
  entrances: ReadonlyMap<string, TerminalEntryProtection>,
  installation: TerminalEntryInstallation,
) {
  if (!entrances.has(installation.serverId)) return undefined;
  const paths: AccessPath[] = [];
  let credits = installation.creditsAfterDefense;
  let agendaPoints = installation.agendaPointsAfterDefense;
  for (const [serverId, current] of entrances) {
    if (serverId === installation.serverId) {
      paths.push(installation.access);
    } else {
      paths.push(current.access);
      credits -= current.rezCredits;
      agendaPoints -= current.rezAgendaPoints;
    }
  }
  if (paths.some((path) => compareAccess(path, path) === undefined))
    return undefined;
  paths.sort((left, right) => compareAccess(right, left)!);
  return { paths, credits, agendaPoints };
}

function comparePaths(
  left: readonly AccessPath[],
  right: readonly AccessPath[],
) {
  for (const [index, path] of left.entries()) {
    const comparison = compareAccess(path, right[index]!);
    if (comparison !== 0) return comparison;
  }
  return 0;
}

function compareAccess(
  left: AccessPath,
  right: AccessPath,
): -1 | 0 | 1 | undefined {
  const odds = compareExactProbabilities(
    left.runnerAccessSuccessProbability,
    right.runnerAccessSuccessProbability,
  );
  if (odds !== 0 || left.runnerAccessSuccessProbability.numerator === 0)
    return odds;
  const difference =
    left.runnerCreditsRemainingOnBestAccessPath -
    right.runnerCreditsRemainingOnBestAccessPath;
  if (!Number.isSafeInteger(difference)) return undefined;
  return difference > 0 ? 1 : difference < 0 ? -1 : 0;
}
