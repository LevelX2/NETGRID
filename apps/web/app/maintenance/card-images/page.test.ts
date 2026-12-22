import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";
import deMaintenanceMessages from "../../../messages/maintenance/de.json";
import { markupAttributes } from "../../../test-utils/markup";
import MaintenanceShell from "../maintenance-shell";

const pageSource = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
const session = vi.hoisted(() => ({
  status: "authenticated",
  internet: false,
  accountAdmin: true,
  pathname: "/maintenance",
}));
vi.mock("next/navigation", () => ({ usePathname: () => session.pathname }));
vi.mock("../../maintenance-auth-ui", async () => ({
  MaintenanceSessionContext: (await import("react")).createContext(null),
  MaintenanceSecurityControls: () => null,
  useMaintenanceAuth: () => session,
}));

function renderNavigation(
  internet: boolean,
  pathname = "/maintenance",
  children: ReactNode = null,
) {
  session.internet = internet;
  session.pathname = pathname;
  return renderToStaticMarkup(
    createElement(IntlProvider, {
      locale: "de",
      timeZone: "UTC",
      messages: { Maintenance: deMaintenanceMessages },
      children: createElement(MaintenanceShell, { children }),
    }),
  );
}

describe("IMG08 card image maintenance page contract", () => {
  it("links card images only in local maintenance navigation", () => {
    const link = 'href="/maintenance/card-images"';
    expect(renderNavigation(false)).toContain(link);
    expect(renderNavigation(true)).not.toContain(link);
  });

  it("renders the direct card-image section only in local maintenance", () => {
    const route = "/maintenance/card-images";
    const content = "synthetic card-image maintenance content";
    const local = renderNavigation(
      false,
      route,
      createElement("div", {}, content),
    );
    const internet = renderNavigation(
      true,
      route,
      createElement("div", {}, content),
    );

    const activeLink = [...local.matchAll(/<a\b[^>]*>[^]*?<\/a>/gu)].find(
      ([anchor]) => markupAttributes(anchor, "a", "href")[0] === route,
    )?.[0];
    expect(activeLink).toBeDefined();
    expect(markupAttributes(activeLink!, "a", "aria-current")).toEqual([
      "page",
    ]);
    expect(local).toContain(content);
    expect(markupAttributes(internet, "a", "href")).not.toContain(route);
    expect(internet).not.toContain(content);
    expect(internet).toContain('role="alert"');
    expect(internet).toContain(
      deMaintenanceMessages.storage.sectionUnavailable,
    );
  });

  it("uses the protected card image endpoints", () => {
    expect(pageSource).toContain(
      "/api/storage/maintenance/card-images/imports/preview",
    );
    expect(pageSource).toContain(
      "/api/storage/maintenance/card-images/imports/apply",
    );
    expect(pageSource).toContain(
      "/api/storage/maintenance/card-images/packs/import",
    );
    expect(pageSource).toContain(
      "/api/storage/maintenance/card-images/packs/build",
    );
    expect(pageSource).toContain(
      "/api/storage/maintenance/card-images/inbox/package-archives",
    );
    expect(pageSource).not.toContain("MaintenanceReauthenticationDialog");
    expect(pageSource).not.toContain("auth.reauthenticate");
  });

  it("explains local uploads, one-time HTTPS import and rights confirmation", () => {
    expect(pageSource).toContain('useTranslations("Maintenance.cardImages")');
    expect(deMaintenanceMessages.cardImages.m014).toContain(
      "Bildpakete als Ordner oder ZIP",
    );
    expect(deMaintenanceMessages.cardImages.m014).toContain(
      "ausschließlich die lokal gespeicherten Bilder",
    );
    expect(deMaintenanceMessages.cardImages.m029).toBe(
      "Ich darf die in der Zuordnung enthaltenen HTTPS-Quellen verwenden.",
    );
    expect(pageSource).not.toContain("C:\\");
  });

  it("offers directory and ZIP transport for imports and builds", () => {
    expect(deMaintenanceMessages.cardImages.m038).toBe("ZIP-Paket auswählen …");
    expect(pageSource).toContain("packTransport: selectedPackTransport");
    expect(pageSource).toContain("outputFormat: buildFormat");
    expect(pageSource).toContain(
      '<option value="directory">{t("m057")}</option>',
    );
    expect(pageSource).toContain('<option value="zip">{t("m058")}</option>');
  });
});
