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
import { acceptSealedProposal, updateSealedBuild } from "./sealed-client";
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
  it("defaults to synchronous 30 minutes and has no implicit draft-switch agreement", () => {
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
    expect(html).toContain('value="sync" selected=""');
    expect(html).toContain('value="30" selected=""');
    expect(html).not.toContain(en.Sealed.fallbackAgreement);
  });
  it("shows the mutual start, no pool action, and a valid extension choice by phase", () => {
    const pending = {
      ...view,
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
  it("gates series start and next start on authoritative frozen required decks", () => {
    expect(sealedSoloReady(view)).toBe(true);
    expect(
      sealedSoloReady({ ...view, registrations: [view.registrations[0]] }),
    ).toBe(false);
    expect(
      sealedSoloReady({ ...view, build: { ...view.build, state: "building" } }),
    ).toBe(false);
    const body = sealedSoloStartPayload(
      view,
      "maestro",
      "Name",
      "modern_open",
      {
        playerClockMode: "player_clock",
        playerClockMinutes: 15,
        playerClockGraceSeconds: 5,
        playerClockGraceReset: "action",
      },
    );
    expect(body.settings).toMatchObject({
      playerClock: {
        mode: "player_clock",
        graceReset: "action",
        gracePeriodMs: 5000,
      },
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
