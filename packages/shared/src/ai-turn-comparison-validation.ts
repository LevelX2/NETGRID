import { hasOnlyAiPlanFirstFields } from "./ai-debug-fields";

export function isAiTurnPlanningDefenseComparison(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "selectedLineId",
      "lines",
      "rejected",
    ]) &&
    (candidate.selectedLineId === undefined ||
      typeof candidate.selectedLineId === "string") &&
    Array.isArray(candidate.lines) &&
    candidate.lines.every((entry) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return false;
      const line = entry as Record<string, unknown>;
      return (
        hasOnlyAiPlanFirstFields(line, [
          "lineId",
          "targetServerId",
          "disposition",
          "actionCount",
          "fundingGapBefore",
          "fundingGapAfter",
          "rezReadyAfterLine",
          "bluffValue",
          "defenseValue",
          "economyValue",
          "totalValue",
        ]) &&
        typeof line.lineId === "string" &&
        typeof line.targetServerId === "string" &&
        [
          "install_rez_ready",
          "fund_then_install",
          "stage_for_later_rez",
          "bounded_bluff",
          "draw_for_ice",
        ].includes(String(line.disposition)) &&
        typeof line.rezReadyAfterLine === "boolean" &&
        [
          "actionCount",
          "fundingGapBefore",
          "fundingGapAfter",
          "bluffValue",
          "defenseValue",
          "economyValue",
          "totalValue",
        ].every(
          (field) =>
            typeof line[field] === "number" && Number.isFinite(line[field]),
        )
      );
    }) &&
    Array.isArray(candidate.rejected) &&
    candidate.rejected.every((entry) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return false;
      const rejected = entry as Record<string, unknown>;
      return (
        hasOnlyAiPlanFirstFields(rejected, [
          "defenseId",
          "actionId",
          "reasonCode",
        ]) &&
        typeof rejected.defenseId === "string" &&
        (rejected.actionId === undefined ||
          typeof rejected.actionId === "string") &&
        typeof rejected.reasonCode === "string"
      );
    })
  );
}

export function isAiTurnPlanningAgendaComparison(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "opportunityKey",
      "selectedFamily",
      "selectionReason",
      "randomizationEligible",
      "lines",
    ]) &&
    typeof candidate.opportunityKey === "string" &&
    (candidate.selectedFamily === undefined ||
      [
        "safekeeping",
        "pure_rush",
        "combined_rush",
        "score_continuation",
        "safe_setup",
        "fund_setup",
      ].includes(String(candidate.selectedFamily))) &&
    typeof candidate.selectionReason === "string" &&
    typeof candidate.randomizationEligible === "boolean" &&
    Array.isArray(candidate.lines) &&
    candidate.lines.every((entry) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return false;
      const line = entry as Record<string, unknown>;
      return (
        hasOnlyAiPlanFirstFields(line, [
          "lineId",
          "family",
          "actionCount",
          "agendaProgress",
          "defense",
          "economy",
          "risk",
          "worstCaseFloor",
          "expectedValue",
          "windowRisk",
        ]) &&
        typeof line.lineId === "string" &&
        [
          "safekeeping",
          "pure_rush",
          "combined_rush",
          "score_continuation",
          "safe_setup",
          "fund_setup",
        ].includes(String(line.family)) &&
        [
          "actionCount",
          "agendaProgress",
          "defense",
          "economy",
          "risk",
          "worstCaseFloor",
          "expectedValue",
        ].every(
          (field) =>
            typeof line[field] === "number" && Number.isFinite(line[field]),
        ) &&
        (line.windowRisk === undefined ||
          isAiAgendaWindowRiskDebug(line.windowRisk))
      );
    })
  );
}

function isAiAgendaWindowRiskDebug(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const risk = value as Record<string, unknown>;
  if (
    !hasOnlyAiPlanFirstFields(risk, [
      "knowledge",
      "stateVersion",
      "horizon",
      "maximumAccessiblePoints",
      "conditionalPointExposure",
      "terminalAccessPossible",
      "runnerClicks",
      "runnerCredits",
      "reservedScoreCredits",
      "jointRezCredits",
      "servers",
      "uncertainties",
      "reason",
    ]) ||
    !Number.isSafeInteger(risk.stateVersion) ||
    Number(risk.stateVersion) < 0
  )
    return false;
  if (risk.knowledge === "unknown") return typeof risk.reason === "string";
  return (
    risk.knowledge === "known" &&
    risk.horizon === "next_runner_turn" &&
    [
      "maximumAccessiblePoints",
      "conditionalPointExposure",
      "runnerClicks",
      "runnerCredits",
      "reservedScoreCredits",
      "jointRezCredits",
    ].every(
      (field) =>
        typeof risk[field] === "number" &&
        Number.isFinite(risk[field]) &&
        Number(risk[field]) >= 0,
    ) &&
    typeof risk.terminalAccessPossible === "boolean" &&
    Array.isArray(risk.uncertainties) &&
    risk.uncertainties.every((item) => typeof item === "string") &&
    Array.isArray(risk.servers) &&
    risk.servers.every((entry) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return false;
      const server = entry as Record<string, unknown>;
      if (
        !hasOnlyAiPlanFirstFields(server, [
          "serverId",
          "accessProbability",
          "conditionalExpectedPoints",
          "maximumPoints",
        ]) ||
        typeof server.serverId !== "string" ||
        !["conditionalExpectedPoints", "maximumPoints"].every(
          (field) =>
            typeof server[field] === "number" &&
            Number.isFinite(server[field]) &&
            Number(server[field]) >= 0,
        )
      )
        return false;
      if (
        !server.accessProbability ||
        typeof server.accessProbability !== "object" ||
        Array.isArray(server.accessProbability)
      )
        return false;
      const probability = server.accessProbability as Record<string, unknown>;
      return (
        hasOnlyAiPlanFirstFields(probability, ["numerator", "denominator"]) &&
        Number.isSafeInteger(probability.numerator) &&
        Number.isSafeInteger(probability.denominator) &&
        Number(probability.numerator) >= 0 &&
        Number(probability.denominator) > 0 &&
        Number(probability.numerator) <= Number(probability.denominator)
      );
    })
  );
}
