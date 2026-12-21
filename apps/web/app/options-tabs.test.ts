import { readStylesheet } from "../test-utils/read-stylesheet";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const optionsSource = readFileSync(
  new URL("../features/settings/OptionsPanel.tsx", import.meta.url),
  "utf8",
).replace(/\r\n?/g, "\n");
const css = readStylesheet(new URL("./globals.css", import.meta.url)).replace(
  /\r\n?/g,
  "\n",
);
const dialogSource = readFileSync(
  new URL("../features/app-shell/OptionsDialog.tsx", import.meta.url),
  "utf8",
);
const localeSource = readFileSync(
  new URL("../i18n/LocaleSelect.tsx", import.meta.url),
  "utf8",
);
const panelBody = optionsSource.slice(
  optionsSource.indexOf("export function OptionsPanel"),
  optionsSource.indexOf("function BuildInfoSettings"),
);

describe("options tabs", () => {
  it("provides five semantic tabs and one labelled tabpanel", () => {
    expect(panelBody).toContain('role="tablist"');
    expect(panelBody).toContain('role="tab"');
    expect(panelBody).toContain('role="tabpanel"');
    expect(panelBody).toContain("aria-selected={activeTab === tab.id}");
    expect(panelBody).toContain("aria-controls={`options-panel-${tab.id}`}");
    expect(panelBody).toContain("aria-labelledby={`options-tab-${activeTab}`}");
    expect(panelBody).toContain(
      '["flow", "display", "cards", "audio", "system"]',
    );
  });

  it("supports arrow, Home and End keyboard navigation without moving focus away", () => {
    for (const key of [
      "ArrowRight",
      "ArrowDown",
      "ArrowLeft",
      "ArrowUp",
      "Home",
      "End",
    ])
      expect(panelBody).toContain(`event.key === "${key}"`);
    expect(panelBody).toContain("tabRefs.current[nextIndex]?.focus()");
    expect(panelBody).toContain("tabIndex={activeTab === tab.id ? 0 : -1}");
  });

  it("keeps the self-identifying language selector in both options headers", () => {
    for (const source of [optionsSource, dialogSource]) {
      expect(source).toContain('className="optionsHeaderLocaleSelect"');
      expect(source).toContain('presentation="header"');
    }
    expect(optionsSource).not.toContain("<LocaleSettings />");
    expect(localeSource).toContain("APP_LOCALE_SELF_NAMES");
    expect(localeSource).toContain("<LanguageGlobeIcon />");
    expect(localeSource).toContain('className="optionsHeaderLocaleIconFill"');
    expect(localeSource).toContain('className="optionsHeaderLocaleIconGrid"');
    expect(css).toContain(
      ".optionsPanel > .catalogHeader > .optionsHeaderLocaleSelect",
    );
  });
});
