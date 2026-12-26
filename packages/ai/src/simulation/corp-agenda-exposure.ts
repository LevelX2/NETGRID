import type { CorpDecisionObservation } from "../plans/corp-decision-observation";

type Copy = { source: string; title: string | null; points: number | null };

// Only compare receipts recorded for this one decision. The same copy
// can move between several mutually exclusive projected locations.
export function explainAgendaExposure(
  observation: Pick<
    CorpDecisionObservation,
    "legal" | "version" | "windowPairs"
  >,
) {
  if (!observation.windowPairs.length) return null;
  const copies = new Map<string, Copy>();
  const actions = new Set<string>();
  let unknownRisk = false;
  let missingCopyEvidence = false;
  let rd = false;
  let terminal = false;
  for (const pair of observation.windowPairs) {
    if (
      pair.version !== observation.version ||
      !observation.legal.some(
        (a) => a.action === pair.action && a.type === "install_card",
      ) ||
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
