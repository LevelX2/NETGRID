import type { ChoiceContinuation, GameState, VisibleChoiceRequest } from "@netgrid/shared";
import { corpRootMainCardIdsInServer } from "../state/card-server-lookup";

/** Project the cause of the decision, without authorizing the player to resume it. */
export function choiceContext(
  state: GameState,
  continuation: ChoiceContinuation | undefined,
): VisibleChoiceRequest["continuation"] {
  if (!continuation) return undefined;
  switch (continuation.family) {
    case "corp_ice_rez_payment":
    case "corp_rez_subtype":
      // Payment is quoted separately. The return destination is Engine-only.
      return undefined;
    case "optional_trace": {
      const { returnActiveSide: _return, ...context } = continuation;
      return context;
    }
    case "runner_program_trash_before_install": {
      const {
        preEncounterInstallOriginActionId: _encounter,
        programSwapOriginActionId: _swap,
        installActionGrant: _installActionGrant,
        restrictedInstallGrant: _restrictedInstallGrant,
        ...context
      } = continuation;
      return structuredClone(context);
    }
    case "corp_fort_capacity_cleanup": {
      const { paidActivatedAbility: paid, ...cause } = continuation;
      const server = state.corp.servers.find(s => s.id === cause.serverId);
      if (!server) return undefined;
      const candidates = corpRootMainCardIdsInServer(state, server);
      if (
        candidates.length !== cause.candidateCardInstanceIds.length ||
        candidates.some((id, i) => id !== cause.candidateCardInstanceIds[i])
      ) return undefined;
      const context = { ...cause, candidateCardInstanceIds: candidates };
      if (!paid) return context;
      const payload = paid.originalActionPayload;
      if (
        paid.sourceServerId !== context.serverId ||
        payload?.targetDefinitionId !== context.sourceCardDefinitionId ||
        payload.targetServerId !== context.serverId ||
        payload.cardImplementationAbilityId !== paid.sourceAbilityId ||
        payload.cardId !== paid.sourceCardId
      )
        return undefined;
      return {
        ...context,
        paidActivatedAbility: {
          kind: paid.kind,
          sourceCardId: paid.sourceCardId,
          sourceDefinitionId: paid.sourceDefinitionId,
          sourceAbilityId: paid.sourceAbilityId,
          sourceServerId: paid.sourceServerId,
        },
      };
    }
    case "card_effect_discard_from_grip":
    case "corp_archives_root_install_rez":
    case "corp_advancement_counter":
    case "corp_start_turn_tag_roll":
    case "corp_scored_agenda_hq_shuffle":
    case "corp_hq_agenda_reveal_credits":
    case "runner_grip_install_with_temporary_credits":
    case "runner_hidden_draw_keep_or_top_replacement":
    case "runner_post_break_stealth_loss":
      return structuredClone(continuation);
  }
}
