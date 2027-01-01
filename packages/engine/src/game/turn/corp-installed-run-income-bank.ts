import type {
  CardInstanceId,
  GameState,
  LegalAction,
  ResolvedGameEffect,
  ServerId,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { installedCorpPosition } from "../../mechanics/installed-corp-position";
import {
  publicCounterMutation,
} from "../../mechanics/public-counter-mutations";
import {
  addCardCounter,
  cardCounter,
  setCardCounter,
} from "../state/turn-flags-counters";

/** Only active installed sources can add to or clear the bank. Funding belongs
 * to the Runner-start transition, not a reconstruction from turn history. */
function sourceRule(state: GameState, id: CardInstanceId) {
  const instance = state.cardInstances[id];
  if (
    !instance?.rezzed ||
    instance.maintenance ||
    instance.controller !== "corp" ||
    instance.zone.side !== "corp" ||
    instance.zone.zone !== "serverRoot"
  )
    return;
  const rule = cardImplementationForDefinitionId(instance.definitionId)
    ?.lifecycle?.on_runner_start_corp_fort_income_bank;
  if (!rule) return;
  if (
    !Number.isSafeInteger(rule.amount) ||
    rule.amount < 1 ||
    rule.clearOn !== "successful_run_on_source_fort" ||
    rule.visibility !== "public"
  )
    throw Error("corp_fort_income_bank_rule_invalid");
  return { instance, rule };
}

export function fundCorpInstalledRunIncomeBanks(
  state: GameState,
  effects?: ResolvedGameEffect[],
): void {
  for (const id of state.corp.servers.flatMap((fort) => fort.root).sort()) {
    const source = sourceRule(state, id);
    if (!source) continue;
    addCardCounter(state, id, "bit", source.rule.amount);
    effects?.push({
      effectId: `runner.start.corp_fort_income_bank.${id}`,
      kind: "add_hosted_credits",
      visibility: "public",
      side: "corp",
      amount: source.rule.amount,
      counterType: "bit",
      addedCounterAmount: source.rule.amount,
      remainingCounters: cardCounter(state, id, "bit"),
      sourceDefinitionId: source.instance.definitionId,
      sourceCardInstanceId: id,
      reason: "start_of_turn",
    });
  }
}

/** Idempotent for a success that resumes through a choice. A redirect of
 * access alone never changes which fort the Runner actually reached. */
export function clearCorpInstalledRunIncomeBanksOnSuccess(
  state: GameState,
  attackedFortId: Exclude<ServerId, "new_remote">,
  action?: LegalAction,
): void {
  const fort = state.corp.servers.find(
    (candidate) => candidate.id === attackedFortId,
  );
  for (const id of fort?.root.slice().sort() ?? []) {
    const source = sourceRule(state, id);
    const before = source ? cardCounter(state, id, "bit") : 0;
    if (!source || !before) continue;
    const scope = installedCorpPosition(state, id);
    if (!scope) throw Error("corp_fort_income_bank_position_missing");
    setCardCounter(state, id, "bit", 0);
    if (action)
      action.resolvedEffects = [
        ...(action.resolvedEffects ?? []),
        {
          effectId: `successful_run.corp_fort_income_bank.${id}`,
          kind: "counter_change",
          visibility: "public",
          side: "corp",
          sourceDefinitionId: source.instance.definitionId,
          sourceCardInstanceId: id,
          reason: "successful_run",
          counterMutation: publicCounterMutation({
            operation: "remove",
            scope,
            counterType: "bit",
            before,
            after: 0,
          }),
        },
      ];
  }
}
