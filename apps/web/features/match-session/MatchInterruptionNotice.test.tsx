import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import type { ApiSidePayload, ApiAccountActiveMatch } from "@netgrid/shared";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { RecentGamesPanel } from "../recent/RecentGamesPanel";
import { ContinueGames } from "../games/ContinueGames";
import {
  MatchInterruptionNotice,
  FullStorageWarning,
  serverRemainingMs,
} from "./MatchInterruptionNotice";
import { canAcknowledgeResume } from "./useAccountReadySocket";
import {
  validateBetaSettings,
  type BetaCapacitySettings,
} from "../account/beta-administration-client";

it("uses only server-anchored elapsed time and never authorizes an abort at zero", () => {
  expect(
    serverRemainingMs("2026-12-24T20:00:30Z", "2026-12-24T20:00:00Z", 2500),
  ).toBe(27_500);
  expect(
    serverRemainingMs("2026-12-24T20:00:30Z", "2026-12-24T20:00:00Z", 40_000),
  ).toBe(0);
  expect(serverRemainingMs("invalid", "2026-12-24T20:00:00Z")).toBeNull();
});
it("only acknowledges a live, safe app scope and the matching waiting/initiated game", () => {
  const ready = { accountId: "A", sessionId: "S" };
  expect(canAcknowledgeResume(ready, "M", true, false)).toBe(true);
  expect(canAcknowledgeResume(null, "M", true, false)).toBe(false);
  expect(canAcknowledgeResume(ready, "M", false, false)).toBe(false);
  expect(canAcknowledgeResume(ready, "M", true, true)).toBe(false);
  expect(
    canAcknowledgeResume({ ...ready, waitingMatchId: "M" }, "M", true, false),
  ).toBe(true);
  expect(
    canAcknowledgeResume(
      { ...ready, waitingMatchId: "other" },
      "M",
      true,
      false,
    ),
  ).toBe(false);
  expect(
    canAcknowledgeResume(
      { ...ready, requestedMatchId: "other" },
      "M",
      true,
      false,
    ),
  ).toBe(false);
});
const settings: BetaCapacitySettings = {
  limit: 20,
  registrationOpen: true,
  selfRegistrationOpen: true,
  registrationWithoutEmailOpen: true,
  admissionOpen: true,
  newMatchesOpen: true,
  aiVsAiOpen: true,
  aiMatchLimit: 10,
  maintenance: "off",
  disconnectGraceMs: 300000,
  offerMs: 90000,
  menuWarningMs: 780000,
  menuIdleMs: 900000,
  aiWarningMs: 1500000,
  aiIdleMs: 1800000,
  matchInterruptVisibilityMs: 30000,
  humanAiPreparationTimeoutMs: 300000,
  humanAiRegularTimeoutMs: 86400000,
  humanHumanAbortAfterMs: 300000,
  humanHumanPauseTimeoutMs: 172800000,
  fullStorageReconnectGraceMs: 300_000,
  matchInactivityWarningMs: 1500000,
  matchInactivityTimeoutMs: 1800000,
  maxActiveMatchesPerAccount: 1,
  maxStoredHumanMatchesPerHost: 5,
  maxStoredAiMatchesPerAccount: 1,
};
it("preserves separate AI and human deadlines and validates the complete administrative group", () => {
  expect(validateBetaSettings(settings)).toBe(true);
  expect(
    validateBetaSettings({
      ...settings,
      humanHumanAbortAfterMs: 240000,
      maxActiveMatchesPerAccount: 2,
    }),
  ).toBe(true);
  expect(
    validateBetaSettings({ ...settings, humanAiPreparationTimeoutMs: 30000 }),
  ).toBe(false);
  expect(
    validateBetaSettings({ ...settings, humanHumanPauseTimeoutMs: 300000 }),
  ).toBe(false);
  expect(
    validateBetaSettings({ ...settings, matchInactivityWarningMs: 1800000 }),
  ).toBe(false);
  expect(
    validateBetaSettings({ ...settings, maxStoredAiMatchesPerAccount: 0 }),
  ).toBe(false);
  expect(
    validateBetaSettings({ ...settings, maxActiveMatchesPerAccount: 101 }),
  ).toBe(false);
});
it.each(["de", "en", "fr"] as const)(
  "shows the actual pause authority, frozen clock, fixed deadline, capacity and server grant in %s",
  (locale) => {
    const messages = { de, en, fr }[locale];
    const render = (content: React.ReactNode) =>
      renderToStaticMarkup(
        <IntlProvider timeZone="UTC" locale={locale} messages={messages}>
          {content}
        </IntlProvider>,
      );
    const interruption: NonNullable<ApiSidePayload["matchInterruption"]> = {
      status: "interrupted",
      reason: "offline",
      startedAt: "2026-12-24T20:00:00Z",
      resumeDeadline: "2026-12-24T20:06:00Z",
      abortAvailableAt: "2026-12-24T20:05:00Z",
      storage: "active_hold",
      fullStorage: true,
      clockFrozen: false,
      serverTime: "2026-12-24T20:05:00Z",
    };
    const { fullStorage: _full, ...normalInterruption } = interruption;
    const payload = {
      side: "runner",
      matchInterruption: interruption,
    } as ApiSidePayload;
    const notice = (view: ApiSidePayload) =>
      render(
        <MatchInterruptionNotice
          payload={view}
          pending={false}
          onPause={() => {}}
          onActivity={() => {}}
          onAbort={() => {}}
          onOverview={() => {}}
        />,
      );
    const offline = notice(payload);
    expect(offline).toContain(messages.MatchInterruption.reason.offline);
    expect(offline).toContain(messages.MatchInterruption.activeHold);
    const normalGrace = notice({
      ...payload,
      matchInterruption: {
        ...normalInterruption,
        status: "disconnect_grace",
        resumeDeadline: "2026-12-26T20:00:00Z",
      },
    });
    expect(normalGrace).not.toContain(messages.MatchInterruption.activeHold);
    expect(offline).toContain(messages.MatchInterruption.clockRuns);
    expect(offline).not.toContain(
      messages.MatchInterruption.abort + "</button>",
    );
    expect(notice({ ...payload, canAbortWithoutRating: true })).toContain(
      messages.MatchInterruption.abort + "</button>",
    );
    const shortDeadline = notice({
      ...payload,
      matchInterruption: {
        ...interruption,
        resumeDeadline: interruption.abortAvailableAt!,
      },
    });
    expect(shortDeadline).not.toContain(messages.MatchInterruption.abortAfter);
    expect(shortDeadline).not.toContain(
      messages.MatchInterruption.abort + "</button>",
    );
    const pending = notice({
      ...payload,
      matchResumePending: true,
      canAbortWithoutRating: true,
    });
    expect(pending).toContain(messages.MatchInterruption.resumePending);
    expect(pending).not.toContain(
      messages.MatchInterruption.abort + "</button>",
    );
    const offer = notice({
      side: "runner",
      matchPauseRequest: {
        requestId: "P",
        requestedBy: "corp",
        requestedAt: interruption.startedAt,
        durationMs: 172800000,
      },
    } as ApiSidePayload);
    expect(offer).toContain(messages.MatchInterruption.accept);
    expect(offer).toContain(messages.MatchInterruption.decline);
    expect(offer).not.toContain(messages.MatchInterruption.withdraw);
    const requester = notice({
      side: "corp",
      matchPauseRequest: {
        requestId: "P",
        requestedBy: "corp",
        requestedAt: interruption.startedAt,
        durationMs: 172800000,
      },
    } as ApiSidePayload);
    expect(requester).toContain(messages.MatchInterruption.withdraw);
    expect(requester).not.toContain(
      messages.MatchInterruption.accept + "</button>",
    );
    const entry: ApiAccountActiveMatch = {
      matchId: "M",
      matchVersion: 7,
      matchMode: "human_vs_human",
      status: "active",
      isPublic: true,
      participantNames: { runner: "RunnerName", corp: "CorpName" },
      updatedAt: interruption.startedAt,
      matchInterruption: {
        ...normalInterruption,
        reason: "agreed_pause",
        resumeDeadline: "2026-12-26T20:00:00Z",
        clockFrozen: true,
        storage: "saved",
      },
    };
    const list = (latest: boolean) =>
      render(
        <ContinueGames
          matches={[entry]}
          capacity={{
            active: { used: 0, limit: 1 },
            storedHuman: { used: 1, limit: 5 },
            storedAi: { used: 0, limit: 1 },
            fullStorageReconnectGraceMs: 300_000,
          }}
          pending={null}
          loading={false}
          onResume={() => {}}
          onAll={latest ? () => {} : undefined}
        />,
      );
    expect(list(false)).toContain(
      messages.MatchInterruption.reason.agreed_pause,
    );
    expect(list(false)).toContain(messages.MatchInterruption.clockFrozen);
    expect(list(false)).toContain(messages.MatchInterruption.resume);
    expect(list(false)).toContain("RunnerName");
    expect(list(true)).not.toContain("RunnerName");
    const cap = {
      active: { used: 0, limit: 1 },
      storedHuman: { used: 5, limit: 5 },
      storedAi: { used: 0, limit: 1 },
      fullStorageReconnectGraceMs: 300_000,
    };
    const warning = render(<FullStorageWarning capacity={cap} />);
    expect(warning).toContain("5");
    expect(warning).toContain(
      new Intl.NumberFormat(locale, {
        style: "unit",
        unit: "minute",
        unitDisplay: "long",
      }).format(5),
    );
    const changed = render(
      <FullStorageWarning
        capacity={{
          ...cap,
          storedHuman: { used: 3, limit: 3 },
          fullStorageReconnectGraceMs: 420_000,
        }}
      />,
    );
    expect(changed).toContain("3");
    expect(changed).toContain(
      new Intl.NumberFormat(locale, {
        style: "unit",
        unit: "minute",
        unitDisplay: "long",
      }).format(7),
    );
    expect(
      render(
        <FullStorageWarning
          capacity={{ ...cap, storedHuman: { used: 4, limit: 5 } }}
        />,
      ),
    ).toBe("");
    const history = render(
      <RecentGamesPanel
        accountMode
        results={[
          {
            entryType: "unrated",
            resultId: "R",
            matchId: "M",
            matchMode: "human_vs_human",
            matchFormat: "rules_match",
            finishedAt: interruption.startedAt,
            reason: "match_offline_timeout",
            participantNames: { runner: "RunnerName", corp: "CorpName" },
          },
        ]}
        loading={false}
        error=""
        updatedAt={null}
        onRefresh={() => {}}
      />,
    );
    expect(history).toContain(
      messages.MatchInterruption.unratedReason.match_offline_timeout,
    );
    expect(history).toContain("RunnerName");
    expect(history).not.toContain(messages.Games.recent.agendaPoints);
    expect(history).not.toContain(messages.Games.recent.matchPoints);
  },
);
