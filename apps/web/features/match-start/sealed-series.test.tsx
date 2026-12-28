import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_SEALED_RECIPE,
  type SealedBuildSettings,
  type SealedSessionView,
} from "@netgrid/decks";
import { SealedBuildControls } from "./SealedBuildControls";
import { SealedPlayControls } from "./SealedPlayControls";
import { SealedProposalCard } from "./SealedAccountPreparations";
import { SealedStartPanel } from "./SealedStartPanel";
import {
  acceptSealedProposal,
  updateSealedBuild,
  sealedBuildRequest,
} from "./sealed-client";
import {
  sealedPvpStartPayload,
  sealedSoloStartPayload,
  sealedNextReady,
  sealedSoloReady,
} from "./sealed-play-model";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
const settings: SealedBuildSettings = {
  timing: "sync",
  initialMinutes: 30,
  deckChange: true,
  betweenMinutes: 10,
  allowFallback: true,
  matchFormat: "two_game_side_swap",
  gamesPlanned: 4,
};
const view = {
  sessionId: "series-session",
  initialSide: "corp",
  recipe: { ...DEFAULT_SEALED_RECIPE, sides: "side-swap" },
  matchCardPool: "originalset",
  status: "registered",
  requiredSides: ["corp", "runner"],
  registrations: [
    { side: "corp", draftId: "corp", draftVersion: 1 },
    { side: "runner", draftId: "runner", draftVersion: 2 },
  ],
  build: {
    settings,
    phase: "initial",
    state: "frozen",
    poolVisible: true,
    ownReady: true,
    opponentReady: true,
    ownStarted: true,
    selectedDrafts: [],
  },
} as const;
const proposal = {
  proposalId: "series",
  expiresAt: "2027-01-03T00:00:00Z",
  createdAt: "2026-12-27T00:00:00Z",
  recipe: view.recipe,
  initialSide: "corp",
  role: "invitee",
  status: "proposed",
  buildSettings: settings,
} as const;
const render = (node: React.ReactNode) =>
  renderToStaticMarkup(
    <IntlProvider locale="en" messages={en} timeZone="UTC">
      {node}
    </IntlProvider>,
  );
describe("S5 series and time-bounded building UI", () => {
  it.each([
    ["de", de],
    ["en", en],
    ["fr", fr],
  ] as const)(
    "shows the chosen schedule, series and fallback in %s",
    (locale, messages) => {
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <SealedProposalCard
            proposal={proposal}
            busy={false}
            onAccept={vi.fn()}
          />
        </IntlProvider>,
      );
      expect(html).toContain(messages.Sealed.fallbackAgreement);
      expect(html).toContain(messages.Sealed.sync);
      expect(html).toContain(messages.Sealed.switchDecks);
      expect(html).toContain("30 min");
      expect(html).toContain("10");
    },
  );
  it.each([
    ["de", de],
    ["en", en],
    ["fr", fr],
  ] as const)(
    "shows the immutable shared trace/clock terms in invitation and final start (%s)",
    (locale, messages) => {
      const shared = {
        traceRulesProfile: "classic_blind_corp_ties",
        playerClock: {
          mode: "player_clock",
          startingTimeMs: 900_000,
          gracePeriodMs: 5000,
          graceReset: "action",
        },
      } as const;
      const build = { ...settings, play: shared };
      const pvp = {
        ...view,
        pvp: true as const,
        opponentReady: true,
        build: { ...view.build, settings: build },
      };
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <SealedProposalCard
            proposal={{ ...proposal, buildSettings: build }}
            busy={false}
            onAccept={vi.fn()}
          />
          <SealedPlayControls view={pvp} onStart={vi.fn()} />
        </IntlProvider>,
      );
      expect(
        html.split(messages.MatchStart.advanced.trace.classicCorpTies),
      ).toHaveLength(3);
      expect(html).toContain(messages.MatchStart.advanced.afterAction);
      expect(html).not.toContain('data-testid="sealed-corp-bot"');
      expect(
        sealedPvpStartPayload(pvp, "ready", "Name").settings,
      ).toMatchObject(shared);
      const solo = {
        ...view,
        build: {
          ...view.build,
          settings: {
            ...build,
            play: { ...shared, corpAiVariant: "maestro" as const },
          },
        },
      };
      expect(sealedSoloStartPayload(solo, "oldboy", "Name")).toMatchObject({
        corpAiVariant: "maestro",
        settings: shared,
      });
      const next = {
        ...solo,
        build: {
          ...solo.build,
          phase: "between" as const,
          nextSide: "runner" as const,
          previousMatchId: "prior",
        },
      };
      const start = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <SealedPlayControls
            view={next}
            initialCorpBot="oldboy"
            onStart={vi.fn()}
          />
        </IntlProvider>,
      );
      expect(start).toContain("Maestro");
      expect(start).not.toContain('data-testid="sealed-corp-bot"');
    },
  );
  it("defaults Solo to no build/game clock and has no implicit draft-switch agreement", () => {
    const html = render(
      <SealedStartPanel
        csrf="csrf"
        accountId="account"
        allowed
        initialSide="corp"
        swap={false}
        format="unlimited"
        onOpen={vi.fn()}
      />,
    );
    expect(html).toContain('value="async" selected=""');
    expect(html).toContain('value="none" selected=""');
    expect(html).not.toContain('data-testid="sealed-build-minutes"');
    expect(html).not.toContain(en.Sealed.fallbackAgreement);
  });
  it("shows the mutual start, no pool action, and a valid extension choice by phase", () => {
    const pending = {
      ...view,
      pvp: true,
      build: {
        ...view.build,
        state: "waiting",
        poolVisible: false,
        ownStarted: false,
      },
    } as unknown as SealedSessionView;
    const waiting = render(
      <SealedBuildControls
        view={pending}
        busy={false}
        onAction={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );
    expect(waiting).toContain(en.Sealed.buildStatus.waiting);
    expect(waiting).toContain('data-testid="sealed-build-begin"');
    const expired = render(
      <SealedBuildControls
        view={{
          ...pending,
          build: {
            ...pending.build!,
            phase: "between",
            state: "expired",
            nextSide: "runner",
          },
        }}
        busy={false}
        onAction={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );
    expect(expired).toContain('<option selected="">10</option>');
    expect(expired).not.toContain(en.Sealed.postponeSeries);
    expect(expired).toContain(en.Sealed.fallbackAgreement);
  });
  it.each([
    ["de", de],
    ["en", en],
    ["fr", fr],
  ] as const)(
    "shows timed Solo without shared-begin wording, and omits inapplicable async fallback (%s)",
    (locale, messages) => {
      const waiting = {
        ...view,
        build: {
          ...view.build,
          state: "waiting",
          poolVisible: false,
          ownStarted: false,
        },
      } as unknown as SealedSessionView;
      const wrap = (child: React.ReactNode) =>
        renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            {child}
          </IntlProvider>,
        );
      const solo = wrap(
        <SealedBuildControls
          view={waiting}
          busy={false}
          onAction={vi.fn()}
          onRefresh={vi.fn()}
        />,
      );
      expect(solo).toContain(messages.Sealed.soloBuildWaiting);
      expect(solo).toContain(messages.Sealed.soloBeginBuild);
      expect(solo).not.toContain(messages.Sealed.buildStatus.waiting);
      const expired = wrap(
        <SealedBuildControls
          view={{ ...waiting, build: { ...waiting.build!, state: "expired" } }}
          busy={false}
          onAction={vi.fn()}
          onRefresh={vi.fn()}
        />,
      );
      expect(expired).toContain(messages.Sealed.soloBuildExpired);
      const asyncSettings = {
        ...settings,
        timing: "async" as const,
        allowFallback: false,
      };
      const between = wrap(
        <SealedBuildControls
          view={{
            ...waiting,
            build: {
              ...waiting.build!,
              settings: asyncSettings,
              phase: "between",
              state: "building",
            },
          }}
          busy={false}
          onAction={vi.fn()}
          onRefresh={vi.fn()}
        />,
      );
      expect(between).not.toContain(messages.Sealed.noFallback);
      expect(between).not.toContain(messages.Sealed.fallbackAgreement);
      const invite = wrap(
        <SealedProposalCard
          proposal={{ ...proposal, buildSettings: asyncSettings }}
          busy={false}
          onAccept={vi.fn()}
        />,
      );
      expect(invite).not.toContain(messages.Sealed.noFallback);
      expect(invite).not.toContain(messages.Sealed.fallbackAgreement);
    },
  );
  it("gates series start and next start on authoritative frozen required decks", () => {
    expect(sealedSoloReady(view)).toBe(true);
    expect(
      sealedSoloReady({ ...view, registrations: [view.registrations[0]] }),
    ).toBe(false);
    expect(
      sealedSoloReady({ ...view, build: { ...view.build, state: "building" } }),
    ).toBe(false);
    const body = sealedSoloStartPayload(
      {
        ...view,
        build: {
          ...view.build,
          settings: {
            ...settings,
            play: {
              corpAiVariant: "maestro",
              traceRulesProfile: "classic_blind",
              playerClock: {
                mode: "player_clock",
                startingTimeMs: 900_000,
                gracePeriodMs: 5000,
                graceReset: "action",
              },
            },
          },
        },
      },
      "oldboy", // saved variant must override a competing argument
      "Name",
    );
    expect(body.settings).toMatchObject({
      playerClock: {
        mode: "player_clock",
        graceReset: "action",
        gracePeriodMs: 5000,
      },
      traceRulesProfile: "classic_blind",
      matchFormat: "two_game_side_swap",
      seriesGamesPlanned: 4,
    });
    expect(body.corpAiVariant).toBe("maestro");
    expect(
      sealedPvpStartPayload(
        { ...view, pvp: true, opponentReady: true },
        "ready",
        "Name",
      ).settings,
    ).toMatchObject({
      matchFormat: "two_game_side_swap",
      seriesGamesPlanned: 4,
    });
    const next = {
      ...view,
      pvp: true as const,
      matchId: "prior",
      build: {
        ...view.build,
        phase: "between" as const,
        previousMatchId: "prior",
        nextSide: "runner" as const,
      },
    };
    expect(sealedNextReady(next)).toBe(true);
    expect(
      sealedNextReady({
        ...next,
        build: { ...next.build, opponentReady: false },
      }),
    ).toBe(false);
    expect(
      render(
        <SealedPlayControls
          view={next}
          initialCorpBot="oldboy"
          onStart={vi.fn()}
        />,
      ),
    ).toContain(en.Sealed.confirmNextGame);
  });
  it("omits inactive new timing/fallback values from the actual preparation contract", () => {
    const play = {
      traceRulesProfile: "modern_open",
      playerClock: { mode: "none" },
    } as const;
    expect(
      sealedBuildRequest({ ...settings, play, timing: "async" }),
    ).not.toHaveProperty("initialMinutes");
    expect(
      sealedBuildRequest({ ...settings, play, timing: "async" }),
    ).not.toHaveProperty("betweenMinutes");
    expect(
      sealedBuildRequest({
        ...settings,
        play,
        timing: "sync",
        deckChange: false,
        allowFallback: false,
      }),
    ).not.toHaveProperty("allowFallback");
    expect(sealedBuildRequest({ ...settings, play })).toMatchObject({
      initialMinutes: 30,
      betweenMinutes: 10,
      allowFallback: true,
    });
  });
  it("resends only shown agreed options and exact saved draft version on user action", async () => {
    const f = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify({ session: view })));
    await acceptSealedProposal(proposal, "csrf", f);
    expect(JSON.parse(String(f.mock.calls[0]?.[1]?.body))).toEqual({
      recipe: view.recipe,
      initialSide: "corp",
      buildSettings: settings,
    });
    const f2 = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify({ session: view })));
    await updateSealedBuild(
      "series-session",
      { action: "select", draftId: "runner", expectedVersion: 2 },
      "csrf",
      f2,
    );
    expect(JSON.parse(String(f2.mock.calls[0]?.[1]?.body))).toEqual({
      action: "select",
      draftId: "runner",
      expectedVersion: 2,
    });
  });
});
