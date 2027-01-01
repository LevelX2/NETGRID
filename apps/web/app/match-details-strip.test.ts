import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it, vi } from "vitest";
import { InformationDialog } from "../features/app-shell/InformationDialog";
import de from "../messages/de.json";

it("shows the full match ID even with long, unbroken player names", () => {
  const matchId = "match_" + "0123456789abcdef".repeat(4);
  const html = renderToStaticMarkup(createElement(IntlProvider, {
    locale: "de", messages: de, timeZone: "UTC",
    children: createElement(InformationDialog, {
      tab: "match", onTab: vi.fn(), onDismiss: vi.fn(), messages: null,
      details: {
        matchId, status: "active", matchVersion: 4, stateVersion: 2,
        mode: "human_vs_human", format: "Unlimited",
        players: [{side: "corp", name: "A".repeat(70)}, {side: "runner", name: "B".repeat(70)}],
      },
    }),
  }));
  expect(html).toContain("<code>" + matchId + "</code>");
  expect(html).toContain(de.AppShell.information.copy);
});
