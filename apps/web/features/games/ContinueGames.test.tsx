import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { it, expect } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import type { PublicMatchEntry } from "../../lib/client-api";
import { ContinueGames } from "./ContinueGames";
import {
  sessionStatus,
  menuMusicAllowed,
} from "../app-shell/session-presentation";
it("separates a stored session, a visible board and server reachability", () => {
  expect(menuMusicAllowed(false, true)).toBe(true);
  expect(menuMusicAllowed(true, false)).toBe(true);
  expect(menuMusicAllowed(true, true)).toBe(false);
  expect(sessionStatus(true, false, "offline", false)?.label).toBe("signedIn");
  expect(sessionStatus(false, false, "offline", false)).toBeNull();
  expect(sessionStatus(true, true, "offline", false)?.label).toBe(
    "interrupted",
  );
  expect(sessionStatus(true, true, "offline", true)?.label).toBe(
    "serverUnavailable",
  );
  expect(sessionStatus(true, true, "online", false)?.label).toBe("connected");
});
it.each(["de", "en", "fr"] as const)(
  "shows newest owned active game on start and all owned games in %s",
  (locale) => {
    const messages = { de, en, fr }[locale];
    const entry = (id: string, day: number): PublicMatchEntry => ({
      matchId: id,
      status: "active",
      matchMode: "human_runner_vs_corp_ai",
      matchFormat: "single_game",
      cardPool: "originalset",
      participantNames: { runner: id, corp: "Bot" },
      updatedAt: "2026-07-0" + day + "T09:00:00Z",
      createdAt: "2026-07-01T09:00:00Z",
    });
    const matches: PublicMatchEntry[] = [
      entry("Earlier", 1),
      entry("Latest", 2),
      entry("Other", 3),
      { ...entry("Ended", 4), status: "finished" },
    ];
    const render = (start: boolean) =>
      renderToStaticMarkup(
        <IntlProvider messages={messages} locale={locale} timeZone="UTC">
          <ContinueGames
            matches={matches}
            ownedIds={new Set(["Earlier", "Latest", "Ended"])}
            pending={null}
            onResume={() => {}}
            onAll={start ? () => {} : undefined}
            loading={false}
          />
        </IntlProvider>,
      );
    const start = render(true);
    expect(start).toContain("Latest");
    expect(start).toContain(messages.Games.public.rejoin);
    expect(start).not.toContain("Earlier");
    const all = render(false);
    expect(all).toContain("Earlier");
    expect(all.indexOf("Latest")).toBeLessThan(all.indexOf("Earlier"));
    expect(all).not.toMatch(/Other|Ended/);
  },
);
