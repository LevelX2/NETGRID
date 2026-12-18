import type {
  CardInstance,
  GameState,
  LegalAction,
  ResolvedGameEffect,
  ServerId,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { applyCreditGain } from "../economy/credit-gain";
import { definitionFor } from "../state/card-server-lookup";

const centralServers = ["hq", "rd", "archives"] as const;
type Central = (typeof centralServers)[number];

function installedSources(state: GameState) {
  return state.runner.rig.resources
    .slice()
    .sort()
    .flatMap((id) => {
      const instance = state.cardInstances[id];
      if (
        instance?.controller !== "runner" ||
        !instance.faceup ||
        instance.zone.side !== "runner" ||
        instance.zone.zone !== "rig"
      )
        return [];
      const mechanic = cardImplementationForDefinitionId(
        instance.definitionId,
      )?.runnerCentralRunCreditBanks;
      return mechanic ? [{ instance, mechanic }] : [];
    });
}

export function refillCentralRunCreditBanks(
  state: GameState,
  effects?: ResolvedGameEffect[],
) {
  for (const { instance, mechanic } of installedSources(state)) {
    if (instance.maintenance) continue;
    if (instance.runnerCentralRunCreditBanks)
      throw Error("run_success_credit_banks_still_bound_from_previous_turn");
    const funds: NonNullable<CardInstance["runnerCentralRunCreditBanks"]> = {};
    for (const serverId of centralServers) {
      const amount = mechanic.credits[serverId];
      if (amount === undefined) continue;
      funds[serverId] = amount;
      effects?.push({
        effectId:
          "runner.central-bank.fill." + instance.instanceId + "." + serverId,
        kind: "add_hosted_credits",
        amount,
        reason: "central_run_credit_bank_filled",
        side: "runner",
        visibility: "public",
        serverId,
        sourceDefinitionId: instance.definitionId,
        sourceTitle: definitionFor(state, instance.instanceId).title,
        sourceCardInstanceId: instance.instanceId,
      });
    }
    instance.runnerCentralRunCreditBanks = funds;
  }
}

function appendReceipt(
  action: LegalAction | undefined,
  kind:
    | "runnerCentralRunCreditBanksPaidJson"
    | "runnerCentralRunCreditBanksExpiredJson",
  receipts: Array<{
    sourceDefinitionId: number;
    serverId: Central;
    amount: number;
  }>,
) {
  if (!action || receipts.length === 0) return;
  if (action.payload?.[kind] !== undefined)
    throw Error("duplicate_central_run_credit_bank_receipt");
  action.payload = { ...action.payload, [kind]: JSON.stringify(receipts) };
}

export function settleCentralSuccessfulRunCreditBanks(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
  action?: LegalAction,
) {
  if (serverId !== "hq" && serverId !== "rd" && serverId !== "archives") return;
  const receipts: Array<{
    sourceDefinitionId: number;
    serverId: Central;
    amount: number;
  }> = [];
  for (const { instance } of installedSources(state)) {
    const funds = instance.runnerCentralRunCreditBanks;
    if (!funds || instance.maintenance) continue;
    const amount = funds[serverId];
    if (!amount) continue;
    delete funds[serverId];
    if (!Object.keys(funds).length) delete instance.runnerCentralRunCreditBanks;
    const result = applyCreditGain(state, {
      side: "runner",
      baseAmount: amount,
      source: {
        kind: "hosted_credit_take",
        sourceCardId: instance.instanceId,
        sourceDefinitionId: instance.definitionId,
        reason: "central_success_credit_bank",
      },
    });
    receipts.push({
      sourceDefinitionId: instance.definitionId,
      serverId,
      amount: result.creditedAmount,
    });
  }
  appendReceipt(action, "runnerCentralRunCreditBanksPaidJson", receipts);
}

export function expireCentralRunCreditBanks(
  state: GameState,
  action: LegalAction,
) {
  const receipts: Array<{
    sourceDefinitionId: number;
    serverId: Central;
    amount: number;
  }> = [];
  for (const { instance } of installedSources(state)) {
    const funds = instance.runnerCentralRunCreditBanks;
    if (!funds) continue;
    for (const serverId of centralServers) {
      const amount = funds[serverId];
      if (amount)
        receipts.push({
          sourceDefinitionId: instance.definitionId,
          serverId,
          amount,
        });
    }
    delete instance.runnerCentralRunCreditBanks;
  }
  appendReceipt(action, "runnerCentralRunCreditBanksExpiredJson", receipts);
}
