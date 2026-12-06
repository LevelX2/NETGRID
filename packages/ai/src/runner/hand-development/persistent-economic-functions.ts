import type { AiCardHint } from "../../ai-hints";

/** Output facts only: a printed maintenance price is never an income provider. */
export function persistentEconomicFunctions(hint: AiCardHint | undefined) {
  const effects = hint?.effects ?? [];
  const income = effects.filter(
    (effect) =>
      effect.scope === "runner" &&
      effect.resource === "credits" &&
      (effect.kind === "economy" ||
        effect.kind === "action_economy" ||
        effect.kind === "recurring_economy") &&
      effect.economyMode !== "restricted_credit" &&
      (effect.amount ?? 0) > 0,
  );
  const discounts = effects.filter(
    (effect) =>
      effect.kind === "install_discount" &&
      effect.scope === "runner" &&
      (effect.amount ?? 0) > 0,
  );
  const restrictedCreditOutput = effects.some(
    (effect) =>
      effect.scope === "runner" &&
      effect.resource === "credits" &&
      effect.economyMode === "restricted_credit",
  );
  const maintenance =
    hint?.requiredMechanics?.includes("maintenance_state") === true;
  const generalOutput = income.length > 0 || discounts.length > 0;
  const permitsGeneralEconomy =
    generalOutput ||
    (effects.length === 0 && !maintenance && !restrictedCreditOutput);
  const coverage = [
    ...new Set([
      ...income.map(
        (effect) =>
          `economy_output:${effect.timing}:${effect.target?.replace(/^economy\./, "")}`,
      ),
      ...discounts.map((effect) => `install_discount:${effect.target}`),
    ]),
  ].sort();
  return { permitsGeneralEconomy, coverage };
}
