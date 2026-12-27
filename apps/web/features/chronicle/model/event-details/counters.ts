import type { EventDetailContext } from "../event-detail-context";
import { type ChronicleDetail } from "../detail-types";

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
    context,
    server,
    ability,
    n,
    s,
    b,
    sourceId,
    target,
    known,
    say,
    detail,
  } = facts;
  if (b("delayedInstallChoiceOpened")) return say("shellInstallChoice");
  const initialMode = s("delayedInstallSubtype");
  if (initialMode)
    return say("shellInstallSubtype", {
      subtype:
        initialMode === "code_gate"
          ? "Code Gate"
          : initialMode[0]!.toUpperCase() + initialMode.slice(1),
    });
  if (s("shellTradersAbility") === "set_aside_from_grip")
    return say("shellSetAside", {
      card: context.cardTitle ?? s("title") ?? target,
      counters: known(n("shellCounterAmount")),
    });
  if (
    ["remove_shell_counter", "start_turn_remove_shell_counter"].includes(
      s("shellTradersAbility") ??
        (sourceId === 388 ? ability : undefined) ??
        "",
    )
  )
    return say(
      "shellRemoved",
      {
        card: context.cardTitle ?? target,
        remaining: known(n("remainingCounters")),
      },
      b("installedFromSpecialZone") === true
        ? detail("freeInstalled")
        : b("shellAutoInstallPendingMemoryTrash") === true
          ? detail("muRequired")
          : undefined,
    );
  if (ability === "remove_runner_trace_counter")
    return say("traceCounterRemoved", {
      amount: known(n("removedCounterAmount")),
      remaining: known(n("remainingCounters")),
    });
  if (ability === "broken_ice_virus_counter") {
    const added = n("brokenIceVirusCounterAdded");
    const remaining = n("remainingCounters");
    if (added === undefined || remaining === undefined || added < 0 || remaining < added)
      throw Error("chronicle_virus_counter_result_missing");
    // The public event names the first target and totals across all selected ICE.
    return say("virusOnBrokenIce", { target, added, remaining }, undefined, "run");
  }
  if (ability === "pox_counter")
    return say(
      "virusTarget",
      { target: s("targetServerLabel") ?? server, remaining: known(n("remainingCounters", "poxCountersAfter")) },
      undefined,
      "run",
    );
  if (ability === "broken_ice_virus_counter_choice")
    return say(
      "virusTargetChoice",
      { count: known(n("brokenIceVirusCounterCandidateCount")) },
      undefined,
      "run",
    );
}
