import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../runtime/plan-bound-choice-contract";

export const ROOT_SUPPORT_INSTALL = "corp.root_support_install";
export const ROOT_SUPPORT_REZ = "corp.root_support_rez";

export function corpRootSupportFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const view = input.playerView;
  const choice = view.pendingChoice;
  const choiceSource = choice?.source;
  const install = choiceSource === ROOT_SUPPORT_INSTALL;
  const root = view.servers.flatMap((s) =>
    s.id === "archives" ? (s.archivesInstalledRoot ?? []) : s.root,
  );
  const source = root.find(
    (c) =>
      c.known &&
      c.rezzed &&
      c.instanceId === choice?.sourceCardInstanceId &&
      c.definitionId === choice.sourceCardDefinitionId,
  );
  if (
    input.side !== "corp" ||
    !choice ||
    (!install && choiceSource !== ROOT_SUPPORT_REZ) ||
    !source?.definitionId ||
    choice.visibility !== (install ? "hidden_info_barrier" : "public") ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    !choice.options.some((o) => o.id === "decline" && o.selectable !== false) ||
    exactCurrentChoiceAction(input, choice) !== action
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Expected the exact current Sysop choice and its visible rezzed source.",
    );
  const routes = choice.options.flatMap((option) => {
    if (option.selectable === false || option.id === "decline") return [];
    const {
      creditCost,
      targetCardInstanceId,
      targetServerId,
      targetDefinitionId,
    } = option.metadata ?? {};
    const server = view.servers.find((s) => s.id === targetServerId);
    const card = (install ? view.own.gripOrHq : server?.root)?.find(
      (c) =>
        c.known &&
        c.rezzed !== true &&
        c.instanceId === targetCardInstanceId &&
        c.definitionId === targetDefinitionId,
    );
    if (
      !card ||
      !targetServerId ||
      creditCost === undefined ||
      !Number.isSafeInteger(creditCost) ||
      creditCost < 0 ||
      (!server && (!install || targetServerId !== "new_remote")) ||
      (install
        ? option.value !== targetCardInstanceId ||
          option.id !== `install:${targetCardInstanceId}:${targetServerId}`
        : option.id !== "rez" || option.value !== true)
    )
      throw unresolvedChoiceFailure(
        input,
        action,
        "Expected the current bound Sysop, destination and Engine price.",
      );
    return [{ option, creditCost, targetServerId }];
  });
  return { choice, choiceSource, source, install, routes };
}
