import type { PlayerView } from "../../lib/presented-player-view";
import type { AppLocale } from "../../i18n/locale";
import {
  actionPresentationText,
  normalizeActionPresentationLocale,
} from "../../i18n/action-presentation";
import {
  type PublicCardPresentationsById,
  publicCardTitle,
} from "../public-card-presentation";

export function breachProgressLabel(
  view: PlayerView,
  locale: AppLocale | string = "de",
): string | null {
  const breach = view.run?.breach;
  if (!breach) return null;
  const current = breach.currentIndex + 1;
  const knownTotal = breach.completed
    ? current
    : breach.currentIndex + breach.remainingCount;
  return actionPresentationText(locale, "runAccessProgress", {
    current,
    total: Math.max(current, knownTotal),
  });
}

export function breachHighlighterAccessHint(view: PlayerView): string | null {
  const run = view.run;
  const breach = run?.breach;
  if (
    !run ||
    !breach ||
    run.attackedServerId !== "rd" ||
    breach.currentIndex <= 0
  )
    return null;
  const highlighterCounters = corpHighlighterCounterAmount(view);
  if (highlighterCounters <= 1) return null;
  const current = breach.currentIndex + 1;
  const knownTotal = Math.max(
    current,
    breach.completed ? current : breach.currentIndex + breach.remainingCount,
  );
  return `Zusätzlicher F&E-Zugriff ${current} von ${knownTotal}: Die Korp hat ${highlighterCounters} Highlighter-Counter.`;
}

function corpHighlighterCounterAmount(view: PlayerView): number {
  const corpIdentity =
    view.side === "corp" ? view.own.identity : view.opponent.identity;
  const display = corpIdentity.counterDisplays?.find(
    (counter) =>
      counter.counterType === "highlighter" ||
      counter.id === "runner_virus_corp_highlighter",
  );
  return Math.max(0, Math.floor(display?.amount ?? 0));
}

export function activeRunIceInstanceId(view: PlayerView): string | null {
  const run = view.run;
  if (!run) return null;
  if (run.approachedIce?.instanceId) return run.approachedIce.instanceId;
  if (run.encounteredIce?.instanceId) return run.encounteredIce.instanceId;
  if (run.position?.kind !== "ice") return null;
  const server = view.servers.find(
    (candidate) => candidate.id === run.position?.serverId,
  );
  return server?.ice[run.position.iceIndex]?.instanceId ?? null;
}

export function runCurrentIceLabel(view: PlayerView): string | null {
  const position = view.run?.position;
  if (position?.kind !== "ice") return null;
  return `ICE ${position.iceIndex + 1}`;
}

export function runCurrentIceTargetLabel(
  view: PlayerView,
  cardPresentationsById?: PublicCardPresentationsById,
): string | null {
  const iceLabel = runCurrentIceLabel(view);
  const activeIce = view.run?.encounteredIce ?? view.run?.approachedIce;
  const title = activeIce?.known
    ? (publicCardTitle(activeIce.definitionId, cardPresentationsById) ??
      activeIce.title)
    : null;
  if (title && iceLabel) return `${title} (${iceLabel})`;
  return title ?? iceLabel;
}

export function runPositionStatusLabel(
  view: PlayerView,
  locale: AppLocale | string = "de",
): string | null {
  const run = view.run;
  if (!run?.position) return null;
  if (run.position.kind === "server") {
    if (run.phase === "access")
      return actionPresentationText(locale, "runCurrentAccess");
    return actionPresentationText(locale, "runBeforeAccess");
  }
  const server = view.servers.find(
    (candidate) => candidate.id === run.position?.serverId,
  );
  const total = Math.max(run.position.iceIndex + 1, server?.ice.length ?? 0);
  const approachNumber = Math.max(1, total - run.position.iceIndex);
  const iceLabel = `ICE ${run.position.iceIndex + 1} (${approachNumber} von ${total})`;
  if (run.phase === "encounter_ice")
    return actionPresentationText(locale, "runCurrentEncounter", {
      ice: iceLabel,
    });
  if (run.phase === "approach_ice")
    return actionPresentationText(locale, "runCurrentApproach", {
      ice: iceLabel,
    });
  return actionPresentationText(locale, "runCurrentBeforeIce", {
    ice: iceLabel,
  });
}

export function runWindowStatusLabel(
  view: PlayerView,
  locale: AppLocale | string = "de",
): string | null {
  const run = view.run;
  const position = run?.position;
  if (!run || !position) return null;
  if (position.kind === "server")
    return run.phase === "access"
      ? actionPresentationText(locale, "runServerAccess")
      : actionPresentationText(locale, "runPreAccess");
  const server = view.servers.find(
    (candidate) => candidate.id === position.serverId,
  );
  const total = Math.max(position.iceIndex + 1, server?.ice.length ?? 0);
  const approachNumber = Math.max(1, total - position.iceIndex);
  const connector =
    normalizeActionPresentationLocale(locale) === "fr"
      ? "sur"
      : normalizeActionPresentationLocale(locale) === "en"
        ? "of"
        : "von";
  return `ICE ${position.iceIndex + 1} (${approachNumber} ${connector} ${total})`;
}
