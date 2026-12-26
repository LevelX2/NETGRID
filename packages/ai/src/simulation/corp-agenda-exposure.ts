import { isRemoteServerId } from "@netgrid/shared";
import type { CorpStrategyProbe } from "../plans/corp-strategy-probe";
import type { CorpDecisionObservation } from "../plans/corp-decision-observation";

type Observation = Pick<
  CorpDecisionObservation,
  "legal" | "version" | "windowPairs" | "windowChecks"
>;

function verifyInstallations(o: Observation) {
  let index = 0;
  for (const check of o.windowChecks) {
    const offer = o.legal.find((a) => a.action === check.action);
    if (
      check.version !== o.version ||
      offer?.type !== "install_card" ||
      !check.source ||
      offer.source !== check.source ||
      !check.site ||
      offer.site !== check.site ||
      !check.project ||
      !check.origins?.length ||
      check.origins.some((id) => !Number.isSafeInteger(id) || id < 0) ||
      !["score", "funded_development", "safekeeping"].includes(check.purpose) ||
      (check.projectedSite !== null &&
        (check.site === "new_remote"
          ? !isRemoteServerId(check.projectedSite)
          : check.projectedSite !== check.site))
    )
      throw Error("corp_explanation:agenda_window_binding");
    if (check.pair === null) {
      if (
        !check.reason ||
        (check.stoppedAt === "installation") !==
          (check.projectedSite === null) ||
        (check.stoppedAt !== "installation" &&
          check.stoppedAt !== "runner_window" &&
          check.stoppedAt !== check.purpose)
      )
        throw Error("corp_explanation:agenda_window_binding");
      continue;
    }
    const pair = o.windowPairs[index];
    if (
      !pair ||
      check.pair !== index ||
      pair.version !== check.version ||
      pair.action !== check.action ||
      pair.project !== check.project ||
      pair.reserve !== check.reserve ||
      pair.wait?.version !== check.waitVersion ||
      pair.install?.purpose !== check.purpose ||
      pair.install.source !== check.source ||
      !check.projectedSite ||
      pair.install.site !== check.projectedSite ||
      pair.install.version !== check.runnerVersion ||
      // Only reachable copies have a path. Protected cards may be absent.
      (pair.install.knowledge === "known" &&
        pair.install.access?.agendas.some(
          (a) => a.source === check.source && a.site !== check.projectedSite,
        ))
    )
      throw Error("corp_explanation:agenda_window_binding");
    index++;
  }
  if (index !== o.windowPairs.length)
    throw Error("corp_explanation:agenda_window_binding");
}

export function verifyAgendaOrigins(
  o: CorpDecisionObservation,
  discovered: NonNullable<CorpStrategyProbe["discovered"]>,
) {
  for (const check of o.windowChecks) {
    const source = discovered[check.origins[0]!];
    if (
      !source ||
      source.phase !== "install_agenda" ||
      source.project !== check.project ||
      source.agenda !== check.source ||
      source.fort !== check.site ||
      !source.actions.includes(check.action)
    )
      throw Error("corp_explanation:agenda_window_origin");
  }
}

type Copy = { source: string; title: string | null; points: number | null };

export function explainAgendaExposure(o: CorpDecisionObservation) {
  const summary = summarizeAgendaWindows(o);
  // Score emits one independent owner decision for each direct comparison
  // in discovery order, including comparisons stopped before pricing.
  const owners = o.ownerDecisions.filter(
    (row) =>
      row.module === "corp.score_agenda" && row.scoreOrigin !== undefined,
  );
  if (owners.length !== o.windowChecks.length)
    throw Error("corp_explanation:agenda_window_origin");
  for (const [index, check] of o.windowChecks.entries()) {
    const owner = owners[index]!;
    if (
      check.origins.length !== 1 ||
      owner.scoreOrigin !== check.origins[0] ||
      owner.subject !== check.project ||
      owner.site !== check.site ||
      owner.action !== check.action ||
      (check.pair === null && owner.reason !== check.reason)
    )
      throw Error("corp_explanation:agenda_window_origin");
  }
  return summary;
}

// A Defense-only probe has the two native windows, without a Score portfolio.
// Only compare receipts recorded for this one decision. The same copy
// can move between several mutually exclusive projected locations.
export function summarizeAgendaWindows(observation: Observation) {
  verifyInstallations(observation);
  if (!observation.windowPairs.length) return null;
  const copies = new Map<string, Copy>();
  const actions = new Set<string>();
  let unknownRisk = false;
  let missingCopyEvidence = false;
  let rd = false;
  let terminal = false;
  for (const pair of observation.windowPairs) {
    if (
      !Number.isSafeInteger(pair.reserve) ||
      pair.reserve < 0 ||
      [pair.wait, pair.install].some(
        (r) =>
          !Number.isSafeInteger(r.version) ||
          r.version < pair.version ||
          (r.knowledge === "known" &&
            (!Number.isFinite(r.exposure) ||
              r.exposure < 0 ||
              !Number.isSafeInteger(r.maximum) ||
              r.maximum < 0 ||
              !Number.isSafeInteger(r.rez) ||
              r.rez < 0)),
      )
    )
      throw Error("corp_explanation:agenda_window_binding");
    actions.add(pair.action);
    for (const window of [pair.wait, pair.install]) {
      if (window.knowledge === "unknown") {
        unknownRisk = true;
        continue;
      }
      terminal ||= window.terminal;
      const access = window.access;
      if (!access) {
        missingCopyEvidence = true;
        continue;
      }
      for (const metric of ["maximum", "exposure"] as const) {
        const path = access[metric];
        const sum =
          path?.steps.reduce(
            (total, step) =>
              total +
              (metric === "maximum" ? step.maximumGain : step.exposureGain),
            0,
          ) ?? 0;
        if (sum !== window[metric])
          throw Error("corp_explanation:agenda_access_path");
      }
      rd ||= access.rd;
      const seen = new Set<string>();
      for (const { source, title, points } of access.agendas) {
        const prior = copies.get(source);
        if (
          !source ||
          seen.has(source) ||
          (prior && (prior.points !== points || prior.title !== title))
        )
          throw Error("corp_explanation:agenda_access_copy");
        seen.add(source);
        if (points === null) missingCopyEvidence = true;
        copies.set(source, { source, title, points });
      }
    }
  }
  const agendas = [...copies.values()];
  const open = unknownRisk || missingCopyEvidence;
  const points = agendas.flatMap((a) => (a.points === null ? [] : [a.points]));
  return {
    actions: actions.size,
    agendas,
    identifiedPoints:
      !points.length && (open || rd)
        ? null
        : points.reduce((n, value) => n + value, 0),
    rd,
    open,
    terminal: !terminal && unknownRisk ? null : terminal,
  };
}
