import type { CardDefinitionId } from "@netgrid/shared";
import type { CardFortRunWindowImplementation } from "../ability-engine/definition-types";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";

/** Read the first matching printed window; its caller resolves the current card and legal timing. */
export function fortRunWindowImplementationForDefinition<
  K extends CardFortRunWindowImplementation["kind"],
>(
  definitionId: CardDefinitionId,
  kind: K,
): Extract<CardFortRunWindowImplementation, { kind: K }> | undefined {
  return (
    cardImplementationForDefinitionId(definitionId)?.fortRunWindows ?? []
  ).find(
    (window): window is Extract<CardFortRunWindowImplementation, { kind: K }> =>
      window.kind === kind,
  );
}
