import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_SEALED_RECIPE } from "@netgrid/decks";
import { SealedPlayControls } from "./SealedPlayControls";
import {
  sealedSoloReady,
  sealedStartBlocked,
  sealedStartErrorKey,
  type SealedSoloPreparation,
} from "./sealed-play-model";
import { MatchStartChoiceSections } from "./MatchStartChoiceSections";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

function view(side: "corp" | "runner"): SealedSoloPreparation {
  return {
    sessionId: "fixture",
    initialSide: side,
    recipe: DEFAULT_SEALED_RECIPE,
    status: "registered",
    requiredSides: [side],
    matchCardPool: "originalset",
    registrations: [{ side, draftId: "registered", draftVersion: 1 }],
  };
}
const button =
  /<button(?=[^>]*data-testid="sealed-start-match")(?=[^>]*disabled="")[^>]*>/;
describe("Sealed play controls", () => {
  it("applies full bot capacity only to solo starts and global blocks to both", () => {
    const full = { newMatchBlocked: false, aiMatchesFull: true };
    const blocked = { newMatchBlocked: true, aiMatchesFull: false };
    const solo = view("runner");
    const pvp = { ...solo, pvp: true as const };
    expect(sealedStartBlocked(solo, full)).toBe(true);
    expect(sealedStartBlocked(pvp, full)).toBe(false);
    expect(sealedStartBlocked(solo, blocked)).toBe(true);
    expect(sealedStartBlocked(pvp, blocked)).toBe(true);
  });

  it.each([
    ["de", de, "Korp-Bot", "Gegner: Runner-Bot"],
    ["en", en, "Corp bot", "Opponent: Runner bot"],
    ["fr", fr, "Bot de la Corpo", "Adversaire : bot du Runner"],
  ] as const)(
    "presents both opponent choices in %s without exposing a deck",
    (locale, messages, corpBot, runnerBot) => {
      const markup = (side: "corp" | "runner", prepared = view(side)) =>
        renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <SealedPlayControls
              view={prepared}
              initialCorpBot="maestro"
              onStart={vi.fn()}
            />
          </IntlProvider>,
        );
      const runner = markup("runner");
      expect(runner).toContain(corpBot);
      expect(runner).toContain('value="oldboy"');
      expect(runner).toContain('value="oldboy" selected=""');
      expect(runner).toContain('value="maestro"');
      expect(runner).not.toMatch(button);
      const corp = markup("corp");
      expect(corp).toContain(runnerBot);
      expect(corp).not.toContain('data-testid="sealed-corp-bot"');
      expect(corp).not.toMatch(button);
      expect(
        markup("corp", {
          ...view("corp"),
          status: "building",
          registrations: [],
        }),
      ).toMatch(button);
      expect(
        markup("runner", {
          ...view("runner"),
          recipe: { ...DEFAULT_SEALED_RECIPE, sides: "side-swap" },
        }),
      ).not.toContain('data-testid="sealed-start-match"');
    },
  );
  it("shows Sealed Unlimited single games and series while leaving Constructed choices intact", () => {
    const render = (sealed: boolean) =>
      renderToStaticMarkup(
        <IntlProvider locale="en" messages={en} timeZone="UTC">
          <MatchStartChoiceSections
            sealed={sealed}
            rulesFormatId="one_fifteenth"
            onRulesFormat={vi.fn()}
            playMode="human_vs_human"
            matchFormat="two_game_side_swap"
            seriesGamesPlanned={4}
            matchCardPool="originalset"
            onPlayMode={vi.fn()}
            onMatchFormat={vi.fn()}
            onSeriesGamesPlanned={vi.fn()}
            onMatchCardPool={vi.fn()}
          >
            {null}
          </MatchStartChoiceSections>
        </IntlProvider>,
      );
    const sealed = render(true);
    expect(sealed).not.toContain('class="matchStartSection"');
    expect(sealed).toContain('data-testid="rules-format-select"');
    expect(sealed).not.toContain('data-testid="match-series-games"');
    expect(sealed).not.toContain('value="one_fifteenth"');
    expect(sealed).toContain('value="unlimited" selected=""');
    const constructed = render(false);
    expect(constructed).toContain('data-testid="match-series-games"');
    expect(constructed).toContain('value="one_fifteenth" selected=""');
    expect(constructed).toContain('data-testid="play-mode-human-vs-human"');
  });
  it("requires matching exact persisted side registration and maps safe diagnostics", () => {
    expect(sealedSoloReady(view("corp"))).toBe(true);
    expect(
      sealedSoloReady({
        ...view("corp"),
        registrations: [{ side: "runner", draftId: "x", draftVersion: 1 }],
      }),
    ).toBe(false);
    expect(sealedStartErrorKey("sealed_bot_deck_unavailable")).toBe(
      "botDeckUnavailable",
    );
    expect(sealedStartErrorKey("sealed_start_already_created")).toBe(
      "startAlreadyCreated",
    );
    expect(sealedStartErrorKey("secret-internal-diagnostic")).toBe(
      "startFailed",
    );
  });
});
