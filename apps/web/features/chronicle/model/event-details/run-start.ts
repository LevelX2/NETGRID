import { runStartWindowPass, spendLimitDecision } from "../run-spend-limit";
import type { EventDetailContext } from "../event-detail-context";
import { type ChronicleDetail } from "../detail-types";
import { cardDefinitionIdsFromCsv } from "../../../cards/card-definition-id";
import { paidRunStartMove, runStartMoveWindow, runStartReorderDetail } from "../run-start-movement";
import { activatedRun } from "../activated-run";
import { chronicleServerLabel, runStartStrengthSources } from "../chronicle-public-location";

export function runStartRedirectDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { p, s, n, name, t, say } = facts;
  const decision = s("startOfRunRedirectDecision");
  if (decision !== "apply" && decision !== "pass") return;
  const origin = s("originalServerLabel");
  if (!origin) throw Error("chronicle_run_redirect_origin_missing");
  if (decision === "pass") {
    const ids = cardDefinitionIdsFromCsv(p.redirectSourceDefinitionIds);
    const sources = ids.map(name);
    if (!ids.length || sources.some((source) => !source))
      throw Error("chronicle_run_redirect_sources_missing");
    const id = ids[0];
    const cardTitle = id && ids.every(other => other === id) ? name(id) : undefined;
    return {
      ...say(
        p.originalServerId && p.originalServerId === facts.context.runGroupServerId
          ? "groupedRunRedirectDeclined" : "runRedirectDeclined",
        {
          source: sources.join(", "),
          origin: chronicleServerLabel(origin, t),
        },
        undefined,
        "run",
      ),
      replaceCardContext: true,
      ...(id && cardTitle ? { cardDefinitionId: id, cardTitle } : {}),
      chips: [],
    };
  }
  const destination = s("selectedServerLabel");
  const amount = n("paidCredits");
  const sourceId = p.runStartRedirectSourceDefinitionId;
  const source = name(sourceId);
  if (
    !sourceId ||
    !source ||
    !destination ||
    amount === undefined ||
    !Number.isSafeInteger(amount) ||
    amount < 0
  )
    throw Error("chronicle_run_redirect_result_missing");
  return {
    ...say(
      p.selectedServerId && p.selectedServerId === facts.context.runGroupServerId
        ? "groupedRunRedirectApplied" : "runRedirectApplied",
      {
        source,
        origin: chronicleServerLabel(origin, t),
        destination: chronicleServerLabel(destination, t),
        amount,
      },
      undefined,
      "run",
    ),
    replaceCardContext: true,
    cardDefinitionId: sourceId,
    cardTitle: source,
    chips: [],
  };
}

export function prepaidRunDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { p, sourceId, say } = facts;
  if (typeof p.prepaidRunActivationPaid === "boolean") {
    if (
      sourceId === undefined ||
      typeof p.prepaidRunPaymentPending !== "boolean" ||
      typeof p.serverId !== "string"
    )
      throw Error("chronicle_prepaid_run_binding_missing");
    const grouped = p.serverId === facts.context.runGroupServerId;
    if (p.prepaidRunPaymentPending) {
      if (!facts.context.runFundingSettled)
        return say("overloadedRunPaymentPending", {}, undefined, "run");
      return say(
        grouped ? "groupedOverloadedRunActivation" : "overloadedRunActivation",
        {}, undefined, "run",
      );
    }
    const declared = activatedRun(facts.event)?.roll?.serverId;
    if (declared && declared !== p.serverId)
      return say(
        p.prepaidRunActivationPaid ? "overloadedRunDeclared" : "prepaidRunDeclared",
        { server: chronicleServerLabel(declared, facts.t) }, undefined, "run",
      );
    const key = p.prepaidRunActivationPaid
      ? grouped ? "groupedOverloadedRunStarted" : "overloadedRunStarted"
      : grouped ? "groupedPrepaidRunStarted" : "prepaidRunStarted";
    return say(key, {}, undefined, "run");
  }
}

export function conditionalAccessAndExposeDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { p, n, d, b, name, source, known, say } = facts;
  if (typeof p.conditionalAccessBonusApplied === "boolean")
    return say(
      p.conditionalAccessBonusApplied
        ? "conditionalAccessAdded"
        : "conditionalAccessNotAdded",
      { amount: known(n("additionalAccessCount")) },
      undefined,
      "run",
    );
  if (b("runStartExposePaid") === false)
    return say(
      "runStartExposeDeclined",
      { source: name(d("runStartExposeSourceDefinitionId")) ?? source },
      undefined,
      "run",
    );
}

export function fortRunWindowDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { t, p, n, s, name, say } = facts;
  if (p.fortRunWindowAbility === "swap_rezzed_ice_between_forts_at_run_start" ||
      p.fortRunWindowAbility === "move_rezzed_ice_from_other_fort_to_outermost_at_run_start")
    return paidRunStartMove(facts);
  if (s("fortRunWindowAbility") === "boost_other_fort_ice_at_run_start") {
    const strength = p.runStartStrength;
    const sourceId = strength?.sourceDefinitionId;
    const slot = strength?.sourceIcePosition;
    const source = name(sourceId);
    const count = n("runStartStrengthTargetCount");
    const amount = n("runStartStrengthAmount");
    const positions = s("runStartStrengthTargetPositions");
    if (
      !sourceId || !source || !strength?.serverId ||
      slot === undefined || !Number.isSafeInteger(slot) || slot < 0 ||
      count === undefined ||
      count < 0 ||
      !amount ||
      (count > 0 && !positions)
    )
      throw Error("chronicle_run_start_strength_binding_missing");
    const destination = chronicleServerLabel(strength.serverId, t);
    const grouped = strength.serverId === facts.context.runGroupServerId;
    return {
      ...say(
        count === 0
          ? grouped ? "groupedFortIceStrengthPaidEmpty" : "fortIceStrengthPaidEmpty"
          : grouped ? "groupedFortIceStrengthPaid" : "fortIceStrengthPaid",
        {
          source: t("details.namedIceSlot", { card: source, position: slot + 1 }),
          destination,
          count,
          amount,
          positions: (positions ?? "")
            .split(",")
            .map((p) => Number(p) + 1)
            .join(", "),
        },
        undefined,
        "run",
      ),
      groupLabel: t("group.run", { server: destination }),
      replaceCardContext: true,
      cardDefinitionId: sourceId,
      cardTitle: source,
      chips: [],
    };
  }
  if (s("runStartStrengthDecision") === "declined") {
    const server = p.runStartStrength?.serverId;
    if (!server) throw Error("chronicle_run_start_strength_decline_binding_missing");
    const destination = chronicleServerLabel(server, t);
    const sources = runStartStrengthSources(p, name, t);
    const id = p.runStartStrength?.sources?.[0]?.sourceDefinitionId;
    const cardTitle = id && p.runStartStrength?.sources?.every(s => s.sourceDefinitionId === id)
      ? name(id) : undefined;
    return {
      ...say(
        server === facts.context.runGroupServerId ? "groupedFortIceStrengthDeclined" : "fortIceStrengthDeclined",
        { source: sources.join(", "), destination },
        undefined,
        "run",
      ),
      groupLabel: t("group.run", { server: destination }),
      replaceCardContext: true,
      ...(id && cardTitle ? { cardDefinitionId: id, cardTitle } : {}),
      chips: [],
    };
  }
  if (p.runStartIceMoveDecision === "declined" || p.runStartIceSwapDecision === "declined") {
    const kind = p.runStartIceMoveDecision === "declined" ? "move" : "swap";
    const { title, destination, sourceId: id } = runStartMoveWindow(
      p, kind, name, t, facts.subject, p.runStartIceMovement?.serverId === facts.context.runGroupServerId,
    );
    const cardTitle = id && name(id);
    return {
      title, category: "run", visibility: "public",
      groupLabel: t("group.run", { server: destination }),
      replaceCardContext: true,
      ...(id && cardTitle ? { cardDefinitionId: id, cardTitle } : {}),
      chips: [],
    };
  }
  return runStartReorderDetail(facts) ?? spendLimitDecision(facts) ?? runStartWindowPass(facts);
}
