import type { Side, DamageType, TimingPointId } from "./game-types";
import type { DamageRandomSource } from "./damage-random-source";
import type { CardInstanceId } from "./identifiers";
import type { ChoiceRequest } from "./pending-choices";
import type { EventVisibilityClass, EffectSource } from "./event-windows";
import type { CostRequirement } from "./card-definitions";
import type { TargetRequirement, ChoiceRequirement } from "./legal-actions";

export type EffectCommand =
  | { type: "gain_credits"; side: Side; amount: number }
  | { type: "spend_credits"; side: Side; amount: number }
  | { type: "draw_card"; side: Side; amount?: number }
  | {
      type: "do_damage";
      damageType: DamageType;
      amount: number;
      source?: string;
      randomSource: DamageRandomSource;
    }
  | { type: "remove_tag"; amount: number }
  | {
      type: "change_breaker_strength";
      breakerId: CardInstanceId;
      amount: number;
    }
  | { type: "break_subroutine"; subroutineIndex: number }
  | { type: "set_pending_choice"; choice: ChoiceRequest }
  | { type: "complete_pending_choice"; choiceId: string }
  | {
      type: "emit_event";
      eventType: string;
      visibilityClass: EventVisibilityClass;
      publicPayload?: Record<string, unknown>;
      privatePayload?: Partial<Record<Side, Record<string, unknown>>>;
    };

export type EffectDefinition = {
  effectId: string;
  source: EffectSource;
  controller: Side;
  timing: TimingPointId;
  costs: CostRequirement[];
  targets: TargetRequirement[];
  choices?: ChoiceRequirement[];
  steps: EffectCommand[];
  visibility: EventVisibilityClass;
};
