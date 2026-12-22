import { DEFAULT_RULES_FORMAT } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";
import de from "../../messages/de.json";
import { MatchStartChoiceSections } from "./MatchStartChoiceSections";
import { availablePlayMode, guestMatchSetupSettings } from "./match-setup-form";
import { deriveMatchStart } from "./match-start";
import { parseMatchStartSettingsFromStorage } from "./match-start-storage";

describe("match start play modes", () => {
  it("uses the human side for a saved AI-vs-AI start when the server closes that mode", () => {
    const stored = guestMatchSetupSettings(
      parseMatchStartSettingsFromStorage(
        JSON.stringify({
          v: 1,
          playMode: "ai_vs_ai",
          humanAiSideSelection: "corp",
        }),
      ),
    );
    expect(availablePlayMode(stored.playMode, true)).toBe("ai_vs_ai");
    const playMode = availablePlayMode(stored.playMode, false);
    expect(playMode).toBe("human_vs_ai");
    expect(deriveMatchStart({ ...stored, playMode }).createRequest).toEqual({
      playMode: "human_vs_ai",
      hostSide: "corp",
      humanSide: "corp",
    });
    expect(availablePlayMode("human_vs_human", false)).toBe("human_vs_human");
  });

  it.each([true, false])(
    "offers AI vs AI only while the server allows it (%s)",
    (aiVsAiOpen) => {
      const html = renderToStaticMarkup(
        <IntlProvider locale="de" messages={de}>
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
