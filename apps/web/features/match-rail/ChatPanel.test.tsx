import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { MatchChatClient } from "../match-session/match-chat-client";
import { ChatPanel } from "./ChatPanel";
import { ReadingPosition } from "./reading-position";

it.each(["de", "en", "fr"] as const)(
  "renders localized system messages separately from chat in %s",
  (locale) => {
    const chat = new MatchChatClient("game", "corp");
    chat.connect(() => true);
    const sentAt = new Date(0).toISOString();
    const events = [
      "undoRequested",
      "undoAccepted",
      "undoDeclined",
      "disconnected",
      "reconnected",
      "left",
    ] as const;
    chat.receive({
      matchId: "game",
      side: "corp",
      kind: "history",
      readThrough: 0,
      messages: [
        ...events.map((event, index) => ({
          kind: "system" as const,
          event,
          displayName: "Ada",
          sentAt,
          id: index + 1,
        })),
        { kind: "system", event: "undoUnavailable", sentAt, id: 7 },
        {
          kind: "player",
          identityKind: "guest",
          side: "runner",
          clientId: "p",
          displayName: "Ada",
          text: "ok",
          sentAt,
          id: 8,
        },
      ],
    });
    const messages = { de, en, fr }[locale];
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages} timeZone="UTC">
        <ChatPanel
          chat={chat}
          collapsed={false}
          reading={new ReadingPosition("bottom")}
          header={null}
        />
      </IntlProvider>,
    );
    expect(html.match(/class="system"/g)).toHaveLength(7);
    for (const event of events)
      expect(html.replace(/[\u2068\u2069]/g, "")).toContain(
        messages.MatchRail.system[event].replace("{name}", "Ada"),
      );
    expect(html).toContain(messages.MatchRail.system.undoUnavailable);
    expect(html).toContain('class="theirs"');
    expect(html).toContain("<bdi>Ada</bdi> (" + messages.MatchStart.join.guest + ")");
    expect(chat.unread()).toBe(1);
  },
);
