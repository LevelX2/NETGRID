import type { AccessProgress } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { AccessRevealModal, type AccessReveal } from "./AccessReviewModals";
import { accessProgressFromPayload } from "./access-progress";

const serverProgress: AccessProgress = {
  serverCardOrigin: "rd",
  currentAccessGroup: "server_cards",
  serverCardsAccessed: 1,
  serverCardsTotal: 3,
  installedUpgradesAccessed: 1,
  installedUpgradesTotal: 1,
};

function renderProgress(
  progress: AccessProgress,
  locale: "de" | "en" | "fr" = "de",
  withDamage = false,
) {
  const reveal: AccessReveal = {
    eventId: 1,
    kind: "access",
    actorSide: "runner",
    viewerSide: "runner",
    serverLabel: locale === "de" ? "F&E" : "R&D",
    accessOrigin:
      progress.currentAccessGroup === "installed_upgrades"
        ? "central_root"
        : progress.serverCardOrigin,
    accessProgress: progress,
    actions: [],
  };
  return renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={{ de, en, fr }[locale]}
      timeZone="UTC"
    >
      <AccessRevealModal
        reveal={reveal}
        damageImpact={
          withDamage
            ? {
                eventId: 1,
                historyRevision: 0,
                cueId: "hit",
                sourceLabel: "Testquelle",
                viewerSide: "runner",
                damageType: "net",
                amount: 2,
                flatline: false,
                runnerGripBefore: 3,
                runnerGripAfter: 1,
              }
            : null
        }
        onDamageDismiss={() => {}}
        displayMode="text-card"
        disabled={false}
        onAction={() => undefined}
        onDismiss={() => undefined}
      />
    </IntlProvider>,
  );
}

describe("access modal progress groups", () => {
  it("shows a damage stage with a source and hand counts inside the access dialog", () => {
    const html = renderProgress(serverProgress, "de", true);
    expect(html).toContain('data-testid="access-damage-stage"');
    expect(html).toContain('data-testid="damage-impact-meter"');
    expect(html).toContain("Testquelle");
    expect(html).toContain("Net Damage");
    expect(html).not.toContain('data-testid="damage-impact"');
  });
  it("requires progress facts for a queued access instead of using a combined counter", () => {
    expect(() =>
      accessProgressFromPayload({ accessIndex: 0, effectiveAccessCount: 4 }),
    ).toThrow("access_progress_payload_missing");
  });
  it("highlights the R&D group, keeps the upgrade visible and labels the current position", () => {
    const markup = renderProgress(serverProgress);
    expect(markup).toContain("F&amp;E-Karte 1 von 3");
    expect(markup).toContain("Zugriff auf F&amp;E</h2>");
    expect(markup).not.toContain("F&amp;E-Root</h2>");
    expect(markup).toMatch(
      /class="accessProgressGroup is-active" aria-current="step"[^]*?F&amp;E-Stapel/,
    );
    expect(markup).toMatch(
      /class="accessProgressGroup is-completed"[^]*?Installierte Upgrades/,
    );
    expect(markup).toContain('aria-label="Abgeschlossen"');
  });

  it("highlights the installed upgrade while keeping the full R&D count separate", () => {
    const markup = renderProgress({
      ...serverProgress,
      currentAccessGroup: "installed_upgrades",
      serverCardsAccessed: 0,
    });
    expect(markup).toContain("Upgrade 1 von 1");
    expect(markup).toContain("0 von 3");
    expect(markup).toMatch(
      /class="accessProgressGroup is-active" aria-current="step"[^]*?Installierte Upgrades/,
    );
    expect(markup).not.toContain('aria-label="Abgeschlossen"');
  });

  it.each([
    ["de", "F&amp;E-Stapel", "1 von 3"],
    ["en", "R&amp;D deck", "1 of 3"],
    ["fr", "Pioche R&amp;D", "1 sur 3"],
  ] as const)("localizes the progress in %s", (locale, label, count) => {
    const markup = renderProgress(serverProgress, locale);
    expect(markup).toContain(label);
    expect(markup).toContain(count);
  });

  it("omits absent upgrade groups and uses neutral labels for remote cards", () => {
    const markup = renderProgress({
      ...serverProgress,
      serverCardOrigin: "remote_root",
      installedUpgradesAccessed: 0,
      installedUpgradesTotal: 0,
    });
    expect(markup).toContain("Installierte Karte 1 von 3");
    expect(markup).not.toContain("Installierte Upgrades");
    expect(markup).not.toContain("Agenda");
  });

  it.each([
    { accessIndex: 0 },
    { accessIndex: 1.5 },
    { effectiveAccessCount: 6 },
    { serverCardsTotal: undefined },
    { installedUpgradesAccessed: 2 },
    { serverCardsAccessed: -1 },
    { serverCardsAccessed: 0 },
    { currentAccessGroup: "unclassified" },
    { serverCardOrigin: "remote_root" },
  ])(
    "rejects incomplete or inconsistent progress instead of adjusting the denominator: %j",
    (patch) => {
      expect(() =>
        accessProgressFromPayload({ ...serverProgress, ...patch }),
      ).toThrow("access_progress_payload_invalid");
    },
  );
});
