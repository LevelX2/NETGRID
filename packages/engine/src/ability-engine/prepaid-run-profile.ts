import type {
  LegalAction,
  RunnerPrepaidRunQuote,
  RunnerPrepaidRunRoute,
} from "@netgrid/shared";
import type { ActivatedCardAbilityImplementation } from "./definition-types";
import type { CardImplementationRuntimeDependencies } from "./card-implementation-runtime-dependency-types";

export function prepaidRunEffect(ability: ActivatedCardAbilityImplementation) {
  if (!ability.costs.some((cost) => cost.kind === "enter_maintenance")) return;
  const run = ability.effects.find((effect) => effect.kind === "make_run");
  if (!run) return;
  if (
    ability.timing !== "runner_main" ||
    ability.effects.at(-1) !== run ||
    Object.keys(run).some(
      (key) =>
        ![
          "kind",
          "target",
          "visibility",
          "accessCount",
          "successfulRunMustMatchChosenTarget",
        ].includes(key),
    ) ||
    ability.effects.filter((effect) => effect.kind === "make_run").length !==
      1 ||
    ability.effects
      .slice(0, -1)
      .some(
        (effect) =>
          effect.kind !== "gain_credits" ||
          effect.per !== undefined ||
          !["controller", "runner"].includes(effect.recipient) ||
          effect.visibility !== "public" ||
          !Number.isSafeInteger(effect.amount) ||
          effect.amount <= 0,
      ) ||
    ability.costs.some(
      (cost) => !["action", "credit", "enter_maintenance"].includes(cost.kind),
    )
  )
    throw Error("unsupported_prepaid_run_contract");
  return run;
}
export function currentPrepaidRunRoutes(
  deps: CardImplementationRuntimeDependencies,
  ...args: Parameters<
    NonNullable<CardImplementationRuntimeDependencies["quotePrepaidRunRoutes"]>
  >
) {
  if (!prepaidRunEffect(args[2])) return;
  if (!deps.quotePrepaidRunRoutes)
    throw Error("prepaid_run_quote_owner_missing");
  const routes = deps.quotePrepaidRunRoutes(...args);
  if (routes === undefined) throw Error("prepaid_run_quote_contract_missing");
  return routes;
}
export function bindPrepaidRunQuote(
  action: LegalAction,
  route: RunnerPrepaidRunRoute,
): RunnerPrepaidRunQuote {
  if (
    !action.abilityRef ||
    action.abilityRef.sourceCardInstanceId !== route.sourceCardInstanceId
  )
    throw Error("prepaid_run_capability_binding_missing");
  return {
    ...route,
    actionId: action.actionId,
    sourceAbilityId: action.abilityRef.sourceAbilityId,
  };
}
