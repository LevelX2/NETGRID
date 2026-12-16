import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { compactCampaignId } from "../../plans/compact-plan-identity";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import type { CorpPunishCampaignSignal } from "./punish-types";

export function damageControlActionSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): CorpPunishCampaignSignal | undefined {
  const view = input.playerView;
  const definitionId = candidate.sourceDefinitionId;
  if (
    input.side !== "corp" ||
    definitionId === undefined ||
    !actionMatchesCurrentDecision(input, action) ||
    !planningCardByDefinitionId(definitionId)?.engine.corpDamageControl
  )
    return;
  const effect = action.payload?.cardImplementationEffectKind;
  let value = 0;
  let reason: string;
  if (
    action.type === "activated_card_ability" &&
    effect === "runner_choose_public_virus_counter"
  ) {
    const minimum = Number(action.payload?.damageControlMinCounterImpact ?? 0);
    if (!Number.isSafeInteger(minimum) || minimum < 5 || view.own.credits < 4)
      return;
    value = 110 + 35 * minimum;
    reason = "remove_even_the_runners_best_remaining_counter";
  } else if (
    action.type === "activated_card_ability" &&
    effect === "corp_install_hq_in_sequence"
  ) {
    if (
      action.payload?.damageControlInstallCount !== 3 ||
      !view.own.gripOrHq.some(
        (card) => card.type === "agenda" || card.type === "ice",
      )
    )
      return;
    value = 430;
    reason = "three_certified_installs_for_two_actions";
  } else if (action.type === "install_card" || action.type === "rez_card") {
    if (
      view.own.gripOrHq.filter(
        (c) =>
          c.type === "agenda" ||
          c.type === "ice" ||
          c.type === "asset" ||
          c.type === "upgrade",
      ).length < 4 ||
      view.own.credits < 8
    )
      return;
    value = action.type === "rez_card" ? 330 : 290;
    reason = "prepare_hq_install_capacity";
  } else return;
  const identity = {
    ownerModuleId: "corp.punish_campaign" as const,
    objectiveKey: `damage-control:${action.source}`,
  };
  return {
    campaignId: compactCampaignId(identity),
    identity,
    phase: "damage",
    sourceDefinitionIds: [definitionId],
    actionIds: [action.actionId],
    initiatingSemanticActionType: candidate.semanticActionType,
    feasible: true,
    guarantee: "robust_but_reactive",
    visibleTerminalProjection: false,
    priorityClass: "P4",
    value,
    evidenceCode: reason,
  };
}

const supportedChoices = new Set([
  "corp.damage_control.choose_virus",
  "corp.damage_control.prevent_ice_trash",
  "corp.damage_control.remove_publicity",
  "corp.install_hq_in_sequence",
]);

export function selectDamageControlChoice(
  input: AiDecisionInput,
  action: LegalAction,
): string[] | undefined {
  const view = input.playerView;
  const choice = view.pendingChoice;
  if (!choice || !supportedChoices.has(choice.source)) return;
  if (exactCurrentChoiceAction(input, choice)?.actionId !== action.actionId)
    throw unresolvedChoiceFailure(
      input,
      action,
      "Damage control requires one current Engine choice.",
    );
  const fail = (): never => {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Damage control requires an exactly offered choice option.",
    );
  };
  const options = choice.options.filter(
    (option) => option.selectable !== false,
  );
  if (!options.length) return fail();
  if (
    choice.source === "corp.damage_control.choose_virus" &&
    input.side === "runner"
  ) {
    const byValue = options
      .map((o) => ({
        id: o.id,
        value:
          (o.metadata?.secondaryAmount ?? 0) * 3 +
          (o.metadata?.optionKind === "pipe" ? 5 : 0),
      }))
      .sort((a, b) => a.value - b.value || a.id.localeCompare(b.id));
    return [byValue[0]!.id];
  }
  if (input.side !== "corp") return fail();
  if (choice.source === "corp.damage_control.remove_publicity") {
    const most = options
      .filter((o) => typeof o.value === "number")
      .sort((a, b) => Number(b.value) - Number(a.value))[0];
    return most ? [most.id] : fail();
  }
  if (choice.source === "corp.damage_control.prevent_ice_trash") {
    const ice = [
      ...view.servers.flatMap((server) => server.ice),
      ...(view.specialZones?.setAside ?? []),
    ].find(
      (card) => card.known && card.instanceId === choice.sourceCardInstanceId,
    );
    const protect = options.find(
      (option) =>
        option.id.startsWith("protect:") &&
        option.metadata?.amount === 4 &&
        view.own.credits >= 4,
    );
    if (protect && ice && (ice.rezCost ?? 0) >= 5 && view.own.credits >= 6)
      return [protect.id];
    const pass = options.find((option) => option.id === "pass");
    return pass ? [pass.id] : fail();
  }
  const boundSource = choice.sourceCardDefinitionId === undefined
    ? undefined : planningCardByDefinitionId(choice.sourceCardDefinitionId);
  const local = boundSource?.engine.abilities?.some((ability) =>
    ability.kind === "activated" && ability.effects.some((effect) =>
      effect.kind === "corp_install_hq_in_sequence" && effect.sameFortThenRoll === true,
    ),
  ) === true;
  const installs = options
    .flatMap((o) => {
      const id = o.metadata?.targetDefinitionId;
      if (id === undefined) return [];
      const card = planningCardByDefinitionId(id);
      const idServer = o.metadata?.targetServerId;
      const server = view.servers.find((s) => s.id === idServer);
      const type = card?.cardType;
      const cost = o.metadata?.creditCost ?? 0;
      const empty = !server || !server.root.length;
      return [
        {
          id: o.id,
          value:
            (type === "agenda"
              ? local && server?.ice.length
                ? 45
                : empty ? 30 : 14
              : type === "ice"
                ? server?.root.length
                  ? 24
                  : 18
                : 11) - cost,
        },
      ];
    })
    .sort((a, b) => b.value - a.value || a.id.localeCompare(b.id));
  return installs[0] ? [installs[0].id] : fail();
}
