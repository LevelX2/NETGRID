import type { CardDefinitionId, CardInstanceId, RunId } from "./identifiers";
import type { LegalAction } from "./legal-actions";

/** Private rule state. The published damage receipt stays in its own event. */
type DamageCaller = {
  sourceCardId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  damageId: string;
} & ({ step: "finish_damage" } | { step: "continue_effects" });

export type OnPlayDamageFrame = DamageCaller & {
  kind: "on_play_damage";
  /** The paid ability, its mode and its original targets. Never resubmit it. */
  originAction: LegalAction;
  damageEffectIndex: number;
  nextEffectIndex: number;
  creditGainOrdinal: number;
};

export type AccessDamageFrame = DamageCaller & {
  kind: "access_damage";
  runId: RunId;
  accessZone: "installed" | "hq" | "rd" | "archives";
  effectIndex: number;
  damageStepIndex: number;
  nextStepIndex: number;
  paidCredits: number;
};

/** Only a suspended draw needs this frame. Sibling rewards keep their order. */
export type FirstDamageDrawFrame = {
  kind: "first_damage_draw";
  damageId: string;
  sourceCardId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  amount: number;
  drawnCount: number;
  drawSequenceId?: number;
};

export type ExecutionFrame =
  | OnPlayDamageFrame
  | AccessDamageFrame
  | FirstDamageDrawFrame
  // The damage owner publishes the result. Only the dependent trash waits.
  | ({
      kind: "trash_damage_source";
      origin: Pick<LegalAction, "source" | "expiresAtStateVersion">;
    } & Omit<DamageCaller, "step">);
