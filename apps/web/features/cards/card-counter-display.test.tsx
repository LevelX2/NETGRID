import { renderToStaticMarkup } from "react-dom/server";
import { publicInstallationOf } from "../../../../packages/engine/src/game/state/public-installation";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { markupElementTexts, markupAttributes } from "../../test-utils/markup";
import {
  CARD_DEFINITIONS_BY_ID,
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  DEMO_DECKS,
  type GameState,
  type Side,
  type VisibleCard,
} from "@netgrid/shared";
import {
  apply,
  installRunnerHardwareForTest,
  moveCorpCardToHq,
  putCorpIceOnServer,
  putCorpRootInRemote,
  scoreCorpAgendaForTest,
  toRunnerTurnFromCorpMain,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import de from "../../messages/de.json";
import { counterDisplayTooltipText } from "../../app/action-board-ui";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CardView } from "./CardView";
import { enrichVisibleCard } from "./card-view-model";

const messages = { de, en, fr };
const sides = ["corp", "runner"] as const;
const locales = ["de", "en", "fr"] as const;
function counterText(markup: string) {
  return markupElementTexts(markup, "span", { name: "data-testid", value: "counter-display-badge" });
}

function render(
  card: VisibleCard,
  locale: keyof typeof messages,
  options: {
    forceCardBack?: Side;
    preview?: boolean;
    displayMode?: "compact" | "text-card" | "placeholder";
  } = {},
) {
  return renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={messages[locale]}
      timeZone="UTC"
      onError={(error) => {
        throw error;
      }}
    >
      <CardView card={card} displayMode="text-card" {...options} />
    </IntlProvider>,
  );
}

function fixture() {
  const state = createGameAfterSetup({
    seed: "public-card-counters",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        ...[109, 107, 491, 404, 64, 646, 537].map((id) => ({
          id,
          quantity: 1,
        })),
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 202, quantity: 1 }],
    },
  });
  return apply(state, "corp", (action) => action.type === "mandatory_draw");
}

function freeRez(operation: 109 | 107) {
  const initial = fixture();
  const source = moveCorpCardToHq(initial, operation);
  const ice = putCorpIceOnServer(initial, "rd", 491);
  initial.corp.credits = operation === 109 ? 1 : 2;
  const state = apply(
    initial,
    "corp",
    (action) =>
      action.type === "play_operation" &&
      action.source === source &&
      action.payload?.targetCardId === ice &&
      (operation === 109 || action.payload.xValue === 2),
  );
  return { initial, state, ice };
}

function nextCorpTurn(state: GameState) {
  const runner = toRunnerTurnFromCorpMain(state);
  const corp = apply(runner, "runner", (action) => action.type === "end_turn");
  return apply(corp, "corp", (action) => action.type === "mandatory_draw");
}

function visibleIce(state: GameState, side: Side) {
  return getPlayerView(state, side).servers.find((s) => s.id === "rd")!.ice[0]!;
}

it("shows Rent-to-Own on the rezzed ICE through a missed payment and full repayment", () => {
  const start = freeRez(109);
  let state = start.state;
  for (const amount of [3, 4, 3, 2, 1, 0]) {
    const before = hashState(state);
    for (const side of sides) {
      const card = visibleIce(state, side);
      expect(card.instanceId).toBe(side === "corp" ? start.ice : publicInstallationOf(state, start.ice));
      expect(card.definitionId).toBe(491);
      expect(card.rezzed).toBe(true);
      const markers =
        card.counterDisplays?.filter((d) => d.counterType === "term") ?? [];
      expect(markers.map((d) => d.amount)).toEqual(amount ? [amount] : []);
      for (const locale of locales) {
        const markup = render(card, locale);
        if (amount === 0) {
          expect(markup).not.toContain("counter-display-badge");
          continue;
        }
        expect(counterText(markup)).toContain(`${amount} ${locale === "fr" ? "Terme" : "Term"}`);
        expect(markup).toContain(
          {
            de: `${amount} Term-Marker aus dem Mietkaufvertrag`,
            en: `Term counters: ${amount}. Rent-to-Own Contract`,
            fr: `Marqueurs Terme : ${amount}. Contrat de location-vente`,
          }[locale],
        );
        expect(markup).toContain(
          {
            de: "entfernt einen Marker",
            en: "removes one counter",
            fr: "retire un marqueur",
          }[locale],
        );
      }
    }
    expect(hashState(state)).toBe(before);
    if (amount === 0) break;
    if (state !== start.state) {
      while (state.corp.credits < 2)
        state = apply(state, "corp", (action) => action.type === "gain_credit");
    }
    state = nextCorpTurn(state);
  }
  const replay = replayEvents(
    start.initial,
    state.eventLog.slice(start.initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
});

it("counts down Emergency Rig until the ICE leaves play", () => {
  const start = freeRez(107);
  let state = start.state;
  for (const count of [2, 1]) {
    for (const side of sides) {
      const card = visibleIce(state, side);
      for (const locale of locales) {
        const markup = render(card, locale);
        expect(markup).toContain(
          {
            de: "Notverschaltung",
            en: "Emergency Rig",
            fr: "Montage de secours",
          }[locale],
        );
        expect(markup).toContain(
          {
            de: "wird das ICE getrasht",
            en: "Trash this ICE",
            fr: "Effacez cette glace",
          }[locale],
        );
      }
      for (const displayMode of [
        "text-card",
        "compact",
        "placeholder",
      ] as const) {
        expect(counterText(render(card, "de", { displayMode }))).toContain(`${count} Kludge`);
      }
    }
    state = nextCorpTurn(state);
  }
  expect(state.corp.archives).toContain(start.ice);
  for (const side of sides) expect(visibleIce(state, side)).toBeUndefined();
});

it("keeps Term and wear on their own ICE alongside its strength modifier", () => {
  const { state, ice } = freeRez(109);
  state.cardInstances[ice]!.counters!.strain = 1;
  const other = putCorpIceOnServer(state, "hq", 589);
  state.cardInstances[other]!.faceup = true;
  state.cardInstances[other]!.rezzed = true;
  for (const side of sides) {
    const view = getPlayerView(state, side);
    const second = view.servers.find((s) => s.id === "hq")!.ice[0]!;
    expect(render(second, "de")).not.toContain("Term-Marker");
    const card = visibleIce(state, side);
    const wall = CARD_DEFINITIONS_BY_ID[491]!;
    const displayed = enrichVisibleCard(
      card,
      {
        491: {
          catalogCardId: 491,
          title: wall.title,
          side: "corp",
          type: "ice",
          subtypes: wall.subtypes,
          text: card.rulesText ?? "",
          setId: "originalset-v1",
          setName: "Original Set",
          collectorNumber: "279",
          numeric: { strength: wall.strength },
        },
      },
      view,
    );
    for (const displayMode of [
      "text-card",
      "compact",
      "placeholder",
    ] as const) {
      const markup = render(displayed, "de", { displayMode });
      expect(counterText(markup)).toContain("3 Term");
      expect(markup).toContain('data-testid="strain-counter-badge"');
      expect(markup).toContain('data-testid="strength-modifier-badge"');
    }
  }
});

it("keeps ICE markers off previews, forced backs and unknown cards", () => {
  const { state, ice } = freeRez(109);
  const card = visibleIce(state, "runner");
  expect(render(card, "de", { preview: true })).not.toContain("Term-Marker");
  expect(render(card, "de", { forceCardBack: "corp" })).not.toContain(
    "Term-Marker",
  );
  state.cardInstances[ice]!.faceup = false;
  state.cardInstances[ice]!.rezzed = false;
  const hidden = visibleIce(state, "runner");
  expect(hidden.known).toBe(false);
  expect(hidden.counterDisplays).toBeUndefined();
  expect(hidden.counters).toBeUndefined();
});

it.each([
  [
    404,
    "boon",
    ["Bonus", "Boon", "Aubaine"],
    "Konzernbonus",
    "Corporate Boon",
    "Aubaine pour la Corpo",
  ],
  [
    64,
    "pdca",
    ["PDCA", "PDCA", "PDCA"],
    "Bitte niemanden würgen",
    "Please Don’t Choke Anyone",
    "Prière de n’étrangler personne",
  ],
  [
    646,
    "rebuild",
    ["Wiederaufbau", "Rebuild", "Reconstruction"],
    "Aus den Resten",
    "From the Wreckage",
    "Pions Reconstruction",
  ],
  [
    202,
    "drip",
    ["Drip", "Drip", "Drip"],
    "Lucidrine-Tropfinfusion",
    "Lucidrine™ Drip Feed",
    "Perfusion de Lucidrine™",
  ],
] as const)(
  "shows and clears counters on card %i in the score area or rig",
  (id, type, labels, germanTitle, originalTitle, frenchTooltip) => {
    const state = fixture();
    const target =
      type === "drip"
        ? installRunnerHardwareForTest(state, id)
        : scoreCorpAgendaForTest(state, id);
    for (const amount of [2, 1, 0]) {
      state.cardInstances[target]!.counters = { [type]: amount };
      for (const side of sides) {
        const view = getPlayerView(state, side);
        const corp = side === "corp" ? view.own : view.opponent;
        const runner = side === "runner" ? view.own : view.opponent;
        const owner = type === "drip" ? "runner" : "corp";
        const scoreIndex = state.corp.scoreArea.indexOf(target);
        if (type !== "drip") expect(scoreIndex).toBeGreaterThanOrEqual(0);
        const ref = side === owner
          ? target
          : type === "drip"
            ? publicInstallationOf(state, target)
            : `corp-score-${scoreIndex + 1}`;
        const card = (type === "drip" ? runner.rig! : corp.scoreArea).find(
          (c) => c.instanceId === ref,
        )!;
        expect(card).toMatchObject({ known: true, definitionId: id });
        if (side !== owner) expect(ref).not.toBe(target);
        locales.forEach((locale, index) => {
          const markup = render(card, locale);
          if (amount) {
            expect(counterText(markup)).toContain(`${amount} ${labels[index]}`);
            const display = card.counterDisplays!.find(
              (d) => d.counterType === type,
            )!;
            const tooltip = counterDisplayTooltipText(display, locale);
            expect(tooltip).toContain(
              { de: germanTitle, en: originalTitle, fr: frenchTooltip }[locale],
            );
            expect(markupAttributes(markup, "span", "aria-label")).toContain(tooltip);
          } else expect(markup).not.toContain("counter-display-badge");
        });
      }
    }
  },
);

it("shows Hacker Tracker credits only once and only on a visible card face", () => {
  const state = fixture();
  const id = putCorpRootInRemote(state, 537);
  const asset = state.cardInstances[id]!;
  asset.counters = { bit: 2 };
  const root = (side: Side) =>
    getPlayerView(state, side).servers.find((s) => s.id === "r1")!.root[0]!;
  expect(root("runner").counterDisplays).toBeUndefined();
  asset.faceup = true;
  asset.rezzed = true;
  for (const side of sides) {
    const card = root(side);
    expect(card.counterDisplays).toMatchObject([
      { amount: 2, displayKind: "restricted_pool", counterType: "bit" },
    ]);
    expect(render(card, "de")).toContain(
      'data-testid="restricted-credit-badge"',
    );
    for (const locale of locales) {
      const markup = render(card, locale);
      expect(markupAttributes(markup, "span", "data-testid").filter(value => value === "restricted-credit-badge")).toHaveLength(1);
      expect(markup).toContain(
        {
          de: "Hacker-Ortungszentrale: 2. Nach jedem Trace-Versuch",
          en: "Hacker Tracker Central gains one after each trace attempt",
          fr: "Centrale de traque des pirates gagne un crédit après chaque tentative",
        }[locale],
      );
      const otherPool = { ...card.counterDisplays![0]!, id: "restricted_pool" };
      expect(counterDisplayTooltipText(otherPool, locale)).not.toMatch(
        /Hacker Tracker|Hacker-Ortungszentrale/,
      );
    }
  }
});
