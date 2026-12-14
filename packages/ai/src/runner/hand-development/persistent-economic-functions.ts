import type { AiCardHint } from "../../ai-hints";

export function onlyInstallDiscountFunction(hint: AiCardHint | undefined) {
  // The compiler also carries the Connection subtype as a descriptive effect.
  // It adds no independent output or install purpose beside the real mechanics.
  const functions = (hint?.effects ?? []).filter(
    (effect) =>
      !(
        effect.kind === "global_modifier" &&
        effect.scope === "runner" &&
        effect.timing === "persistent" &&
        effect.target === "resource.connection" &&
        effect.resource === undefined &&
        effect.amount === undefined
      ),
  );
  return (
    functions.length > 0 &&
    functions.every(
      (effect) =>
        effect.kind === "install_discount" && effect.scope === "runner",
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
  const trashDiscount = effects.some(
    (effect) =>
      effect.kind === "global_modifier" &&
      effect.scope === "runner" &&
      [
        "access.asset_trash_cost_reduction",
        "access.upgrade_trash_cost_reduction",
      ].includes(effect.target ?? ""),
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
    // A successful run moves a program to a reserve. Its later install
    // discount produces neither liquid credits nor additional actions.
    (!hint?.programReserve &&
      !typedActivations &&
      !maintenance &&
      !restrictedCreditOutput &&
      !trashDiscount &&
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
