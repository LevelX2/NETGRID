import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import ReplayPage from "../../app/replays/page";
import { markupElementTexts, markupAttributes } from "../../test-utils/markup";
import { describe, expect, it } from "vitest";

import deMessages from "../../messages/de.json";
import enMessages from "../../messages/en.json";
import frMessages from "../../messages/fr.json";


describe("replay localization", () => {
  it("binds replay controls to the locale catalog", () => {
    for (const [locale, messages] of [
      ["de", deMessages], ["en", enMessages], ["fr", frMessages],
    ] as const) {
      // Render the actual page's initial controls. Use intentionally changed
      // catalog text so a hard-coded translation or wrong namespace fails.
      const replay = {
        ...messages.Replay,
        backToGames: "Replay back " + locale,
        previous: "Replay previous " + locale,
        play: "Replay play " + locale,
        next: "Replay next " + locale,
        toStart: "Replay start " + locale,
      };
      const html = renderToStaticMarkup(createElement(IntlProvider, {
        locale, messages: { ...messages, Replay: replay }, timeZone: "UTC",
        children: createElement(ReplayPage),
      }));
      const buttons = markupElementTexts(html, "button");
      for (const label of [replay.backToGames, replay.previous, replay.play, replay.next])
        expect(buttons.some(text => text.includes(label))).toBe(true);
      expect(markupAttributes(html, "button", "aria-label")).toContain(replay.toStart);
    }
  });

  it("provides distinct labels in German, English, and French", () => {
    expect(deMessages.Replay.backToGames).toBe("Zur Spieleübersicht");
    expect(enMessages.Replay.backToGames).toBe("Back to games");
    expect(deMessages.Replay.board.hashVerified).toBe("verifiziert");
    expect(enMessages.Replay.board.hashVerified).toBe("verified");
    expect(frMessages.Replay.backToGames).toBe("Retour aux parties");
    expect(frMessages.Replay.board.hashVerified).toBe("vérifié");
  });
});
