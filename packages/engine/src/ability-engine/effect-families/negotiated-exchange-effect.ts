import type { CardEffectFamilyInput } from "./family-runtime";

export function executeNegotiatedExchange({
  effect,
  context,
  runtime,
}: CardEffectFamilyInput): boolean {
  if (effect.kind !== "negotiated_exchange") return false;
  runtime.assertHiddenInfoBarrierVisibility(effect.kind, effect.visibility);
  if (!context.startNegotiatedExchange)
    throw Error("negotiated_exchange_context_missing");
  context.startNegotiatedExchange(effect);
  return true;
}
