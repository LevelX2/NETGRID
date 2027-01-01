import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { InformationButton, InformationDialog, type MatchInformation } from "./InformationDialog";

const details: MatchInformation = {
  matchId: "match-0123456789-full",
  status: "active",
  mode: "human_vs_human",
  format: "Classic",
  players: [{ side: "corp", name: "Opponent" }, { side: "runner", name: "Self", deck: "Known deck" }],
  matchVersion: 48,
  stateVersion: 42,
  leave: { disabled: true, perform: vi.fn() },
};
const languages = { de, en, fr };
function render(locale: keyof typeof languages, children: React.ReactNode) {
  return renderToStaticMarkup(<IntlProvider locale={locale} messages={languages[locale]} timeZone="UTC">{children}</IntlProvider>);
}
describe("information access", () => {
  it.each(["de", "en", "fr"] as const)("offers guest access with no status, and a match dialog with only supplied names in %s", (locale) => {
    const t = languages[locale].AppShell.information;
    const access = render(locale, <InformationButton text="" state="offline" access={{ inMatch: false, open: false, unread: 2, onOpen: vi.fn() }} />);
    expect(access).toContain(`aria-label="${t.openMessages} · `);
    expect(access).toContain('aria-haspopup="dialog"');
    const html = render(locale, <InformationDialog details={details} tab="match" onTab={vi.fn()} onDismiss={vi.fn()} messages="Current notice" />);
    expect(html).toContain(details.matchId);
    expect(html).toContain("Opponent");
    expect(html).toContain("Known deck");
    expect(html).not.toContain("Current notice");
    expect(html).toContain(t.technical);
    expect(html).toContain("<details>");
    expect(html).toContain('aria-modal="true"');
    expect(html).toMatch(/<button[^>]+disabled=""[^>]*>/);
  });
  it("shows messages directly outside a match without exposing old match fields", () => {
    const html = render("de", <InformationDialog tab="match" onTab={vi.fn()} onDismiss={vi.fn()} messages="Current notice" />);
    expect(html).toContain("Current notice");
    expect(html).not.toContain(details.matchId);
    expect(html).not.toContain('>Partie</button>');
  });
});
