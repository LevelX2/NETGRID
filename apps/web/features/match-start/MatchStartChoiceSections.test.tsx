import { DEFAULT_RULES_FORMAT } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";
import de from "../../messages/de.json";
import { MatchStartChoiceSections } from "./MatchStartChoiceSections";

describe("match start play modes", () => {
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
