import { DEFAULT_RULES_FORMAT } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CorpAiChoice } from "./MatchHostConsole";
import { MatchStartChoiceSections } from "./MatchStartChoiceSections";
import { availablePlayMode, guestMatchSetupSettings } from "./match-setup-form";
import { deriveMatchStart } from "./match-start";
import { parseMatchStartSettingsFromStorage } from "./match-start-storage";

describe("match start play modes", () => {
  it.each([
    ["de", de, "Corporation-KI", "experimentell"],
    ["en", en, "Corporation AI", "experimental"],
    ["fr", fr, "IA de la Corporation", "expérimental"],
  ] as const)(
    "offers precisely the two playable Corp planners in %s",
    (locale, messages, label, badge) => {
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <CorpAiChoice value="maestro" onChange={vi.fn()} />
        </IntlProvider>,
      );
      expect(html).toContain(label);
      expect(html.match(/<option /g)).toHaveLength(2);
      expect(html).toContain('value="oldboy">OldBoy 0.9');
      expect(html).toContain(
        `value="maestro" selected="">Maestro 0.1 · ${badge}`,
      );
    },
  );
  it("limits the option to hide a deck to human vs AI, including random sides", () => {
    const settings = {
      humanSideSelection: "random",
      humanAiSideSelection: "random",
      hideAiDeck: true,
    } as const;
    expect(
      deriveMatchStart({ ...settings, playMode: "human_vs_ai" }).createRequest,
    ).toHaveProperty("hideAiDeck", true);
    for (const playMode of ["human_vs_human", "ai_vs_ai"] as const) {
      expect(
        deriveMatchStart({ ...settings, playMode }).createRequest,
      ).not.toHaveProperty("hideAiDeck");
    }
  });
  it("only sends the selected planner when the Corporation can be AI-controlled", () => {
    const start = {
      humanSideSelection: "runner",
      humanAiSideSelection: "runner",
      playMode: "human_vs_ai",
    } as const;
    expect(deriveMatchStart(start).createRequest).toHaveProperty(
      "corpAiVariant",
      "oldboy",
    );
    const chosen = { ...start, corpAiVariant: "maestro" } as const;
    const humanCorp = { ...chosen, humanAiSideSelection: "corp" } as const;
    for (const input of [
      chosen,
      { ...chosen, humanAiSideSelection: "random" },
      { ...chosen, playMode: "ai_vs_ai" },
      { ...humanCorp, matchFormat: "two_game_side_swap" },
    ] as const) {
      expect(deriveMatchStart(input).createRequest).toHaveProperty(
        "corpAiVariant",
        "maestro",
      );
    }
    for (const input of [
      humanCorp,
      { ...humanCorp, matchFormat: "fixed_pairing_repeat" },
      { ...chosen, playMode: "human_vs_human" },
    ] as const) {
      expect(deriveMatchStart(input).createRequest).not.toHaveProperty(
        "corpAiVariant",
      );
    }
  });

  it.each(["corp", "runner"] as const)("uses human side %s for a saved AI-vs-AI start when the server closes that mode", (side) => {
    const stored = guestMatchSetupSettings(
      parseMatchStartSettingsFromStorage(
        JSON.stringify({
          v: 1,
          playMode: "ai_vs_ai",
          humanAiSideSelection: side,
        }),
      ),
    );
    expect(availablePlayMode(stored.playMode, true)).toBe("ai_vs_ai");
    const playMode = availablePlayMode(stored.playMode, false);
    expect(playMode).toBe("human_vs_ai");
    expect(deriveMatchStart({ ...stored, playMode }).createRequest).toEqual({
      playMode: "human_vs_ai",
      hostSide: side,
      humanSide: side,
      ...(side === "runner" ? { corpAiVariant: "oldboy" } : {}),
    });
    expect(availablePlayMode("human_vs_human", false)).toBe("human_vs_human");
  });

  it.each([true, false])(
    "offers AI vs AI only while the server allows it (%s)",
    (aiVsAiOpen) => {
      const html = renderToStaticMarkup(
        <IntlProvider locale="de" messages={de} timeZone="UTC">
          <MatchStartChoiceSections
            aiVsAiOpen={aiVsAiOpen}
            rulesFormatId={DEFAULT_RULES_FORMAT}
            onRulesFormat={vi.fn()}
            playMode="human_vs_ai"
            matchFormat="rules_match"
            seriesGamesPlanned={2}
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
      expect(html).toContain('data-testid="play-mode-human-vs-human"');
      expect(html).toContain('data-testid="play-mode-human-vs-ai"');
      expect(html.includes('data-testid="play-mode-ai-vs-ai"')).toBe(
        aiVsAiOpen,
      );
    },
  );
});
