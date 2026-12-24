import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it, vi } from "vitest";
import { NETGRID_APP_STATUS_LABEL } from "../lib/app-build-info";
import de from "../messages/de.json";
import Page from "./page";
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
it("renders the start page with the current build and the match setup before a session exists", () => {
  const html = renderToStaticMarkup(
    <IntlProvider messages={de} locale="de" timeZone="UTC">
      <Page />
    </IntlProvider>,
  );
  expect(html).toContain(NETGRID_APP_STATUS_LABEL);
  expect(html).toContain('data-testid="setup-screen"');
  const buttons = [...html.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/g)]
    .map(([, content]) => content!.replace(/<[^>]+>/g, "").trim());
  expect(buttons).toContain(de.Board.page.createMatch);
  expect(buttons).not.toContain(de.Board.page.join);
  expect(html).not.toContain('data-testid="start-lobby"');
  expect(html).not.toContain('data-testid="active-board"');
});
