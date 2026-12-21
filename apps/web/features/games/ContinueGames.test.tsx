import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { it, expect } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import type { ApiAccountActiveMatch } from "@netgrid/shared";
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
  expect(sessionStatus(true, false, "connecting", false)?.label).toBe(
    "signedIn",
  );
  expect(sessionStatus(true, false, "offline", true)?.label).toBe(
    "serverUnavailable",
  );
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
    const entry = (id: string, day: number): ApiAccountActiveMatch => ({
      matchId: id,
      status: "active",
      matchMode: "human_runner_vs_corp_ai",
      isPublic: id === "Earlier",
      participantNames: { runner: id, corp: "Bot" },
      updatedAt: "2026-07-0" + day + "T09:00:00Z",
    });
    const matches = [entry("Latest", 2), entry("Earlier", 1)];
    const render = (start: boolean) =>
      renderToStaticMarkup(
        <IntlProvider messages={messages} locale={locale} timeZone="UTC">
          <ContinueGames
            matches={matches}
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
    expect(start).toContain(messages.MatchStart.access.private);
    expect(all.match(/class="continueGame"/g)).toHaveLength(2);
    for (const status of ["pending", "ready_check", "countdown"] as const) {
      matches[0] = {
        ...entry("Host", 3),
        status,
        participantNames: { runner: "Host" },
      };
      const list = render(false);
      expect(list).toContain(
        status === "pending"
          ? messages.Games.recent.waitingForPlayer
          : messages.MatchStart.resume.status[status],
      );
      expect(list).toContain(messages.Games.recent.openLobby);
      expect(list).toContain(messages.Games.public.rejoin);
      expect(render(true)).not.toContain(messages.Games.public.rejoin);
      expect(render(true)).toContain(messages.Games.recent.latestLobby);
    }
  },
);
