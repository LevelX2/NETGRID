import { decisionDerivedValue } from "../../decision-derived-cache";
import { assessCorpScoreProtection } from "../../runtime/corp-score-protection-assessment";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { isRemoteServerId } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import type { CorpAmbushSignal } from "../../plans/corp-tactical-plan-contracts";

function readAmbushDefinition(definitionId: number) {
  const hint = AI_HINTS_BY_CARD.get(definitionId);
  const strategyBound =
    hint?.strategyAnchors?.includes("corp.ambush_bluff") === true ||
    hint?.lineSupport?.includes("corp.ambush_bluff") === true;
  const accessEffect =
    hint?.conditions?.some(
      (condition) => condition.kind === "requires_accessed_card",
    ) === true &&
    hint?.effects?.some(
      (effect) =>
        effect.timing === "on_access" &&
        [
          "ambush",
          "access_punish",
          "damage",
          "hardware_trash",
          "program_trash",
        ].includes(effect.kind),
    ) === true;
  return { strategyBound, accessEffect };
}

// The same definition can have multiple hand copies, sites and owners.
// Only its card facts are shared. Strategy support can vary with the action.
export function definitionSupportsAmbushPlan(
  input: AiDecisionInput,
  definitionId: number,
  support?: ActionSemanticCandidate["strategySupport"],
) {
  const definitions = decisionDerivedValue(
    input,
    readAmbushDefinition,
    () => new Map<number, ReturnType<typeof readAmbushDefinition>>(),
  );
  let profile = definitions.get(definitionId);
  if (!profile) {
    profile = readAmbushDefinition(definitionId);
    definitions.set(definitionId, profile);
  }
  return (
    profile.accessEffect &&
    (profile.strategyBound ||
      support?.some((s) => s.strategyId === "corp.ambush_bluff") === true)
  );
}

export function corpCandidateIsAmbushInstall(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): boolean {
  return (
    candidate.semanticActionType === "install.card" &&
    !!candidate.sourceCardInstanceId &&
    !!candidate.sourceDefinitionId &&
    definitionSupportsAmbushPlan(
      input,
      candidate.sourceDefinitionId,
      candidate.strategySupport,
    )
  );
}

export function ambushInstallInventory(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
) {
  const installed = new Set(
    input.playerView.servers.flatMap((server) =>
      isRemoteServerId(server.id)
        ? server.root.map((card) => card.definitionId)
        : [],
    ),
  );
  const bySource = new Map<string, ActionSemanticCandidate[]>();
  for (const candidate of candidates) {
    if (!corpCandidateIsAmbushInstall(input, candidate)) continue;
    const source = candidate.sourceCardInstanceId!;
    const list = bySource.get(source);
    if (list) list.push(candidate);
    else bySource.set(source, [candidate]);
  }
  return {
    duplicates: (card: VisibleCard) => installed.has(card.definitionId),
    forSource: (id: string) => bySource.get(id) ?? [],
  };
}

// A new remote acquires a concrete server ID only on execution.
export function ambushSiteKey(source: string, site: string) {
  return site === "new_remote" ? source : `${source}:${site}`;
}

export function ambushFundingNeedId(signal: CorpAmbushSignal) {
  const purpose =
    (signal.defenseNeed?.fundingGap ?? 0) > 0
      ? "ambush-defense-funding"
      : "ambush-funding";
  return `${purpose}:${ambushSiteKey(signal.sourceInstanceId, signal.serverId)}`;
}

function readAccess(
  input: AiDecisionInput,
  server: AiDecisionInput["playerView"]["servers"][number],
) {
  const view = input.playerView;
  return assessCorpScoreProtection({
    serverIce: server.ice,
    runnerRig: view.opponent.rig ?? [],
    runnerSetAside: view.specialZones?.setAside ?? [],
    ...(view.opponent.memoryUsed !== undefined
      ? { runnerMemoryUsed: view.opponent.memoryUsed }
      : {}),
    ...(view.opponent.memoryLimit !== undefined
      ? { runnerMemoryLimit: view.opponent.memoryLimit }
      : {}),
    runnerCredits: view.opponent.credits,
    runnerRunOnlyCredits: view.runnerNextRunBadPublicityCredits ?? 0,
    runnerCreditPoolHorizon: "next_runner_turn",
    maximumRunnerAccessSuccessProbability: { numerator: 1, denominator: 2 },
  });
}

/** Only the visible route is shared, never a choice or a reserved budget. */
export function ambushSiteAccess(
  input: AiDecisionInput,
  server: AiDecisionInput["playerView"]["servers"][number],
) {
  const sites = decisionDerivedValue(
    input,
    readAccess,
    () => new Map<string, ReturnType<typeof readAccess>>(),
  );
  const known = sites.get(server.id);
  if (known) return known;
  const access = readAccess(input, server);
  sites.set(server.id, access);
  return access;
}
