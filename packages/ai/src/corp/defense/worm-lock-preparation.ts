import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { currentRunEncounterPath } from "../../run-analysis/current-run-path-context";
import { assessCorpScoreProtection } from "../../runtime/corp-score-protection-assessment";
import { blocksWorms } from "../../runtime/corp-worm-lock";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import type { CorpExactCardRezSupportAssessment } from "./defense-runtime-types";

/** A free root rez may open a stop on an active inner layer. Pay for the
 * actual outside variant only when needed to consume the first bypass.
 * The next decision must obtain a fresh legal ICE offer. */
export function wormLockPreparation(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  source: VisibleCard,
  serverId: string,
): CorpExactCardRezSupportAssessment | undefined {
  const { run, own, stateVersion, timingPoint, opponent } = input.playerView;
  if (
    !blocksWorms(source) ||
    source.rezzed !== false ||
    !run ||
    run.attackedServerId !== serverId ||
    run.position?.kind !== "ice" ||
    run.phase !== "approach_ice" ||
    candidate.stateVersion !== stateVersion
  )
    return;
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  const server = input.playerView.servers.find((s) => s.id === serverId);
  if (
    !server ||
    action?.type !== "rez_card" ||
    action.source !== source.instanceId ||
    action.expiresAtStateVersion !== stateVersion ||
    action.timingPoint !== timingPoint ||
    action.costs.some((c) => Object.values(c).some((v) => v !== 0)) ||
    action.choiceRequirements?.length
  )
    return;
  const root = visibleInstalledRoot(server);
  if (!root.some((c) => c.instanceId === source.instanceId)) return;
  const outer = server.ice[run.position.iceIndex];
  if (!outer) return;
  const compare = (ice: readonly VisibleCard[], cost: number) => {
    const path = currentRunEncounterPath(input, serverId, ice);
    if (!path.some((c) => c.rezzed)) return false;
    const assess = (active: boolean) =>
      assessCorpScoreProtection({
        serverIce: path,
        serverRoot: active
          ? root.map((c) =>
              c.instanceId === source.instanceId ? { ...c, rezzed: true } : c,
            )
          : root,
        runnerRig: opponent.rig ?? [],
        runnerCredits: opponent.credits,
        corpEncounterCredits: own.credits - cost,
        maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
      });
    const a = assess(false),
      b = assess(true);
    return (
      a.knowledge === "known" &&
      b.knowledge === "known" &&
      a.runnerAccessSuccessProbability.numerator > 0 &&
      b.runnerAccessSuccessProbability.numerator === 0
    );
  };
  let credit = 0;
  if (!compare(server.ice, 0)) {
    if (!run.bypassFirstIceRemaining || outer.rezzed) return;
    const prices = input.legalActions.flatMap((a) => {
      if (
        a.type !== "rez_ice" ||
        a.source !== outer.instanceId ||
        a.expiresAtStateVersion !== stateVersion ||
        a.timingPoint !== timingPoint ||
        a.choiceRequirements?.length ||
        a.costs.some((c) =>
          Object.entries(c).some(([k, v]) => k !== "credits" && v !== 0),
        )
      )
        return [];
      const price = a.costs.reduce((n, c) => n + (c.credits ?? 0), 0);
      return price <= own.credits && Number.isSafeInteger(price) && price >= 0
        ? [price]
        : [];
    });
    if (!prices.length) return;
    credit = Math.min(...prices);
    if (
      !compare(
        server.ice.map((c) => (c === outer ? { ...c, rezzed: true } : c)),
        credit,
      )
    )
      return;
  }
  return {
    productive: true,
    serverId,
    value: 180,
    evidenceCode: `corp_worm_lock_current_stop:${outer.instanceId}:${credit}`,
  };
}
