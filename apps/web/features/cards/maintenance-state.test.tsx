import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import type { Cost, LegalAction, Side, VisibleCard } from "@netgrid/shared";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CardView } from "./CardView";
import { CostChips } from "../actions/ActionControls";
import { actionCostChips } from "../../app/action-board-ui";
import type { CardDisplayMode } from "../settings/settings-model";

const locales = [
  {
    locale: "de",
    messages: de,
    state: "In Wartung",
    cost: "Quelle in Wartung",
  },
  {
    locale: "en",
    messages: en,
    state: "In maintenance",
    cost: "Source enters maintenance",
  },
  {
    locale: "fr",
    messages: fr,
    state: "En maintenance",
    cost: "Source en maintenance",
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
        expect(markup).toContain(`<span>${language.state}</span>`);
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
    expect(markup).toContain(`<span>${language.messages.Cards.tapped}</span>`);
    expect(markup).toContain(`<span>${language.state}</span>`);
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
    const badgeArea = markup.slice(
      markup.indexOf('class="cardBadgeFlow"'),
      markup.indexOf("</button>"),
    );
    expect(badgeArea).toContain(
      `<span>${language.messages.Cards.tapped}</span>`,
    );
    expect(badgeArea).toContain('data-testid="card-maintenance-badge"');
    expect(badgeArea).toContain('data-testid="stored-credits-badge"');
    const repaired = knownCard("runner");
    delete repaired.maintenance;
    expect(renderCard(repaired)).not.toContain(
      'data-testid="card-badge-layout"',
    );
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
    expect(markup).toContain('class="costCreditIcon"');
    expect(markup).toContain('class="costActionIcon"');
    expect(markup).not.toContain("maintenanceSourceCardId");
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
  expect(markup).toContain("Source enters maintenance");
  expect(markup).toContain('class="costCreditIcon"');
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
  ).toEqual([
    { kind: "maintenance", amount: 2, label: "2 sources enter maintenance" },
  ]);
});
