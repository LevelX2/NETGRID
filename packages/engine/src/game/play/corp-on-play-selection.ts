import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { onPlayAbilityBindingPayload } from "../../ability-engine/card-capability-binding";
import { selectableOnPlayBindings } from "../../ability-engine/on-play-ability-selection";
import { deterministicOnPlayResourcePayload } from "../../ability-engine/card-implementation-runtime-shared";
import { buildLegalAction } from "../turn/action-builders";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { fixedPlayCostCredits } from "../payment/play-cost";

/** Each alternative is its own canonical action. No unbound default play. */
export function corpOnPlaySelectionActions(
  state: GameState,
  source: CardInstanceId,
  definition: CardDefinition,
): LegalAction[] | undefined {
  const modes = selectableOnPlayBindings(definition);
  if (!modes) return;
  const credits = fixedPlayCostCredits(definition);
  if (state.corp.clicks < 1 || corpGeneralCreditAvailability(state) < credits)
    return [];
  return modes
    .filter(({ ability }) => !ability.condition || state.runner.tags > 0)
    .map((binding) => {
      const effect = binding.ability.effects[0]!;
      const action = buildLegalAction(
        state,
        "corp",
        "play_operation",
        effect.kind,
        source,
        [{ clicks: 1, credits }],
        {
          cardId: source,
          ...onPlayAbilityBindingPayload(binding),
          ...deterministicOnPlayResourcePayload(
            definition,
            "corp",
            state,
            binding.ability,
          ),
          onPlaySelection: true,
          cardImplementationEffectKind: effect.kind,
          ...(effect.kind === "damage"
            ? {
                damageType: effect.damageType,
                damageAmount: effect.amount,
                damageRecipient: "runner",
                preventableDamage: effect.preventable,
              }
            : {}),
        },
      );
      action.abilityRef = {
        sourceCardInstanceId: source,
        sourceAbilityId: binding.sourceAbilityId,
      };
      return action;
    });
}
