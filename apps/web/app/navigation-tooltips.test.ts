import { readStylesheet } from "../test-utils/read-stylesheet";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import { ActiveMatchWorkspaceNav } from "../features/app-shell/AppShell";
import { markupElementTexts } from "../test-utils/markup";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const cssSource = readStylesheet(resolve(process.cwd(), "app/globals.css"));

describe("active workspace navigation tooltips", () => {
  it("uses accessible descriptive tooltips instead of native title attributes", () => {
    for (const locale of ["de", "en", "fr"] as const) {
      const messages = { de, en, fr }[locale];
      const t = messages.AppShell.navigation;
      for (const workspace of ["game", "catalog"] as const) {
        const html = renderToStaticMarkup(
          createElement(IntlProvider, {
            locale,
            timeZone: "UTC",
            messages,
            children: createElement(ActiveMatchWorkspaceNav, {
              workspace,
              accountActive: false,
              onWorkspace: () => {},
            }),
          }),
        );
        const elements = (
          nodes: DefaultTreeAdapterTypes.ChildNode[],
        ): DefaultTreeAdapterTypes.Element[] =>
          nodes.flatMap((node) =>
            "tagName" in node ? [node, ...elements(node.childNodes)] : [],
          );
        const all = elements(parseFragment(html).childNodes);
        const attr = (node: DefaultTreeAdapterTypes.Element, name: string) =>
          node.attrs.find((a) => a.name === name)?.value;
        const expected = [
          [t.openCatalog, t.catalogHelp],
          [t.openDecks, t.decksHelp],
          [t.openPublicGames, t.gamesHelp],
          [t.openRecent, t.recentHelp],
          [t.openOptions, t.optionsHelp],
          ...(workspace === "catalog"
            ? [[t.backToActiveGame, t.activeGameHelp]]
            : []),
        ];
        for (const [label, description] of expected) {
          const button = all.find(
            (node) =>
              node.tagName === "button" && attr(node, "aria-label") === label,
          )!;
          expect(button).toBeDefined();
          expect(attr(button, "title")).toBeUndefined();
          const target = attr(button, "aria-describedby");
          expect(target).toBeTruthy();
          const tooltip = all.find((node) => attr(node, "id") === target)!;
          expect(tooltip).toBeDefined();
          expect(attr(tooltip, "role")).toBe("tooltip");
          expect(
            markupElementTexts(html, tooltip.tagName, {
              name: "id",
              value: target!,
            })[0],
          ).toContain(description);
        }
        const current = all.filter(
          (node) => attr(node, "aria-current") === "page",
        );
        expect(current.map((node) => attr(node, "aria-label"))).toEqual(
          workspace === "catalog" ? [t.openCatalog] : [],
        );
      }
    }
  });

  it("delays hover discovery without delaying keyboard focus", () => {
    expect(cssSource).toMatch(
      /\.activeWorkspaceButton:hover \.workspaceNavTooltip[\s\S]*?transition-delay: 1s;/,
    );
    expect(cssSource).toMatch(
      /\.activeWorkspaceButton:focus-visible \.workspaceNavTooltip[\s\S]*?transition-delay: 0s;/,
    );
  });
});
