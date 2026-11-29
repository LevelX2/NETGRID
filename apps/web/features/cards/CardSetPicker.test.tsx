import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl";
import { describe, expect, it } from "vitest";
import { CardSetPicker } from "./CardSetPicker";

describe("normal set picker", () => {
  it.each([
    ["de", "Wartungsfenster"],
    ["en", "Maintenance Window"],
  ] as const)(
    "shows the selectable new set and its card count in %s",
    (locale, label) => {
      const markup = renderToStaticMarkup(
        createElement(IntlProvider, {
          locale,
          messages: {},
          children: createElement(CardSetPicker, {
            classic: false,
            proteus: true,
            maintenanceWindow: true,
            maintenanceWindowCount: 32,
            baseDescription: "Base",
            addonDescription: "Include",
            ariaLabel: "Sets",
            testIdPrefix: "sets",
            onSetChange: () => {},
          }),
        }),
      );
      expect(markup).toContain(`<strong>${label}</strong>`);
      expect(markup).toContain("Include · 32");
      expect(markup).toMatch(
        /<input[^>]*data-testid="sets-maintenance-window"[^>]*checked=""/,
      );
      expect(markup).toContain('data-testid="sets-classic"');
      expect(markup).toContain('data-testid="sets-proteus"');
    },
  );
});
