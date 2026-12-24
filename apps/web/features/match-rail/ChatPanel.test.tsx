import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { MatchChatClient } from "../match-session/match-chat-client";
import { ChatPanel } from "./ChatPanel";
import { ReadingPosition } from "./reading-position";

function messageTexts(html: string) {
  function text(node: DefaultTreeAdapterTypes.Node): string {
    return "value" in node ? node.value : "childNodes" in node ? node.childNodes.map(text).join("") : "";
  }
  function collect(node: DefaultTreeAdapterTypes.Node): [string, string][] {
    const id = "attrs" in node ? node.attrs.find((a) => a.name === "data-read-key")?.value : undefined;
    return [
      ...(id ? [[id, text(node).replace(/[\u2068\u2069]/g, "")] as [string, string]] : []),
      ...("childNodes" in node ? node.childNodes.flatMap(collect) : []),
    ];
  }
  return collect(parseFragment(html));
}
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
    const rows = messageTexts(html);
    expect(rows.map(([id]) => id)).toEqual(["1", "2", "3", "4", "5", "6", "7", "8"]);
    const byId = new Map(rows);
    for (const [index, event] of events.entries()) {
      expect(byId.get(String(index + 1))).toContain(
        messages.MatchRail.system[event].replace("{name}", "Ada"),
      );
    }
    expect(byId.get("7")).toContain(messages.MatchRail.system.undoUnavailable);
    expect(byId.get("8")).toContain("Ada");
    expect(byId.get("8")).toContain(messages.MatchStart.join.guest);
    expect(byId.get("8")).toContain("ok");
    expect(byId.get("8")).not.toContain(messages.MatchRail.system.undoUnavailable);
    expect(chat.unread()).toBe(1);
  },
);
