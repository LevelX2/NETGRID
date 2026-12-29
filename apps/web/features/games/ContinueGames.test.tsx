import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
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
function buttonStates(markup: string) {
  function text(node: DefaultTreeAdapterTypes.Node): string {
    return "value" in node ? node.value : "childNodes" in node ? node.childNodes.map(text).join("") : "";
  }
  function collect(node: DefaultTreeAdapterTypes.Node): { text: string; disabled: boolean }[] {
    return [
      ...("tagName" in node && node.tagName === "button" ? [{ text: text(node).trim(), disabled: node.attrs.some((a) => a.name === "disabled") }] : []),
      ...("childNodes" in node ? node.childNodes.flatMap(collect) : []),
    ];
  }
  return collect(parseFragment(markup));
}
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
  expect(sessionStatus(true, true, "online", false, true)?.label).toBe(
    "matchInterrupted",
  );
});
it.each(["de", "en", "fr"] as const)(
  "shows only a vacant hosted lobby on start and all owned games in %s",
  (locale) => {
    const messages = { de, en, fr }[locale];
    const entry = (id: string, day: number): ApiAccountActiveMatch => ({
      matchId: id,
      status: "active",
      matchMode: "human_runner_vs_corp_ai",
      isPublic: id === "Earlier",
      participantNames: { runner: id, corp: "Bot" },
      updatedAt: "2026-07-0" + day + "T09:00:00Z",
      matchVersion: 3,
    });
    const matches = [entry("Latest", 2), entry("Earlier", 1)];
    const render = (start: boolean, pending: string | null = null, error?: string) =>
      renderToStaticMarkup(
        <IntlProvider messages={messages} locale={locale} timeZone="UTC">
          <ContinueGames
            matches={matches}
            pending={pending}
            onResume={() => {}}
            waitingLobbyOnly={start}
            error={error}
            loading={false}
          />
        </IntlProvider>,
      );
    expect(render(true)).toBe("");
    const all = render(false);
    expect(all).toContain("Earlier");
    expect(all.indexOf("Latest")).toBeLessThan(all.indexOf("Earlier"));
    expect(all).toContain(messages.MatchStart.access.private);
    expect(buttonStates(all).filter((button) => button.text === messages.Games.public.rejoin)).toHaveLength(2);
    const pending = buttonStates(render(false, "Earlier"));
    expect(pending.map(({ text, disabled }) => [text, disabled])).toEqual([
      [messages.Games.public.rejoin, true],
      [messages.Games.public.rejoining, true],
    ]);
    const interruption = {
      status: "interrupted" as const,
      offlineSince: "2026-07-02T09:00:00Z",
      resumeDeadline: "2026-07-03T09:00:00Z",
    };
    for (const matchMode of [
      "human_runner_vs_corp_ai",
      "human_corp_vs_runner_ai",
    ] as const) {
      matches[0] = {
        ...entry("Latest", 2),
        matchMode,
        humanAiInterruption: interruption,
      };
      const paused = render(false);
      expect(paused).toContain(messages.Games.recent.interrupted);
      expect(buttonStates(paused)).toEqual([
        { text: messages.Games.public.rejoin, disabled: false },
        { text: messages.Games.public.rejoin, disabled: false },
      ]);
      expect(render(true)).toBe("");
      expect(paused).toContain(messages.MatchStart.access.private);
      matches[0] = entry("Latest", 2);
      expect(render(false)).not.toContain(messages.Games.recent.interrupted);
    }
    for (const status of [
      "pending", "waiting_for_runner", "waiting_for_corp",
      "waiting_for_joiner_decks", "ready_check", "countdown",
    ] as const) {
      matches[0] = {
        ...entry("Host", 3),
        matchMode: "human_vs_human",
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
      expect(render(true)).toBe("");
    }
    const waiting: ApiAccountActiveMatch = {
      ...entry("Waiting", 1),
      status: "pending",
      matchMode: "human_vs_human",
      participantNames: { corp: "Host" },
      waitingForJoiner: true,
    };
    matches.push(waiting);
    for (const isPublic of [true, false]) {
      waiting.isPublic = isPublic;
      const hint = render(true);
      expect(hint).toContain(messages.Games.recent.waitingLobby);
      expect(buttonStates(hint)).toEqual([
        { text: messages.Games.recent.openLobby, disabled: false },
      ]);
      expect(buttonStates(render(true, waiting.matchId))).toEqual([
        { text: messages.Games.recent.openingLobby, disabled: true },
      ]);
    }
    expect(render(true, null, "unavailable")).toBe("");
    matches.splice(0, matches.length, { ...waiting, recoveryError: "stored_match_unavailable" });
    expect(render(true)).toBe("");
    matches.length = 0;
    expect(render(true)).toBe("");
    expect(render(false)).toContain(messages.Games.recent.noneActive);
  },
);
