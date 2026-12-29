import { counterTitle, installedCounterLocation } from "../counter-detail";
import { requirePublicCardTitle, type PublicCardPresentationsById } from "../../../cards/public-card-presentation";
import type { EventDetailContext } from "../event-detail-context";
import { type ChronicleDetail } from "../detail-types";
import type { ChronicleTranslate } from "../types";
import { PUBLIC_COUNTER_MUTATION_SCHEMA_VERSION, isRunId, isRemoteServerId, isPublicResolvedGameEffectId, type PublicEventPayload, type PublicResolvedGameEffect } from "@netgrid/shared";
import { chronicleServerLabel } from "../chronicle-public-location";
import { cardDefinitionIdValue, cardDefinitionIdsFromCsv } from "../../../cards/card-definition-id";
import { quantity, record } from "../detail-payload";
import { payloadAbilityId } from "../../../actions/action-payload";


export function virusPurgeDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { action, n, known, say } = facts;
  if (action === "purge_virus_counters")
    return say(
      "virusPurge",
      { count: known(n("purgedVirusCounters", "removedCounterAmount")) },
      undefined,
      "danger",
    );
  if (action === "purge_runner_virus_counters")
    return say(
      "virusPurgeDebt",
      {
        count: known(n("purgedRunnerVirusCounters")),
        debt: known(n("actionDebtAdded")),
      },
      undefined,
      "danger",
    );
}

export function agendaCreditCountersDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { n, s, known, say } = facts;
  if (["corporate_coup", "political_coup"].includes(s("agendaAbility") ?? ""))
    return say(
      "coupTake",
      {
        amount: known(
          n("gainedCredits", "gainCreditsAmount", "removePowerCounterAmount"),
        ),
        spent: known(n("spentPowerCounters", "removePowerCounterAmount")),
        remaining: known(n("remainingPowerCounters")),
      },
      undefined,
      "economy",
    );
}

export function storedAndVirusCountersDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const {
    t,
    ability,
    n,
    s,
    known,
    say,
  } = facts;
  const delayed = delayedInstallCounterDetail(facts);
  if (delayed) return delayed;
  if (ability === "remove_runner_trace_counter") {
    const paid = n("paidCredits");
    return {
      ...say("traceCounterRemoved", {
        amount: known(n("removedCounterAmount")),
        counter: counterTitle(s("counterType"), t, n("removedCounterAmount")),
        remaining: known(n("remainingCounters")),
      }, paid === undefined ? undefined : t("effect.creditsPaidChip", { amount: paid })),
      importance: "important",
    };
  }
  if (ability === "pox_counter")
    throw Error("chronicle_fort_virus_counter_receipt_missing");
}

/** Successful-run counter outcomes are independent effects, not the action's
 * primary narrative. The historic fort receipt also carries installed ICE. */
export function isFortVirusCounterEffect(effect: Partial<PublicResolvedGameEffect>): boolean {
  return effect.fortVirusCounter !== undefined ||
    (effect.reason === "runner_virus_successful_run" &&
      (effect.counterType === "pox" || effect.counterType === "fait" || effect.counterType === "pattel"));
}

/** Validate the recognized receipt before any generic parsing or redaction
 * can silently discard it. Errors never contain the untrusted payload. */
export function assertFortVirusCounterEffectKind(effect: Partial<PublicResolvedGameEffect>): void {
  if (effect.kind !== "counter_change" || effect.visibility !== "public" ||
      effect.reason !== "runner_virus_successful_run" || effect.side !== "runner" ||
      (effect.counterType !== "pox" && effect.counterType !== "fait" && effect.counterType !== "pattel") ||
      (effect.counterType === "pattel") !== (effect.fortVirusCounter?.targetScope !== undefined) ||
      (effect.counterType === "pattel" && !effect.fortVirusCounter?.targetScope))
    throw Error("chronicle_fort_virus_counter_binding_invalid");
}

function readFortVirusCounterReceipt(effect: PublicResolvedGameEffect) {
  const { counterType, runId, serverId, addedCounterAmount: added,
    remainingCounters: remaining, counterMutation: mutation, fortVirusCounter: receipt } = effect;
  assertFortVirusCounterEffectKind(effect);
  const scope = receipt?.targetScope;
  if (!isPublicResolvedGameEffectId(effect.effectId) || !isRunId(runId) ||
      !cardDefinitionIdValue(effect.sourceDefinitionId) ||
      typeof effect.sourceCardInstanceId !== "string" || !effect.sourceCardInstanceId ||
      (!isRemoteServerId(serverId) && !["hq", "rd", "archives"].includes(serverId ?? "")) ||
      (counterType === "fait" && !isRemoteServerId(serverId)) ||
      (scope && (scope.kind !== "installed_corp_card" || scope.area !== "ice" || scope.serverId !== serverId ||
        effect.targetCardInstanceId !== undefined ||
        (effect.targetCardDefinitionId !== undefined && !cardDefinitionIdValue(effect.targetCardDefinitionId)))) ||
      !quantity(added) || !quantity(remaining) || added > remaining || !receipt ||
      !quantity(receipt.pending) || !quantity(receipt.prevented) ||
      !quantity(receipt.creditsPaid) || !quantity(receipt.chargesSpent) ||
      added + receipt.pending + receipt.prevented <= 0 ||
      receipt.chargesSpent > receipt.prevented ||
      (receipt.creditsPaid > 0) !== (receipt.prevented > receipt.chargesSpent) ||
      (added > 0 ? !mutation || mutation.schemaVersion !== PUBLIC_COUNTER_MUTATION_SCHEMA_VERSION ||
        mutation.operation !== "add" || mutation.counterType !== counterType ||
        (scope ? mutation.scope?.kind !== "installed_corp_card" || mutation.scope.area !== scope.area ||
          mutation.scope.serverId !== scope.serverId || mutation.scope.positionKey !== scope.positionKey
          : mutation.scope?.kind !== "server" || mutation.scope.serverId !== serverId) ||
        mutation.amount !== added || mutation.after !== remaining || mutation.before !== remaining - added
        : mutation !== undefined))
    throw Error("chronicle_fort_virus_counter_binding_invalid");
  if (scope) installedCounterLocation(scope); // shared validated positional contract
  return { receipt, scope, added, remaining };
}

/** The current assignment aggregate is covered only by a complete set of
 * bound source receipts on the same event. Deferred units count as assigned,
 * never as added; shared target totals are taken once at their latest receipt. */
export function boundBrokenIceVirusCounterOutcome(payload: PublicEventPayload): void {
  const effects = (payload.resolvedEffects ?? []).filter(effect => effect &&
    (effect.fortVirusCounter?.targetScope !== undefined ||
      (effect.reason === "runner_virus_successful_run" && effect.counterType === "pattel")));
  if (!effects.length)
    throw Error("chronicle_fort_virus_counter_receipt_missing");
  const sourceIds = new Set<string>();
  const totals = new Map<string, number>();
  let added = 0;
  for (const effect of effects) {
    const binding = readFortVirusCounterReceipt(effect);
    if (!binding.scope || !effect.sourceCardInstanceId || sourceIds.has(effect.sourceCardInstanceId) ||
        effect.runId !== effects[0]!.runId || (payload.runId !== undefined && effect.runId !== payload.runId))
      throw Error("chronicle_fort_virus_counter_binding_invalid");
    sourceIds.add(effect.sourceCardInstanceId);
    const key = `${binding.scope.serverId}:${binding.scope.positionKey}`;
    const previous = totals.get(key);
    if (previous !== undefined && previous + binding.added !== binding.remaining)
      throw Error("chronicle_fort_virus_counter_binding_invalid");
    totals.set(key, binding.remaining);
    added += binding.added;
  }
  if (effects.length !== payload.brokenIceVirusCounterAssignmentCount ||
      added !== payload.brokenIceVirusCounterAdded ||
      [...totals.values()].reduce((sum, total) => sum + total, 0) !== payload.remainingCounters)
    throw Error("chronicle_fort_virus_counter_binding_invalid");
}

export function fortVirusCounterOutcomeTitle(
  effect: PublicResolvedGameEffect, source: string | undefined, t: ChronicleTranslate,
  cards?: PublicCardPresentationsById,
): string {
  const { receipt, scope, added, remaining } = readFortVirusCounterReceipt(effect);
  if (!source) throw Error("chronicle_fort_virus_counter_binding_invalid");
  let target = chronicleServerLabel(effect.serverId, t);
  if (scope) {
    const location = installedCounterLocation(scope, t);
    const targetDefinitionId = cardDefinitionIdValue(effect.targetCardDefinitionId);
    target = targetDefinitionId === undefined ? location
      : t("details.counterTargetNamed", { card: requirePublicCardTitle(targetDefinitionId, cards), location });
  }
  return [
    t("details.fortVirusCounterResult", { source, fort: target, counter: counterTitle(effect.counterType, t, added), added, remaining }),
    ...(receipt.pending ? [t("details.fortVirusCounterPending", { amount: receipt.pending })] : []),
    ...(receipt.prevented ? [t("details.fortVirusCounterPrevented", { amount: receipt.prevented })] : []),
    ...(receipt.creditsPaid ? [t("details.fortVirusCounterPaid", { amount: receipt.creditsPaid })] : []),
    ...(receipt.chargesSpent ? [t("details.fortVirusCounterCharges", { amount: receipt.chargesSpent })] : []),
  ].join(" ");
}

/** Both the action and the automatic turn-start effect describe the same
 * public counter outcome. Neither may infer an installation from zero alone. */
export function delayedInstallCounterOutcomeTitle(
  t: ChronicleTranslate,
  receipt: {
    source: string;
    card: string;
    removed: unknown;
    remaining: unknown;
    opened: unknown;
    installed: unknown;
    removedFromGame: unknown;
    waived: unknown;
    paid?: number | undefined;
    requiredPaid?: boolean;
    agendaCost?: number | undefined;
    agendaPaid?: number | undefined;
    subtype?: string | undefined;
    trashed?: readonly string[];
    host?: string | undefined;
  },
): string {
  const {
    source,
    card,
    removed,
    remaining,
    opened,
    installed,
    removedFromGame,
    waived,
    paid,
    requiredPaid,
    agendaCost,
    agendaPaid,
    subtype,
    trashed,
    host,
  } = receipt;
  if (
    !quantity(removed) ||
    !quantity(remaining) ||
    typeof opened !== "boolean" ||
    typeof installed !== "boolean" ||
    typeof removedFromGame !== "boolean" ||
    (opened
      ? removed !== 0 || remaining !== 1 || installed || removedFromGame
      : removed !== 1 ||
        (remaining === 0
          ? installed === removedFromGame
          : installed || removedFromGame)) ||
    (requiredPaid ? paid !== 1 : paid !== undefined && paid !== 0) ||
    (installed ? waived !== true : waived === true) ||
    ((agendaCost !== undefined || agendaPaid !== undefined) &&
      (!installed ||
        !quantity(agendaCost) ||
        !quantity(agendaPaid) ||
        agendaCost !== agendaPaid ||
        !agendaPaid)) ||
    (subtype !== undefined &&
      (!installed || !["code_gate", "sentry", "wall"].includes(subtype))) ||
    (trashed?.length && !installed) ||
    (host !== undefined && !installed)
  )
    throw Error("chronicle_delayed_install_outcome_unbound");
  const text = opened
    ? t("details.shellInstallChoice", { source, target: card })
    : t("effect.shellCountersRemoved", { source, card, amount: removed });
  const parts = [
    text,
    t("details.delayedInstallRemaining", { amount: remaining }),
  ];
  if (paid !== undefined && paid > 0)
    parts.push(t("details.delayedInstallPaid", { amount: paid }));
  if (installed)
    parts.push(
      t("details.delayedInstallInstalled", {
        card: host ? t("details.accessRigHosted", { card, host }) : card,
      }),
    );
  if (removedFromGame) parts.push(t("details.delayedInstallRemoved", { card }));
  if (agendaPaid)
    parts.push(t("details.delayedInstallAgendaPaid", { amount: agendaPaid }));
  if (subtype) parts.push(t("details.delayedInstallSubtype", { subtype }));
  if (trashed?.length)
    parts.push(
      t("details.muTrashed", {
        count: trashed.length,
        cards: trashed.join(", "),
      }),
    );
  return parts.join(" ");
}

/** A published fact can be flat or carried by the existing amounts/targets
 * contract, but two supplied representations may not disagree. */
function delayedInstallField(
  p: PublicEventPayload,
  group: "amounts" | "targets",
  key: string,
  error: string,
): unknown {
  const flat = p[key],
    nested = record(p[group])?.[key];
  if (flat !== undefined && nested !== undefined && flat !== nested)
    throw Error(error);
  return flat !== undefined ? flat : nested;
}
function delayedInstallAmount(
  p: PublicEventPayload,
  key: string,
): number | undefined {
  const value = delayedInstallField(
    p,
    "amounts",
    key,
    "chronicle_delayed_install_outcome_unbound",
  );
  if (value === undefined) return;
  if (!quantity(value))
    throw Error("chronicle_delayed_install_outcome_unbound");
  return value;
}
function delayedInstallDefinition(p: PublicEventPayload, key: string) {
  const value = delayedInstallField(
    p,
    "targets",
    key,
    "chronicle_delayed_install_target_unbound",
  );
  if (value === undefined) return;
  const id = cardDefinitionIdValue(value);
  if (!id) throw Error("chronicle_delayed_install_target_unbound");
  return id;
}
function delayedInstallFlag(
  p: PublicEventPayload,
  key: string,
): boolean | undefined {
  const value = delayedInstallField(
    p,
    "targets",
    key,
    "chronicle_delayed_install_outcome_unbound",
  );
  if (value === undefined) return;
  if (typeof value !== "boolean")
    throw Error("chronicle_delayed_install_outcome_unbound");
  return value;
}

/** An explicitly bound effect slot is the only counter receipt the primary
 * choice replaces. A subsequent identical definition is still independent. */
export function boundDelayedInstallChoiceCounterEffect(
  p: PublicEventPayload,
): PublicResolvedGameEffect | undefined {
  const ability = payloadAbilityId(p);
  const reason = p.shellCounterRemovalReason;
  const id = p.delayedInstallCounterEffectId;
  // The actual producer emits the corresponding effect for all completed
  // start-turn choices. Opening a further window creates no such duplicate.
  const required =
    (ability === "start_turn_remove_shell_counter" ||
      ([
        "resolve_delayed_install_destination",
        "resolve_delayed_install_memory",
      ].includes(ability ?? "") &&
        reason === "start_turn")) &&
    delayedInstallFlag(p, "delayedInstallChoiceOpened") === false;
  if (id === undefined) {
    if (required)
      throw Error("chronicle_delayed_install_counter_effect_unbound");
    return;
  }
  const effect = p.resolvedEffects?.find((e) => e.effectId === id);
  const sourceId = delayedInstallDefinition(p, "sourceDefinitionId");
  const targetId = delayedInstallDefinition(p, "targetCardDefinitionId");
  if (
    !required ||
    !quantity(id) ||
    !effect ||
    effect.visibility !== "public" ||
    effect.side !== "runner" ||
    effect.kind !== "counter_change" ||
    effect.reason !== "start_of_turn" ||
    effect.counterType !== "shell" ||
    effect.sourceDefinitionId !== sourceId ||
    effect.cardDefinitionId !== targetId ||
    effect.removedCounterAmount !==
      delayedInstallAmount(p, "removedCounterAmount") ||
    effect.remainingCounters !== delayedInstallAmount(p, "remainingCounters") ||
    effect.delayedInstallChoiceOpened !==
      delayedInstallFlag(p, "delayedInstallChoiceOpened") ||
    effect.delayedInstallInstalledTarget !==
      delayedInstallFlag(p, "delayedInstallInstalledTarget") ||
    effect.delayedInstallRemovedFromGame !==
      delayedInstallFlag(p, "delayedInstallRemovedFromGame") ||
    effect.delayedInstallNormalCreditCostWaived !==
      delayedInstallFlag(p, "delayedInstallNormalCreditCostWaived") ||
    effect.installAgendaPointCost !==
      delayedInstallAmount(p, "installAgendaPointCost") ||
    effect.agendaPointCostPaid !==
      delayedInstallAmount(p, "agendaPointCostPaid")
  )
    throw Error("chronicle_delayed_install_counter_effect_unbound");
  return effect;
}

export function delayedInstallCounterDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { ability, p, s, name, t } = facts;
  if (
    ![
      "set_aside_from_grip",
      "remove_shell_counter",
      "start_turn_remove_shell_counter",
      "resolve_delayed_install_memory",
      "resolve_delayed_install_destination",
    ].includes(ability ?? "")
  )
    return;
  const sourceId = delayedInstallDefinition(p, "sourceDefinitionId");
  const targetId = delayedInstallDefinition(p, "targetCardDefinitionId");
  const source = name(sourceId) ?? s("sourceTitle");
  const card = name(targetId) ?? s("targetCardTitle");
  if (!sourceId || !targetId || !source || !card)
    throw Error("chronicle_delayed_install_target_unbound");
  const remaining = delayedInstallAmount(p, "remainingCounters");
  const base = {
    category: "card" as const,
    visibility: "public" as const,
    groupLabel: t("group.card"),
    replaceCardContext: true as const,
    cardDefinitionId: targetId,
    cardTitle: card,
    chips: [source, card],
    importance: "important" as const,
  };
  if (ability === "set_aside_from_grip") {
    const added = delayedInstallAmount(p, "addedCounterAmount");
    if (!quantity(added) || remaining !== added)
      throw Error("chronicle_delayed_install_preparation_unbound");
    return {
      ...base,
      title: t("details.shellSetAside", {
        subject: facts.subject,
        source,
        card,
        counters: added,
      }),
    };
  }
  const reason = p.shellCounterRemovalReason;
  if (
    (ability === "start_turn_remove_shell_counter" &&
      reason !== "start_turn") ||
    ([
      "resolve_delayed_install_destination",
      "resolve_delayed_install_memory",
    ].includes(ability ?? "") &&
      reason !== "paid" &&
      reason !== "start_turn")
  )
    throw Error("chronicle_delayed_install_outcome_unbound");
  boundDelayedInstallChoiceCounterEffect(p);
  const installed = delayedInstallFlag(p, "delayedInstallInstalledTarget");
  const hostId = delayedInstallDefinition(p, "hostDefinitionId");
  const host = name(hostId);
  if (hostId && (!installed || !host))
    throw Error("chronicle_delayed_install_target_unbound");
  const trashedIds =
    ability === "resolve_delayed_install_memory"
      ? cardDefinitionIdsFromCsv(
          delayedInstallField(
            p,
            "targets",
            "trashedCardDefinitionIds",
            "chronicle_delayed_install_memory_trash_unbound",
          ),
        )
      : [];
  const trashed = trashedIds
    .map(name)
    .filter((title): title is string => title !== undefined);
  if (ability === "resolve_delayed_install_memory") {
    const trashCount = delayedInstallAmount(p, "trashedCount");
    if (
      !quantity(trashCount) ||
      trashCount < 1 ||
      trashCount !== trashed.length ||
      trashedIds.length !== trashCount
    )
      throw Error("chronicle_delayed_install_memory_trash_unbound");
  }
  const subtype = delayedInstallField(
    p,
    "targets",
    "delayedInstallSubtype",
    "chronicle_delayed_install_outcome_unbound",
  );
  if (subtype !== undefined && typeof subtype !== "string")
    throw Error("chronicle_delayed_install_outcome_unbound");
  return {
    ...base,
    title: delayedInstallCounterOutcomeTitle(t, {
      source,
      card,
      removed: delayedInstallAmount(p, "removedCounterAmount"),
      remaining,
      opened: delayedInstallFlag(p, "delayedInstallChoiceOpened"),
      installed,
      removedFromGame: delayedInstallFlag(p, "delayedInstallRemovedFromGame"),
      waived: delayedInstallFlag(p, "delayedInstallNormalCreditCostWaived"),
      paid: delayedInstallAmount(p, "paidCredits"),
      requiredPaid: ability === "remove_shell_counter",
      agendaCost: delayedInstallAmount(p, "installAgendaPointCost"),
      agendaPaid: delayedInstallAmount(p, "agendaPointCostPaid"),
      subtype,
      trashed,
      host,
    }),
  };
}
