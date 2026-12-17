import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import {
  corpRootSupportFacts,
  ROOT_SUPPORT_INSTALL,
  ROOT_SUPPORT_REZ,
} from "../../actions/corp-root-support-facts";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import { exactCurrentChoiceAction } from "../../runtime/plan-bound-choice-contract";
import { corpRedirectServerExposure } from "./server-exposure";

export function corpSysopRootSupportSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpGenericDefenseSignal[] {
  const view = input.playerView;
  const choice = view.pendingChoice;
  if (
    input.side !== "corp" ||
    !choice ||
    (choice.source !== ROOT_SUPPORT_INSTALL &&
      choice.source !== ROOT_SUPPORT_REZ)
  )
    return [];
  const action = exactCurrentChoiceAction(input, choice);
  if (
    !action ||
    !candidates.some(
      (c) =>
        c.actionId === action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    return [];

  const facts = corpRootSupportFacts(input, action);
  const attacked = view.run?.attackedServerId;
  // Do not sacrifice a resource to a different fort during the run, or empty
  // the credit pool for a non-urgent reposition. Only consider Engine offers.
  const relevant = facts.routes
    .flatMap((route) => {
      const { targetServerId, creditCost } = route;
      if (
        targetServerId === "new_remote" ||
        (attacked && facts.install && targetServerId !== attacked)
      )
        return [];
      const exposure = corpRedirectServerExposure(
        input,
        targetServerId,
        undefined,
      );
      const score =
        exposure + (attacked === targetServerId ? 5_000 : 0) - 350 * creditCost;
      if (
        score <= 0 ||
        creditCost > Math.max(0, view.own.credits - (attacked ? 0 : 1))
      )
        return [];
      return [{ ...route, score }];
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.creditCost - b.creditCost ||
        a.option.id.localeCompare(b.option.id),
    );
  const selected = relevant[0];
  return [
    {
      kind: "generic",
      defenseId: `sysop-root-support:${choice.choiceId}`,
      serverId: selected?.targetServerId ?? attacked ?? "hq",
      phase: "resolve_sysop_root_support",
      sourceDefinitionIds: [facts.source.definitionId!],
      actionIds: [action.actionId],
      urgent: true,
      value: 1000,
      evidenceCode: selected
        ? "corp_sysop_support_protects_the_destination"
        : "corp_sysop_support_preserves_resources",
      choiceResolution: {
        kind: "corp_sysop_root_support",
        choiceId: choice.choiceId,
        choiceSource: choice.source,
        sourceStateVersion: choice.stateVersion,
        sourceCardInstanceId: facts.source.instanceId,
        sourceDefinitionId: facts.source.definitionId!,
        selectedOptionId: selected?.option.id ?? "decline",
      },
    },
  ];
}

/** Prepare an actual pressured fort, not a cheap move that simply starts a choice. */
export function corpMainSysopRootSupportSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): CorpGenericDefenseSignal | undefined {
  const view = input.playerView;
  if (
    input.side !== "corp" ||
    view.timingPoint !== "corp_action.main" ||
    view.pendingChoice ||
    candidate.semanticActionType !== "card_ability.trigger"
  )
    return undefined;
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  const p = action?.payload;
  const mode = p?.corpRootSupportMode;
  if (
    !action ||
    action.expiresAtStateVersion !== view.stateVersion ||
    (mode !== "install" && mode !== "move")
  )
    return undefined;
  const source = view.servers.some((s) =>
    s.root.some(
      (c) =>
        c.known &&
        c.rezzed &&
        c.instanceId === action.source &&
        c.definitionId === candidate.sourceDefinitionId,
    ),
  );
  if (!source || candidate.sourceDefinitionId === undefined) return undefined;
  let best: { serverId: string; score: number } | undefined;
  if (
    mode === "install" &&
    typeof p?.corpRootSupportHqRoutesJson === "string"
  ) {
    const routes: unknown = JSON.parse(p.corpRootSupportHqRoutesJson);
    if (!Array.isArray(routes)) return undefined;
    for (const r of routes) {
      if (
        !r ||
        typeof r.targetServerId !== "string" ||
        !view.servers.some((s) => s.id === r.targetServerId) ||
        !Number.isSafeInteger(r.creditCost) ||
        r.creditCost < 0 ||
        view.own.credits - r.creditCost < 2 ||
        !view.own.gripOrHq.some(
          (c) =>
            c.known &&
            c.subtypes?.includes("sysop") &&
            c.instanceId === r.targetCardInstanceId &&
            c.definitionId === r.targetDefinitionId,
        )
      )
        continue;
      const exposure = corpRedirectServerExposure(
        input,
        r.targetServerId,
        undefined,
      );
      const score = exposure - r.creditCost * 350;
      if (score > 4500 && (!best || score > best.score))
        best = { serverId: r.targetServerId, score };
    }
  }
  if (mode === "move") {
    const {
      fromServerId,
      serverId,
      targetCardId,
      targetDefinitionId,
      corpRootSupportPostMoveRezCredits: rez,
    } = p ?? {};
    const origin = view.servers.find((s) => s.id === fromServerId);
    const destination = view.servers.find((s) => s.id === serverId);
    const cost = action.costs[0];
    if (
      origin &&
      destination &&
      origin.id !== destination.id &&
      origin.root.some(
        (c) =>
          c.known &&
          c.rezzed &&
          c.subtypes?.includes("sysop") &&
          c.instanceId === targetCardId &&
          c.definitionId === targetDefinitionId,
      ) &&
      cost?.clicks === 1 &&
      typeof cost.credits === "number" &&
      typeof rez === "number" &&
      Number.isSafeInteger(rez) &&
      rez >= 0 &&
      view.own.credits - cost.credits - rez >= 2
    ) {
      const current = corpRedirectServerExposure(input, origin.id, undefined);
      const projected = corpRedirectServerExposure(
        input,
        destination.id,
        undefined,
      );
      const score = projected - current - (cost.credits + rez) * 350;
      if (projected > 4500 && score > 2500)
        best = { serverId: destination.id, score };
    }
  }
  if (!best) return undefined;
  return {
    kind: "generic",
    defenseId: `deploy-sysop-root:${candidate.actionId}`,
    serverId: best.serverId,
    phase: "deploy_sysop_root_support",
    actionIds: [candidate.actionId],
    sourceDefinitionIds: [candidate.sourceDefinitionId],
    urgent: true,
    value: 8 + Math.floor(best.score / 1000),
    evidenceCode:
      mode === "install"
        ? "corp_sysop_hq_install_protects_agenda"
        : "corp_sysop_relocation_improves_agenda_defense",
  };
}
