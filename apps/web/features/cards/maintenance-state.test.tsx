import { markupElementTexts, markupText } from "../../test-utils/markup";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import type { Cost, LegalAction, Side, VisibleCard } from "@netgrid/shared";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CardView } from "./CardView";
import { CostChips, OverflowAwareActionButton } from "../actions/ActionControls";
import { actionCostChips, boardCardActionLabel, runAwareActionButtonLabel } from "../../app/action-board-ui";
import { CardActionsPopover } from "./CardActionsPopover";
import { fixture } from "../../../../tests/maintenance-window/repair-reactive-group/fixture";
import type { CardDisplayMode } from "../settings/settings-model";

const locales = [
  {
    locale: "de",
    messages: de,
    state: "Überlastet",
    cost: "Quelle überlasten",
    maintain: "Wartung durchführen",
    crew: "Überlastung von zwei anderen Karten entfernen",
  },
  {
    locale: "en",
    messages: en,
    state: "Overloaded",
    cost: "Overload source",
    maintain: "Perform maintenance",
    crew: "Remove overload from two other cards",
  },
  {
    locale: "fr",
    messages: fr,
    state: "En surcharge",
    cost: "Surcharger la source",
    maintain: "Effectuer la maintenance",
    crew: "Retirer la surcharge de deux autres cartes",
  },
] as const;

function knownCard(side: Side): VisibleCard {
  return {
    instanceId: "installed-source",
    known: true,
    title: "Source",
    type: side === "runner" ? "hardware" : "upgrade",
    side,
    maintenance: true,
  };
}

function action(costs: Cost[]): LegalAction {
  return {
    actionId: "activate-source",
    side: "runner",
    source: "installed-source",
    type: "activated_card_ability",
    label: "Activate",
    timingPoint: "runner_action.main",
    costs,
    targetRequirements: [],
    visibility: "public",
    expiresAtStateVersion: 1,
  };
}

describe.each(locales)("maintenance presentation in $locale", (language) => {
  it("renders real normal and Pit Crew maintenance offers with distinct overload costs", () => {
    const current = fixture([677, 651, 660]);
    const source = current.installed[677]![0]!;
    const target = current.installed[651]![0]!;
    current.state.cardInstances[target]!.maintenance = true;
    const otherTarget = current.installed[660]![0]!;
    current.state.cardInstances[otherTarget]!.maintenance = true;
    const view = buildMatchPlayerOffer(getPlayerView(current.state, "runner"));
    const normal = view.legalActions.find((entry) =>
      entry.type === "repair_card" && entry.source === target);
    const crew = view.legalActions.find((entry) =>
      entry.type === "activated_card_ability" && entry.source === source &&
      entry.payload?.maintenanceRepairTargetId === target);
    if (!normal || !crew) throw Error("Missing native maintenance offers");
    const otherNormal = view.legalActions.find((entry) =>
      entry.type === "repair_card" && entry.source === otherTarget);
    if (!otherNormal) throw Error("Missing second native maintenance offer");
    const before = structuredClone(view);
    const renderMenu = (entry: typeof normal) => renderToStaticMarkup(
      <IntlProvider locale={language.locale} messages={language.messages} timeZone="UTC">
        <CardActionsPopover
          actions={[entry]}
          anchorRef={{ current: null }}
          disabled={false}
          actionLabelForAction={(action) => boardCardActionLabel(view, action, undefined, language.locale)}
          onAction={() => undefined}
        />
      </IntlProvider>,
    );
    expect(renderMenu(normal)).toContain(language.maintain);
    const normalList = runAwareActionButtonLabel(view, normal, undefined, language.locale);
    const otherList = runAwareActionButtonLabel(view, otherNormal, undefined, language.locale);
    expect(normalList).not.toBe(language.maintain);
    expect(normalList).not.toBe(otherList);
    expect(normalList).toContain(language.locale === "de" ? "Wartung:" : "Maintenance");
    const crewMarkup = renderMenu(crew);
    expect(crewMarkup).toContain(language.crew);
    expect(crewMarkup).toContain(language.cost);
    const crewCosts = actionCostChips(crew, language.locale).map((chip) => chip.label).join(" + ");
    expect(crewMarkup).toContain(`aria-description="${language.messages.Actions.controls.cost.replace("{cost}", crewCosts)}"`);
    expect(normal.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0)).toBe(2);
    expect(crew.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0)).toBe(2);
    expect(crew.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0)).toBe(1);
    expect(view).toEqual(before);
  });

  function renderCard(
    card: VisibleCard,
    options: {
      displayMode?: CardDisplayMode;
      preview?: boolean;
      forceCardBack?: Side;
      inactiveZone?: "heap" | "archives";
    } = {},
  ) {
    return renderToStaticMarkup(
      <IntlProvider
        locale={language.locale}
        messages={language.messages}
        timeZone="UTC"
      >
        <CardView card={card} displayMode="text-card" {...options} />
      </IntlProvider>,
    );
  }

  it.each(["runner", "corp"] as const)(
    "shows the current state on a known %s card",
    (side) => {
      for (const displayMode of [
        "text-card",
        "placeholder",
        "compact",
      ] as const) {
        const markup = renderCard(knownCard(side), { displayMode });
        expect(markup).toContain('data-testid="card-maintenance-badge"');
        expect(markupElementTexts(markup, "span", {name: "data-testid", value: "card-maintenance-badge"})).toEqual([expect.stringContaining(language.state)]);
        expect(markup).toContain(
          `aria-label="${language.messages.Cards.card} Source, ${language.state}"`,
        );
      }
    },
  );

  it("does not render a hidden, previewed, discarded, or repaired maintenance state", () => {
    const card = knownCard("corp");
    const repaired = { ...card };
    delete repaired.maintenance;
    for (const markup of [
      renderCard({ ...card, known: false }),
      renderCard(card, { forceCardBack: "corp" }),
      renderCard(card, { preview: true }),
      renderCard(card, { inactiveZone: "archives" }),
      renderCard(repaired),
    ]) {
      expect(markup).not.toContain("card-maintenance-badge");
      expect(markup).not.toContain(language.state);
    }
  });

  it("preserves a separate tapped status while showing maintenance", () => {
    const markup = renderCard({ ...knownCard("runner"), tapped: true });
    expect(markupText(markup)).toContain(language.messages.Cards.tapped);
    expect(markupElementTexts(markup, "span", {name: "data-testid", value: "card-maintenance-badge"})).toEqual([expect.stringContaining(language.state)]);
  });

  it("collects coexisting statuses and counters only on their own card", () => {
    const card = {
      ...knownCard("runner"),
      tapped: true,
      counterDisplays: [
        {
          id: "stored_credits",
          amount: 3,
          displayKind: "stored_credits" as const,
          label: "Credits",
          ariaLabel: "3 Credits",
        },
      ],
    };
    const markup = renderCard(card);
    expect(markupText(markup)).toContain(language.messages.Cards.tapped);
    expect(markupElementTexts(markup, "span", {name: "data-testid", value: "card-maintenance-badge"})).toEqual([expect.stringContaining(language.state)]);
    expect(markup).toContain('data-testid="stored-credits-badge"');
    const repaired = knownCard("runner");
    delete repaired.maintenance;
    expect(renderCard(repaired)).not.toContain('data-testid="card-maintenance-badge"');
    expect(renderCard(repaired)).not.toContain('data-testid="stored-credits-badge"');
  });

  it("shows source maintenance alongside the actual credit and action costs", () => {
    const current = action([
      { clicks: 1 },
      { credits: 2 },
      { maintenanceSourceCardId: "installed-source" },
    ]);
    expect(
      actionCostChips(current, language.locale).map((chip) => chip.kind),
    ).toEqual(["action", "credit", "maintenance"]);
    const markup = renderToStaticMarkup(
      <IntlProvider
        locale={language.locale}
        messages={language.messages}
        timeZone="UTC"
      >
        <CostChips action={current} />
      </IntlProvider>,
    );
    expect(markup).toContain('class="costChip maintenance"');
    expect(markup).toContain(language.cost);
    expect(markup).toContain('data-credit-amount="2"');
    expect(markup).toContain('class="costActionIcon"');
    const badge = markup.match(/<span class="costChip maintenance"[^>]*>([\s\S]*?)<\/span>/);
    expect(badge?.[0]).toContain(`aria-label="${language.cost}"`);
    expect(badge?.[0]).toContain("lucide-wrench");
    expect(
      markupElementTexts(markup, "span", {
        name: "class",
        value: "costChip maintenance",
      })[0],
    ).toBe("");
    expect(markup).not.toContain("maintenanceSourceCardId");
  });

  it.each([
    "button primary actionButton runActionButton",
    "button actionButton",
    "button actionButton cardActionButton",
  ])("explains the icon in the tooltip and accessible description on %s", (className) => {
    const current = action([{ credits: 2 }, { maintenanceSourceCardId: "installed-source" }]);
    const before = structuredClone(current);
    const markup = renderToStaticMarkup(
      <IntlProvider locale={language.locale} messages={language.messages} timeZone="UTC">
        <OverflowAwareActionButton
          action={current}
          className={className}
          label="Full action"
          displayLabel="Short action"
          tooltipLabel="Existing effect explanation"
        />
      </IntlProvider>,
    );
    const costDescription = language.messages.Actions.controls.cost.replace("{cost}", language.cost);
    expect(markup).toContain(`data-tooltip="Existing effect explanation. ${costDescription}"`);
    const allCosts = actionCostChips(current, language.locale).map((chip) => chip.label).join(" + ");
    const allCostDescription = language.messages.Actions.controls.cost.replace("{cost}", allCosts);
    expect(markup).toContain(`aria-description="${allCostDescription}"`);
    expect(markup).toContain('aria-label="Full action"');
    expect(markup).toContain('data-credit-amount="2"');
    expect(current).toEqual(before);
  });
});

it("keeps state costs visible when a choice overrides the monetary cost display", () => {
  const current = action([{ maintenanceSourceCardId: "installed-source" }]);
  const markup = renderToStaticMarkup(
    <IntlProvider locale="en" messages={en} timeZone="UTC">
      <CostChips
        action={current}
        displayCostChips={[{ kind: "credit", amount: 3, label: "3 credits" }]}
      />
    </IntlProvider>,
  );
  expect(markup).toContain("Overload source");
  expect(markup).toContain('data-credit-amount="3"');
});

it("reads maintenance costs only from the legal cost contract and counts each source once", () => {
  expect(actionCostChips(action([]))).toEqual([]);
  expect(
    actionCostChips(action([{ credits: 2 }])).map((chip) => chip.kind),
  ).toEqual(["credit"]);
  expect(
    actionCostChips(
      action([
        { maintenanceSourceCardId: "first" },
        { maintenanceSourceCardId: "first" },
        { maintenanceSourceCardId: "second" },
      ]),
      "en",
    ),
  ).toMatchObject([
    { kind: "maintenance", amount: 2, label: "Overload 2 sources" },
  ]);
});

it("shows the number of overloaded sources without restoring the long text badge", () => {
  const markup = renderToStaticMarkup(
    <IntlProvider locale="en" messages={en} timeZone="UTC">
      <OverflowAwareActionButton
        action={action([
          { maintenanceSourceCardId: "first" },
          { maintenanceSourceCardId: "first" },
          { maintenanceSourceCardId: "second" },
        ])}
        label="Activate"
      />
    </IntlProvider>,
  );
  expect(
    markupElementTexts(markup, "span", {
      name: "class",
      value: "costChip maintenance",
    })[0],
  ).toBe("2");
  expect(markup).toContain('data-tooltip="Activate. Cost: Overload 2 sources"');
});

it("keeps existing tooltips and cost badges for actions without overload costs", () => {
  const markup = renderToStaticMarkup(
    <IntlProvider locale="en" messages={en} timeZone="UTC">
      <OverflowAwareActionButton
        action={action([{ credits: 2 }])}
        label="Activate"
        tooltipLabel="Existing effect explanation"
      />
    </IntlProvider>,
  );
  expect(markup).toContain('data-tooltip="Existing effect explanation"');
  expect(markup).toContain('aria-description="Cost: 2 credits"');
  expect(markup).not.toContain('class="costChip maintenance"');
  expect(markup).toContain('data-credit-amount="2"');
});
