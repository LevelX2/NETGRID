import type { AiCardHint } from "../../ai-hints";

export function onlyInstallDiscountFunction(hint: AiCardHint | undefined) {
  return (
    !!hint?.effects?.length &&
    hint.effects.every(
      (e) => e.kind === "install_discount" && e.scope === "runner",
    )
  );
}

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
  const generalOutput = income.length > 0;
  const variableOrActionOutput = effects.some(
    (effect) =>
      effect.scope === "runner" &&
      effect.economyMode !== "restricted_credit" &&
      ((effect.resource === "credits" &&
        ["economy", "action_economy", "recurring_economy"].includes(
          effect.kind,
        ) &&
        effect.amountKind === "dynamic") ||
        (effect.resource === "actions" &&
          effect.kind === "action_economy" &&
          ((effect.amount ?? 0) > 0 || effect.amountKind === "dynamic"))),
  );
  // Activated capabilities describe costs and outputs together. A partial
  // passive hint overlay is not an exhaustive catalog of the card's functions.
  const typedActivations = (hint?.actionCapabilitySemantics?.length ?? 0) > 0;
  const permitsGeneralEconomy =
    generalOutput ||
    variableOrActionOutput ||
    (!typedActivations &&
      !maintenance &&
      !restrictedCreditOutput &&
      !onlyInstallDiscountFunction(hint));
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
