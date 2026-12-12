import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";

/** Closed passive income profile: no hidden setup effects or board modifiers. */
export function corpUnsuccessfulRunIncomeProfile(
  definitionId: number | undefined,
) {
  if (definitionId === undefined) return;
  const engine = planningCardByDefinitionId(definitionId)?.engine;
  if (
    !engine ||
    Object.keys(engine).some(
      (k) =>
        !["schemaVersion", "characteristics", "fortRunWindows"].includes(k),
    ) ||
    engine.fortRunWindows?.length !== 1 ||
    engine.fortRunWindows[0]?.kind !==
      "gain_credits_after_unsuccessful_run_on_same_fort"
  )
    return;
  const terms =
    buildActionCardSemanticProfilesByDefinitionId()[
      definitionId
    ]?.functionalEffects?.filter(
      (e) => e.kind === "unsuccessful_run_economy",
    ) ?? [];
  if (terms.length !== 1)
    throw Error("unsuccessful_run_income_semantics_missing");
  const term = terms[0]!;
  if (
    term.scope !== "fort" ||
    term.timing !== "after_unsuccessful_run" ||
    !Number.isSafeInteger(term.amount) ||
    term.amount! <= 0 ||
    !["each", "first_per_fort_per_runner_turn"].includes(
      String(term.unsuccessfulRunLimit),
    )
  )
    throw Error("unsuccessful_run_income_semantics_invalid");
  return { credits: term.amount!, limit: term.unsuccessfulRunLimit! };
}
