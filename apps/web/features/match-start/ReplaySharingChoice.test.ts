import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ReplaySharingChoice } from "./ReplaySharingChoice";

describe("replay consent", () => {
  for (const locale of ["de", "en", "fr"] as const) {
    const messages = { de, en, fr }[locale];
    it(`shows the effective restriction for the guest in ${locale}`, () => {
      const labels = messages.ReplaySharing;
      for (const hostLimit of ["private", "view", "download"] as const) {
        const html = renderToStaticMarkup(
          createElement(IntlProvider, {
            locale,
            messages,
            timeZone: "UTC",
            children: createElement(ReplaySharingChoice, {
              twoPlayers: true,
              hostLimit,
              choice: { value: "download", change: () => undefined },
            }),
          }),
        );
        expect(html).toContain(labels.agreement);
        expect(html).toContain(labels.effective + " · " + labels[hostLimit]);
      }
    });
  }
});
