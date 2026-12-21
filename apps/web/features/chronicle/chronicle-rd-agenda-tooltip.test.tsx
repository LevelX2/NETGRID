import type { PublicGameEvent } from "@netgrid/shared";
import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";

import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

// Static rendering has no mounted button. Model the document of the hovered
// trigger and render its portal content into the markup under test.
const ownerDocument = { body: {} };
vi.mock("react-dom", async (original) => ({
  ...(await original<typeof import("react-dom")>()),
  createPortal: (children: unknown, target: unknown) => {
    expect(target).toBe(ownerDocument.body);
    return children;
  },
}));
vi.mock("../cards/useCardTooltipHover", () => ({
  useCardTooltipHover: (trigger: { current: unknown }) => {
    trigger.current = { ownerDocument };
    return { visible: true, open: vi.fn(), close: vi.fn(), leave: vi.fn() };
  },
}));

const messages = { de, en, fr };
const card = {
  catalogCardId: 688,
  title: "The Next Big Contract",
  side: "corp" as const,
  type: "agenda",
  subtypes: [],
  setId: "maintenance-window",
  setName: "Maintenance Window",
  collectorNumber: "MW-C33",
  text: "When you score this agenda, gain 2 credits for each agenda point in your score area after scoring it, including this agenda’s point.",
  numeric: { advancementRequirement: 3, agendaPoints: 1 },
};
const events: PublicGameEvent[] = ["access_card", "steal_agenda"].map(
  (actionType, index) => ({
    eventId: 157 + index,
    type: actionType,
    stateVersionBefore: 156 + index,
    stateVersionAfter: 157 + index,
    stateHashAfter: "fnv1a:test",
    publicPayload: {
      actor: "runner",
      actionType,
      serverLabel: "R&D",
      serverId: "rd",
      accessIndex: 1,
      ...(index === 0 ? { effectiveAccessCount: 4 } : { agendaPoints: 1 }),
      visibility: { class: "hidden_info_barrier" },
      cardDefinitionId: 688,
      title: "The Next Big Contract",
    },
  }),
);

function render(
  locale: keyof typeof messages,
  side: "corp" | "runner",
  props: Partial<ComponentProps<typeof ChroniclePanel>> = {},
) {
  return renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
      <ChroniclePanel
        events={events}
        side={side}
        cardDetailsById={{ 688: card }}
        cardDetailRequests={{
          failedDetailIds: new Set(),
          requestCardDetail: vi.fn(),
        }}
        displayMode="text-card"
        detailMode="simple"
        cardLanguage="de"
        onFocusCard={() => undefined}
        {...props}
      />
    </IntlProvider>,
  );
}

describe.each(["de", "en", "fr"] as const)(
  "R&D agenda tooltip in a %s chronicle",
  (locale) => {
    it.each(["corp", "runner"] as const)(
      "enables the card preview for %s after the second of four accesses steals it",
      (side) => {
        const html = render(locale, side);
        expect(html).toContain("Der nächste Großauftrag");
        expect(html).toContain('role="tooltip"');
        expect(html).toMatch(/aria-describedby="chronicle-card-tooltip-688-/);
        expect(html).not.toContain('title="Der nächste Großauftrag"');
        expect(html).not.toContain('role="status"');
        expect(html).not.toContain('role="alert"');
      },
    );

    it.each(["corp", "runner"] as const)(
      "keeps the %s card badge interactive while its details load",
      (side) => {
        const html = render(locale, side, { cardDetailsById: {} });
        expect(html).toContain(messages[locale].Chronicle.entry.detailsLoading);
        expect(html).toContain('role="status"');
        expect(html).toMatch(/aria-describedby="chronicle-card-tooltip-688-/);
        expect(html).not.toContain('disabled=""');
        expect(html).not.toContain('title="Der nächste Großauftrag"');
      },
    );

    it.each(["corp", "runner"] as const)(
      "shows a recoverable load error instead of disabling the %s card badge",
      (side) => {
        const html = render(locale, side, {
          cardDetailsById: {},
          cardDetailRequests: {
            failedDetailIds: new Set([688]),
            requestCardDetail: vi.fn(),
          },
        });
        expect(html).toContain(
          messages[locale].Chronicle.entry.detailsLoadFailed,
        );
        expect(html).toContain('role="alert"');
        expect(html).not.toContain('disabled=""');
        expect(html).not.toContain('title="Der nächste Großauftrag"');
      },
    );

    it("does not offer previews or loading controls for a redacted identity", () => {
      const html = render(locale, "runner", {
        cardDetailsById: {},
        events: [
          {
            ...events[0]!,
            type: "install_card",
            publicPayload: {
              actor: "corp",
              actionType: "install_card",
              cardDefinitionId: 688,
              title: card.title,
              hiddenZoneBarrier: true,
              redactedKind: "installed_card",
            },
          },
        ],
      });
      expect(html).not.toContain("Der nächste Großauftrag");
      expect(html).not.toContain('role="tooltip"');
    });
  },
);
