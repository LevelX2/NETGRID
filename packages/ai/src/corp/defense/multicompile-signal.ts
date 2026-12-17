import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import { corpRedirectServerExposure } from "./server-exposure";

export const MULTICOMPILE_SOURCE = "corp.paid_same_title_multicompile";
export function currentMulticompileFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const view = input.playerView,
    choice = view.pendingChoice;
  const archive = view.own.heapOrArchives.find(
    (c) =>
      c.instanceId === choice?.sourceCardInstanceId &&
      c.known &&
      c.faceup &&
      c.definitionId === choice.sourceCardDefinitionId,
  );
  if (
    !choice ||
    choice.source !== MULTICOMPILE_SOURCE ||
    input.side !== "corp" ||
    choice.visibility !== "hidden_info_barrier" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    !archive?.definitionId ||
    exactCurrentChoiceAction(input, choice) !== action ||
    planningCardByDefinitionId(archive.definitionId)?.engine.corpUtility
      ?.kind !== "pay_for_same_title_hq_install_then_rez"
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Expected current exact hidden same-title install and rez plan.",
    );
  return { choice, archive };
}
function knownHq(input: AiDecisionInput, id: string, definitionId: number) {
  return input.playerView.own.gripOrHq.find(
    (c) => c.known && c.instanceId === id && c.definitionId === definitionId,
  );
}
function getRoutes(
  raw: string,
): Array<{
  cardId: string;
  definitionId: number;
  serverId: string;
  installCredits: number;
  rezCredits: number;
}> {
  try {
    const records: unknown = JSON.parse(raw);
    if (!Array.isArray(records)) return [];
    return records.filter(
      (r) =>
        r &&
        typeof r.cardId === "string" &&
        Number.isSafeInteger(r.definitionId) &&
        typeof r.serverId === "string" &&
        Number.isSafeInteger(r.installCredits) &&
        r.installCredits >= 0 &&
        Number.isSafeInteger(r.rezCredits) &&
        r.rezCredits >= 0,
    );
  } catch {
    return [];
  }
}
export function corpPaidMulticompileSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): CorpGenericDefenseSignal | undefined {
  const view = input.playerView;
  if (
    input.side !== "corp" ||
    view.timingPoint !== "corp_action.main" ||
    view.pendingChoice ||
    candidate.semanticActionType !== "play.corp_operation"
  )
    return undefined;
  const action = input.legalActions.find(
      (a) => a.actionId === candidate.actionId,
    ),
    id = candidate.sourceDefinitionId;
  const raw = action?.payload?.multicompileRoutesJson;
  if (
    !action ||
    action.expiresAtStateVersion !== view.stateVersion ||
    !id ||
    typeof raw !== "string" ||
    planningCardByDefinitionId(id)?.engine.corpUtility?.kind !==
      "pay_for_same_title_hq_install_then_rez"
  )
    return undefined;
  const playPrice = action.costs[0]?.credits;
  if (typeof playPrice !== "number") return undefined;
  const preview = getRoutes(raw);
  const routes = preview
    .flatMap((r) => {
      const card = knownHq(input, r.cardId, r.definitionId);
      if (
        !card ||
        card.type !== "ice" ||
        new Set(
          preview
            .filter(
              (other) =>
                other.serverId === r.serverId &&
                knownHq(input, other.cardId, other.definitionId)?.title ===
                  card.title,
            )
            .map((other) => other.cardId),
        ).size < 2 ||
        !view.servers.some((s) => s.id === r.serverId) ||
        view.own.credits - playPrice - r.installCredits - r.rezCredits < 2
      )
        return [];
      const score =
        corpRedirectServerExposure(input, r.serverId, undefined) -
        350 * (r.installCredits + r.rezCredits);
      return score > 4500 ? [{ ...r, score }] : [];
    })
    .sort((a, b) => b.score - a.score || a.cardId.localeCompare(b.cardId));
  const selected = routes[0];
  return selected
    ? {
        kind: "generic",
        phase: "deploy_multicompile",
        defenseId: `deploy-multicompile:${action.actionId}`,
        serverId: selected.serverId,
        sourceDefinitionIds: [id],
        actionIds: [action.actionId],
        urgent: true,
        value: 10 + Math.floor(selected.score / 1000),
        evidenceCode: "corp_multicompile_currently_funded_ice_protects_agenda",
      }
    : undefined;
}
export function corpMulticompileChoiceSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpGenericDefenseSignal[] {
  const choice = input.playerView.pendingChoice;
  if (input.side !== "corp" || choice?.source !== MULTICOMPILE_SOURCE)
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
  const { archive } = currentMulticompileFacts(input, action);
  const commit = choice.options.find(
    (o) => o.id === "commit" && o.selectable !== false,
  );
  const routes = choice.options
    .flatMap((option) => {
      const {
        targetServerId,
        creditCost,
        targetCardInstanceId,
        targetDefinitionId,
      } = option.metadata ?? {};
      if (
        option.selectable === false ||
        option.id === "commit" ||
        creditCost === undefined ||
        !targetServerId ||
        !targetCardInstanceId ||
        targetDefinitionId === undefined ||
        !knownHq(input, targetCardInstanceId, targetDefinitionId)
      )
        return [];
      const existing = input.playerView.servers.some(
        (s) => s.id === targetServerId,
      );
      const exposure = existing
        ? corpRedirectServerExposure(input, targetServerId, undefined)
        : 0;
      return [
        {
          option,
          targetServerId,
          creditCost,
          score: exposure - 350 * creditCost,
        },
      ];
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.creditCost - b.creditCost ||
        a.option.id.localeCompare(b.option.id),
    );
  const best = routes[0];
  const add =
    best &&
    (!commit ||
      ((commit.metadata?.amount ?? 0) < 2 &&
        best.score > 4500 &&
        best.creditCost <= 1));
  const selected = add ? best.option : commit;
  if (!selected) return [];
  return [
    {
      kind: "generic",
      phase: "resolve_multicompile",
      defenseId: `resolve-multicompile:${choice.choiceId}`,
      serverId: best?.targetServerId ?? "hq",
      sourceDefinitionIds: [archive.definitionId!],
      actionIds: [action.actionId],
      urgent: true,
      value: 1000,
      evidenceCode: add
        ? "corp_multicompile_binds_current_payable_step"
        : "corp_multicompile_commits_without_overextension",
      choiceResolution: {
        kind: "corp_paid_multicompile",
        choiceSource: MULTICOMPILE_SOURCE,
        choiceId: choice.choiceId,
        sourceStateVersion: choice.stateVersion,
        sourceCardInstanceId: archive.instanceId,
        sourceDefinitionId: archive.definitionId!,
        selectedOptionId: selected.id,
      },
    },
  ];
}
