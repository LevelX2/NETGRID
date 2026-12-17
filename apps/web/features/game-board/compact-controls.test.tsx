import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { MatchTopbarToggle } from "../app-shell/MatchTopbarToggle";
import { CardPreviewPanel } from "../cards/CardPreviewPanel";
import { ChroniclePanel } from "../chronicle/ChroniclePanel";

for (const locale of ["de", "en", "fr"] as const) {
  const messages = { de, en, fr }[locale];
  it(`keeps compact match controls named without visible headings in ${locale}`, () => {
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages} timeZone="UTC">
        <MatchTopbarToggle hidden onToggle={() => {}} />
        <CardPreviewPanel
          card={null}
          displayMode="text-card"
          collapsed
          onCollapsed={() => {}}
        />
        <ChroniclePanel
          events={[]}
          side="runner"
          cardDetailsById={{}}
          displayMode="text-card"
          detailMode="simple"
          cardLanguage="de"
          onFocusCard={() => {}}
        />
      </IntlProvider>,
    );
    expect(html).not.toContain("<h2");
    for (const [label, expanded] of [
      [messages.AppShell.topbar.showTopbar, false],
      [messages.Cards.preview.expand, false],
      [messages.Chronicle.panel.collapse, true],
    ] as const) {
      const button = html
        .match(/<button[^>]*>/g)
        ?.find((tag) =>
          tag.includes(`aria-label="${renderToStaticMarkup(label)}"`),
        );
      expect(button).toContain(`aria-expanded="${expanded}"`);
    }
  });
}
