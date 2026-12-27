import type { PublicGameEvent } from "@netgrid/shared";
import type { ComponentProps, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { markupAttributes, markupElementTexts } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import type { CatalogCardDetail } from "../catalog/catalog-types";
import { ChroniclePanel } from "./ChroniclePanel";

// Keep the portal destination separate from the trigger markup. Static SSR
// does not mount refs, so supply a trigger in another document and record the
// actual portal call without flattening the tooltip into that trigger.
const ambientDocument = { body: {} };
const ownerDocument = { body: {} };
const portalCalls: Array<{ children: ReactNode; target: unknown }> = [];
let hovered = true;
vi.mock("react-dom", async (original) => ({
  ...(await original<typeof import("react-dom")>()),
  createPortal: (children: ReactNode, target: unknown) => {
    portalCalls.push({ children, target });
    return null;
  },
}));
vi.mock("../cards/useCardTooltipHover", () => ({
  useCardTooltipHover: (trigger: { current: unknown }) => {
    trigger.current = { ownerDocument };
    return { visible: hovered, open: vi.fn(), close: vi.fn(), leave: vi.fn() };
  },
}));

beforeEach(() => {
  hovered = true;
  portalCalls.length = 0;
  vi.stubGlobal("document", ambientDocument);
});
afterEach(() => vi.unstubAllGlobals());

const messages = { de, en, fr };
const card: CatalogCardDetail = {
  catalogCardId: 688,
  engineCardId: 688,
  faction: "neutral_demo",
  title: "The Next Big Contract",
  side: "corp" as const,
  type: "agenda",
  subtypes: [],
  setId: "maintenance-window",
  setName: "Maintenance Window",
  collectorNumber: "MW-C33",
  text: "When you score this agenda, gain 2 credits for each agenda point in your score area after scoring it, including this agenda’s point.",
  numeric: { advancementRequirement: 3, agendaPoints: 1 },
  statuses: {
    imported: true,
    validated: true,
    catalog_ready: true,
    implemented: true,
    engine_supported: true,
    playable: true,
    human_playable: true,
    ai_supported: false,
    deck_legal: true,
    format_legal: true,
    blocked: false,
  },
  blockReasons: [],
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
      serverCardOrigin: "rd", currentAccessGroup: "server_cards",
      serverCardsAccessed: 2, serverCardsTotal: 4,
      installedUpgradesAccessed: 0, installedUpgradesTotal: 0,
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
  portalCalls.length = 0;
  const triggerMarkup = renderToStaticMarkup(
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
  const portals = portalCalls.map(({ children, target }) => ({
    target,
    markup: renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        {children}
      </IntlProvider>,
    ),
  }));
  return { triggerMarkup, portals };
}

function expectLinkedTooltip(output: ReturnType<typeof render>) {
  const { triggerMarkup, portals } = output;
  const describedBy = markupAttributes(
    triggerMarkup,
    "button",
    "aria-describedby",
  ).filter((id) => id.startsWith("chronicle-card-tooltip-"));
  expect(describedBy.length).toBeGreaterThan(0);
  expect(new Set(describedBy).size).toBe(describedBy.length);
  expect(triggerMarkup).not.toContain('role="tooltip"');
  expect(portals).toHaveLength(describedBy.length);
  const links = portals.map(({ markup, target }) => {
    expect(target).toBe(ownerDocument.body);
    expect(target).not.toBe(ambientDocument.body);
    const id = markupAttributes(markup, "span", "id")[0]!;
    expect(
      markupElementTexts(markup, "span", { name: "role", value: "tooltip" }),
    ).toHaveLength(1);
    expect(id).toMatch(/^chronicle-card-tooltip-688-/u);
    return id;
  });
  expect(links.sort()).toEqual([...describedBy].sort());
  return portals.map(({ markup }) => markup).join("");
}

describe.each(["de", "en", "fr"] as const)(
  "R&D agenda tooltip in a %s chronicle",
  (locale) => {
    it.each(["corp", "runner"] as const)(
      "enables the card preview for %s after the second of four accesses steals it",
      (side) => {
        hovered = false;
        expect(render(locale, side).portals).toEqual([]);

        hovered = true;
        const output = render(locale, side);
        const tooltip = expectLinkedTooltip(output);
        expect(output.triggerMarkup).toContain("Der nächste Großauftrag");
        expect(markupAttributes(tooltip, "img", "alt")).toEqual(
          output.portals.map(() =>
            expect.stringContaining("The Next Big Contract"),
          ),
        );
        expect(markupAttributes(tooltip, "img", "src")).toEqual(
          output.portals.map(() =>
            expect.stringMatching(/^\/api\/card-images\/688\?/u),
          ),
        );
        expect(output.triggerMarkup).not.toContain(
          'title="Der nächste Großauftrag"',
        );
        expect(tooltip).not.toContain('role="status"');
        expect(tooltip).not.toContain('role="alert"');
      },
    );

    it.each(["corp", "runner"] as const)(
      "keeps the %s card badge interactive while its details load",
      (side) => {
        const output = render(locale, side, { cardDetailsById: {} });
        const tooltip = expectLinkedTooltip(output);
        expect(tooltip).toContain(
          messages[locale].Chronicle.entry.detailsLoading,
        );
        expect(tooltip).toContain('role="status"');
        expect(output.triggerMarkup).not.toContain('disabled=""');
        expect(output.triggerMarkup).not.toContain(
          'title="Der nächste Großauftrag"',
        );
      },
    );

    it.each(["corp", "runner"] as const)(
      "shows a recoverable load error instead of disabling the %s card badge",
      (side) => {
        const output = render(locale, side, {
          cardDetailsById: {},
          cardDetailRequests: {
            failedDetailIds: new Set([688]),
            requestCardDetail: vi.fn(),
          },
        });
        const tooltip = expectLinkedTooltip(output);
        expect(tooltip).toContain(
          messages[locale].Chronicle.entry.detailsLoadFailed,
        );
        expect(tooltip).toContain('role="alert"');
        expect(output.triggerMarkup).not.toContain('disabled=""');
        expect(output.triggerMarkup).not.toContain(
          'title="Der nächste Großauftrag"',
        );
      },
    );

    it("does not offer previews or loading controls for a redacted identity", () => {
      const output = render(locale, "runner", {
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
      expect(output.triggerMarkup).not.toContain("Der nächste Großauftrag");
      expect(output.triggerMarkup).not.toContain("chronicle-card-tooltip-688-");
      expect(output.portals).toEqual([]);
    });
  },
);
