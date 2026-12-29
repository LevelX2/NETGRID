import { markupAttributes } from "../test-utils/markup";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import type { VisibleCard } from "@netgrid/shared";
import { CardView } from "../features/cards/CardView";
import messages from "../messages/en.json";

import {
  aiBoonRunStrengthBadgeValue,
  enrichVisibleCard,
  iceStrengthBadgeValue,
  signedStrengthModifier,
  strengthModifierBadgeValue,
} from "../features/cards/card-view-model";

type CardDetailsById = Parameters<typeof enrichVisibleCard>[1];
type CardDetail = CardDetailsById[string];

const emptyNumeric = {
  cost: null,
  installCost: null,
  memoryCost: null,
  strength: null,
  rezCost: null,
  trashCost: null,
  advancementRequirement: null,
  agendaPoints: null,
};

function detail(cardId: number, strength: number | null): CardDetail {
  return {
    catalogCardId: cardId,
    title: String(cardId),
    side: "corp",
    type: "ice",
    subtypes: ["wall"],
    text: "",
    setId: "test",
    setName: "Test",
    collectorNumber: "1",
    numeric: {
      ...emptyNumeric,
      strength,
    },
  };
}

describe("card view model ICE strength badge", () => {
  it("keeps numeric printed ICE from showing a total strength badge", () => {
    const card: VisibleCard = {
      instanceId: "ice-1",
      known: true,
      definitionId: 9124,
      title: "Numeric ICE",
      type: "ice",
      strength: 5,
    };

    const enriched = enrichVisibleCard(card, {
      9124: detail(9124, 3),
    });

    expect(enriched.printedStrength).toBe(3);
    expect(enriched.strengthModifier).toBe(2);
    expect(iceStrengthBadgeValue(enriched)).toBeNull();
  });

  it("shows the current total strength badge for variable X-strength ICE", () => {
    const card: VisibleCard = {
      instanceId: "ice-2",
      known: true,
      definitionId: 9121,
      title: "Variable ICE",
      type: "ice",
      strength: 4,
    };

    const enriched = enrichVisibleCard(card, {
      9121: detail(9121, null),
    });

    expect(enriched.printedStrength).toBeNull();
    expect(enriched.strengthModifier).toBeUndefined();
    expect(iceStrengthBadgeValue(enriched)).toBe(4);
    expect(strengthModifierBadgeValue(enriched)).toBeNull();
  });

  it("shows Clown's encounter reduction as a signed negative modifier", () => {
    const encounteredIce: VisibleCard = {
      instanceId: "encountered-ice",
      known: true,
      definitionId: 9124,
      title: "Numeric ICE",
      type: "ice",
      strength: 2,
    };

    const enriched = enrichVisibleCard(encounteredIce, {
      9124: detail(9124, 3),
    });

    expect(enriched.strengthModifier).toBe(-1);
    expect(strengthModifierBadgeValue(enriched)).toBe(-1);
    expect(signedStrengthModifier(-1)).toBe("−1");
  });

  it("keeps positive modifiers and omits a net modifier of zero", () => {
    const boostedIce = enrichVisibleCard(
      {
        instanceId: "boosted-ice",
        known: true,
        definitionId: 9124,
        title: "Numeric ICE",
        type: "ice",
        strength: 4,
      },
      { 9124: detail(9124, 3) },
    );
    const unchangedIce = enrichVisibleCard(
      {
        instanceId: "unchanged-ice",
        known: true,
        definitionId: 9124,
        title: "Numeric ICE",
        type: "ice",
        strength: 3,
      },
      { 9124: detail(9124, 3) },
    );

    expect(strengthModifierBadgeValue(boostedIce)).toBe(1);
    expect(signedStrengthModifier(1)).toBe("+1");
    expect(unchangedIce.strengthModifier).toBeUndefined();
    expect(
      strengthModifierBadgeValue({ ...unchangedIce, strengthModifier: 0 }),
    ).toBeNull();
  });

  it("does not expose strength badges for hidden ICE", () => {
    const hiddenIce = {
      instanceId: "ice-3",
      known: false,
      type: "ice" as const,
      strength: 6,
      strengthModifier: -1,
      printedStrength: null,
    };

    expect(iceStrengthBadgeValue(hiddenIce)).toBeNull();
    expect(strengthModifierBadgeValue(hiddenIce)).toBeNull();
    expect(
      strengthModifierBadgeValue(
        { ...hiddenIce, known: true },
        { forceCardBack: true },
      ),
    ).toBeNull();
  });

  it("renders the signed strength change and Ice Transmutation marker on visible ICE", () => {
    const ice: VisibleCard = {
      instanceId: "ice-4",
      known: true,
      title: "Wall",
      type: "ice",
      strength: 3,
      strengthModifier: -2,
      counterDisplays: [{
        id: "ice_mark_modifier",
        amount: 1,
        displayKind: "generic_counter",
        label: "Ice Transmutation",
        ariaLabel: "1 Ice Transmutation",
        counterType: "mark",
        usageHint: "status_marker",
      }],
    };
    const render = (faceDown: boolean) => renderToStaticMarkup(
      createElement(IntlProvider, {
        locale: "en",
        messages,
        timeZone: "UTC",
        children: createElement(CardView, {
          card: ice,
          displayMode: "text-card",
          ...(faceDown ? { forceCardBack: "corp" as const } : {}),
        }),
      }),
    );
    const shown = render(false);
    expect(shown).toContain('data-testid="strength-modifier-badge"');
    expect(shown).toContain("−2");
    expect(shown).toContain("Ice Transmutation");
    expect(render(true)).not.toContain('data-testid="strength-modifier-badge"');
    expect(render(true)).not.toContain("Ice Transmutation");
  });

  it("keeps duplicate-instance and temporary-return markers visible and keyboard-readable", () => {
    const cardSource = readFileSync(
      new URL("../features/cards/CardView.tsx", import.meta.url),
      "utf8",
    );
    const runnerBoardSource = readFileSync(
      new URL(
        "../features/game-board/ActiveRunnerZoneBoard.tsx",
        import.meta.url,
      ),
      "utf8",
    );
    const runOverlaySource = readFileSync(
      new URL("../features/game-board/RunTimelineOverlay.tsx", import.meta.url),
      "utf8",
    );
    const actionControlsSource = readFileSync(
      new URL("../features/actions/ActionControls.tsx", import.meta.url),
      "utf8",
    );

    const html = renderToStaticMarkup(createElement(IntlProvider, {
      locale: "en", messages, timeZone: "UTC", children: createElement(CardView, {
        card: { instanceId: "fixture-copy-2", known: true, title: "Fixture Program", type: "program", lifecycleMarkers: [{ kind: "temporary_return_to_grip", label: "Temporary", detail: "Returns to grip" }] },
        displayMode: "text-card", instanceMarker: "#2",
      }),
    }));
    const labels = markupAttributes(html, "span", "aria-label");
    expect(labels).toContain("Fixture Program #2: marker for this installed card instance");
    expect(labels).toContain("Temporary: Returns to grip");
    expect(markupAttributes(html, "span", "data-tooltip")).toContain("Temporary: Returns to grip");
    expect(cardSource).toContain("tabIndex={0}");
    expect(cardSource).toContain(
      "data-tooltip={`${marker.label}: ${marker.detail}`}",
    );
    expect(runnerBoardSource).toMatch(
      /instanceMarker=\{runnerRigCardInstanceMarker\(\s*runnerRig,\s*rigCard\.instanceId,?\s*\)\}/u,
    );
    expect(runOverlaySource).toContain(
      "const tooltipDetail = [subroutineTooltip, instanceDetail]",
    );
    expect(runOverlaySource).toContain(
      "{...(tooltipDetail ? { tooltipLabel: tooltipDetail } : {})}",
    );
    expect(actionControlsSource).toContain(
      "const tooltipText = actionTooltip ?? (tooltipEnabled ? label : undefined)",
    );
    expect(actionControlsSource).toContain("data-tooltip={tooltipText}");
  });
});

describe("card view model AI Boon run strength badge", () => {
  it("shows AI Boon's current run strength over its empty printed strength area", () => {
    const card: VisibleCard = {
      instanceId: "ai-boon-1",
      known: true,
      definitionId: 214,
      title: "AI Boon",
      type: "program",
      strength: 5,
    };
    const enriched = enrichVisibleCard(card, {
      214: {
        ...detail(214, null),
        side: "runner",
        type: "program",
        subtypes: ["icebreaker", "random"],
      },
    });

    expect(enriched.printedStrength).toBeNull();
    expect(aiBoonRunStrengthBadgeValue(enriched)).toBe(5);
    expect(aiBoonRunStrengthBadgeValue(enriched, { preview: true })).toBeNull();
  });

  it("hides the chip when AI Boon has no active run strength", () => {
    expect(
      aiBoonRunStrengthBadgeValue({
        instanceId: "ai-boon-2",
        known: true,
        definitionId: 214,
        title: "AI Boon",
        type: "program",
        printedStrength: null,
      }),
    ).toBeNull();
  });
});
