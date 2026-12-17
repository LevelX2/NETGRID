import type { EventFacts, EventDraft } from "./event-facts";
import { numberValue, stringValue } from "./payload";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { displayServerLabel } from "./locations";
import { creditLabel, phrase } from "./wording";
export function isPattelAccessCounterType(counterType: unknown): boolean {
  return (
    counterType === "breaker_strength_penalty" ||
    counterType === "pattel_antibody"
  );
}

export function counterLabel(counterType: unknown): string {
  if (counterType === "trace_tag_counter" || counterType === "data_raven")
    return "Data-Raven-Counter";
  if (counterType === "cerberus") return "Cerberus-Counter";
  if (counterType === "mastiff") return "Mastiff-Counter";
  if (counterType === "partition") return "Partitionsmarker";
  if (counterType === "obsolescence") return "Obsoleszenzmarker";
  if (counterType === "tangle") return "Verstrickungsmarker";
  if (counterType === "yank") return "Hirnrissmarker";
  if (counterType === "crying") return "Crying-Counter";
  if (
    counterType === "link_reduction_counter" ||
    counterType === "doppelganger_antibody"
  )
    return "Doppelganger-Counter";
  if (isPattelAccessCounterType(counterType)) return "Pattel-Counter";
  if (counterType === "cam") return "Kameramarker";
  if (counterType === "cockroach") return "Cockroach-Counter";
  if (counterType === "cascade") return "Cascade-Counter";
  if (counterType === "highlighter") return "Highlighter-Counter";
  if (counterType === "garbage") return "Garbage-Counter";
  if (counterType === "scaldan") return "Scaldan-Counter";
  if (counterType === "tax") return "Tax-Counter";
  if (counterType === "vienna") return "Vienna-Counter";
  if (counterType === "pipe") return "Pipe-Counter";
  if (counterType === "spy") return "Spy-Counter";
  if (counterType === "jar") return "Glasmarker";
  if (isSocketCounterType(counterType)) return "Socket-Counter";
  if (counterType === "recurring_credit") return "Recurring Credits";
  if (counterType === "bit") return "Bit";
  if (counterType === "shell") return "Shell-Counter";
  return counterType === "virus" ? "Virus-Counter" : "Counter";
}

export function isSocketCounterType(counterType: unknown): boolean {
  return (
    counterType === "socket_archives" ||
    counterType === "socket_hq" ||
    counterType === "socket_rd"
  );
}

export function describeTraceCounterRemoval(
  facts: EventFacts,
  item: EventDraft,
): void {
  const { subject, payload, baseChipList } = facts;
  const removed = numberValue(payload.removedCounterAmount) ?? 1;
  const remaining = numberValue(payload.remainingCounters) ?? 0;
  const paid = numberValue(payload.counterRemoveCreditCost);
  const counterText = counterLabel(payload.counterType);
  item.category = "card";
  item.importance = "important";
  item.visibility = "public";
  item.title = phrase(subject, `${removed} ${counterText} entfernt`);
  item.chips.splice(
    0,
    item.chips.length,
    ...baseChipList,
    counterText,
    `-${removed}`,
    `${remaining} übrig`,
    ...(paid !== undefined ? [`${paid} ${creditLabel(paid)}`] : []),
  );
}

export function applyCounterDetails(facts: EventFacts, item: EventDraft): void {
  const { actionType, abilityId, payload, subject } = facts;
  if (
    actionType === "trigger_ability" &&
    abilityId === "remove_runner_trace_counter"
  ) {
    describeTraceCounterRemoval(facts, item);
    return;
  }
  if (abilityId === "broken_ice_virus_counter_choice") {
    const candidateCount = numberValue(payload.pattelsVirusCandidateCount) ?? 0;
    item.category = "run";
    item.importance = "important";
    item.visibility = "public";
    item.title = phrase(
      subject,
      `Pattel's Virus-Zielwahl für ${candidateCount} ICE geöffnet`,
    );
    item.chips.push("Pattel's Virus", "Choice", `${candidateCount} ICE`);
  }
  if (abilityId === "broken_ice_virus_counter") {
    const remaining = numberValue(payload.remainingCounters);
    const targetDefinitionId = cardDefinitionIdValue(
      payload.targetCardDefinitionId,
    );
    item.category = "run";
    item.importance = "important";
    item.visibility = "public";
    item.cardDefinitionId = targetDefinitionId ?? item.cardDefinitionId;
    item.title = phrase(
      subject,
      `1 Virus-Counter mit Pattel's Virus auf ${item.cardTitle ?? "ein ICE"} gelegt`,
    );
    item.chips.push(
      "Pattel's Virus",
      "+1 Virus",
      ...(remaining !== undefined ? [`${remaining} auf ICE`] : []),
    );
  }
  if (abilityId === "pox_counter") {
    const countersAfter = numberValue(payload.poxCountersAfter);
    const targetServerLabel = displayServerLabel(
      stringValue(payload.targetServerLabel),
    );
    item.category = "run";
    item.importance = "important";
    item.visibility = "public";
    item.title = phrase(
      subject,
      `1 Pox-Counter auf ${targetServerLabel ?? "den angegriffenen Server"} gelegt`,
    );
    item.chips.push(
      "Pox",
      "+1 Virus",
      ...(targetServerLabel ? [targetServerLabel] : []),
      ...(countersAfter !== undefined ? [`${countersAfter} dort`] : []),
    );
  }
}
