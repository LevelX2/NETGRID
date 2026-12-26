import { createTranslator } from "use-intl/core";
import deMessages from "../../../messages/de.json";
import type {
  PublicCounterMutationScope,
  PublicResolvedGameEffect,
} from "@netgrid/shared";
import type { ChronicleTranslate } from "./types";
import {
  publicCardTitle,
  type PublicCardPresentationsById,
} from "../../cards/public-card-presentation";
import { chronicleServerLabel } from "./chronicle-public-location";

const COUNTER_TYPES = new Set([
  "strength_penalty",
  "strength_bonus",
  "puzzle",
  "acid",
  "leech",
  "strain",
  "rip",
  "software",
  "murphy",
  "hack",
  "data_raven",
  "doppelganger",
  "yank",
  "tangle",
  "obsolescence",
  "partition",
  "cerberus",
  "mastiff",
  "crying",
  "garbage",
  "tax",
  "vienna",
  "pipe",
  "spy",
  "jar",
  "bit",
  "virus",
  "power",
  "credit",
  "recurring",
  "shell",
  "advancement",
  "agenda",
  "pox",
  "pattel",
  "cockroach",
  "cam",
  "cascade",
  "skivviss",
  "socket",
  "highlighter",
  "scaldan",
  "boardwalk",
  "successful_hq_run_pair_credit",
  "chaos",
  "doom",
  "crumble",
  "thought",
  "gremlin",
  "incubate",
  "quality",
  "ldl",
  "bug",
]);

export function counterTitle(
  type: string | undefined,
  t: ChronicleTranslate,
  amount?: number,
): string {
  const canonical = type ? (COUNTER_ALIASES[type] ?? type) : undefined;
  return canonical && COUNTER_TYPES.has(canonical)
    ? t(`details.counter_${canonical}`, { amount: amount ?? "unknown" })
    : t("details.counterUnknown");
}

const COUNTER_ALIASES: Record<string, string> = {
  trace_tag_counter: "data_raven",
  link_reduction_counter: "doppelganger",
  doppelganger_antibody: "doppelganger",
  breaker_strength_penalty: "strength_penalty",
  breaker_strength_bonus: "strength_bonus",
  pattel_antibody: "pattel",
  socket_archives: "socket",
  socket_hq: "socket",
  socket_rd: "socket",
  recurring_credit: "recurring",
};

const germanChronicleTranslate = createTranslator({
  locale: "de",
  messages: deMessages,
  namespace: "Chronicle",
  onError: (error) => {
    throw error;
  },
}) as unknown as ChronicleTranslate;

export function installedCounterLocation(
  scope: Extract<PublicCounterMutationScope, { kind: "installed_corp_card" }>,
  t: ChronicleTranslate = germanChronicleTranslate,
) {
  const match = /^(ice|root):(0|[1-9]\d*)$/u.exec(scope.positionKey);
  if (
    !match ||
    match[1] !== scope.area ||
    !Number.isSafeInteger(Number(match[2]) + 1)
  )
    throw Error("chronicle_counter_position_invalid");
  return t(
    scope.area === "ice"
      ? "details.counterTargetIce"
      : "details.counterTargetRoot",
    {
      server: chronicleServerLabel(scope.serverId, t),
      position: Number(match[2]) + 1,
    },
  );
}

export function chronicleCounterMutationResult(
  effect: PublicResolvedGameEffect,
  catalog?: PublicCardPresentationsById,
  t: ChronicleTranslate = germanChronicleTranslate,
): string {
  const mutation = effect.counterMutation;
  if (!mutation) throw Error("chronicle_counter_mutation_missing");
  const scope = mutation.scope;
  const card =
    publicCardTitle(effect.cardDefinitionId, catalog) ?? effect.cardTitle;
  let target: string;
  if (scope.kind === "installed_corp_card") {
    const location = installedCounterLocation(scope, t);
    target = card
      ? t("details.counterTargetNamed", { card, location })
      : location;
  } else if (scope.kind === "server") {
    target = chronicleServerLabel(scope.serverId, t);
  } else if (scope.kind === "side" || scope.kind === "shared_pool") {
    target = t(`side.${scope.kind === "side" ? scope.side : scope.ownerSide}`);
  } else if (scope.kind === "public_card") {
    target = card ?? t("card.unknown");
  } else if (scope.kind === "game") {
    target = t("actor.game");
  } else {
    throw Error("chronicle_counter_scope_invalid");
  }
  const keys = {
    remove: "counterMutationRemoved",
    purge: "counterMutationRemoved",
    add: "counterMutationAdded",
    set: "counterMutationSet",
    refresh: "counterMutationRefreshed",
  } as const;
  const result = t(`details.${keys[mutation.operation]}`, {
    target,
    counter: counterTitle(mutation.counterType, t, mutation.amount),
    changed: mutation.amount,
    remaining: mutation.after,
  });
  if (
    effect.paidCredits !== undefined &&
    (!Number.isSafeInteger(effect.paidCredits) || effect.paidCredits < 0)
  )
    throw Error("chronicle_counter_payment_invalid");
  return effect.paidCredits !== undefined && effect.paidCredits > 0
    ? `${t("effect.creditsPaidChip", { amount: effect.paidCredits })}; ${result}`
    : result;
}
