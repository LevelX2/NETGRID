import { addExposure } from "../corp/defense/agenda-access-budget";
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
  reconciled: NonNullable<CorpStrategyProbe["reconciled"]>,
) {
  const examined = new Set<number>();
  let safety = 0;
  for (const check of o.windowChecks) {
    const source = discovered[check.origins[0]!];
    if (
      !source ||
      source.phase !== "install_agenda" ||
      source.project !== check.project ||
      source.agenda !== check.source ||
      source.fort !== check.site ||
      !check.origins.some((id) =>
        discovered[id]?.actions.includes(check.action),
      )
    )
      throw Error("corp_explanation:agenda_window_origin");
    if (check.purpose !== "safekeeping") continue;
    // The later comparison belongs to the surviving proposal, including
    // all actual contributors if the reducer combined two install routes.
    const { via, reconciled: index } = source.selection;
    const final = index === null ? undefined : reconciled[index];
    const review = o.safekeeping[safety++];
    if (
      !review ||
      index === null ||
      examined.has(index) ||
      !final ||
      final.project !== check.project ||
      final.agenda !== check.source ||
      final.fort !== check.site ||
      !final.actions.includes(check.action) ||
      via.length !== check.origins.length ||
      via.some((id, k) => id !== check.origins[k]) ||
      (review.outcome === "offered") !==
        (final.disposition === "corp_agenda_safekeeping")
    )
      throw Error("corp_explanation:agenda_safekeeping_origin");
    examined.add(index);
  }
  if (
    reconciled.some(
      (project, index) =>
        project.disposition === "corp_agenda_safekeeping" &&
        !examined.has(index),
    )
  )
    throw Error("corp_explanation:agenda_safekeeping_origin");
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
  let direct = 0;
  let safety = 0;
  for (const check of o.windowChecks) {
    if (check.purpose === "safekeeping") {
      const row = o.safekeeping[safety++];
      if (
        !row ||
        row.project !== check.project ||
        row.action !== check.action ||
        (row.reason === "improves_access_exposure") !==
          (row.outcome !== "risk") ||
        (check.pair === null
          ? row.reason !== check.reason || row.outcome !== "risk"
          : check.reserve !== 0) ||
        (row.outcome === "offered" && !row.protection) ||
        (row.outcome === "risk" && row.protection !== null)
      )
        throw Error("corp_explanation:agenda_safekeeping_binding");
      continue;
    }
    const owner = owners[direct++];
    if (
      !owner ||
      check.origins.length !== 1 ||
      owner.scoreOrigin !== check.origins[0] ||
      owner.subject !== check.project ||
      owner.site !== check.site ||
      owner.action !== check.action ||
      (check.pair === null && owner.reason !== check.reason)
    )
      throw Error("corp_explanation:agenda_window_origin");
  }
  if (direct !== owners.length || safety !== o.safekeeping.length)
    throw Error("corp_explanation:agenda_window_origin");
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
        let total = { sum: 0, error: 0 };
        for (const step of path?.steps ?? []) {
          const gain = metric === "maximum" ? step.maximumGain : step.exposureGain;
          total = addExposure(total.sum, total.error, gain);
        }
        if (total.sum + total.error !== window[metric])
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
