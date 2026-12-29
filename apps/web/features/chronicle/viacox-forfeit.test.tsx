import { listPublicCardViews } from "@netgrid/cards/server";
import { createGameAfterSetup, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  applyChoice,
  applyChoices,
  installRunnerProgramCopyForTest,
  moveRunnerCardToGrip,
  installRunnerResourceForTest,
  MECHANIC_SMOKE_DECKS,
  toRunnerTurn,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { accessibleCreditText } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };

function checkLastEntry(
  after: ReturnType<typeof toRunnerTurn>,
  check: (text: string, locale: keyof typeof messages, title: (id: number) => string) => void,
) {
  for (const locale of ["de", "en", "fr"] as const) {
    const catalog = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { ...card, title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(after, side).publicEvents.slice(-1);
      const markup = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages[locale]} timeZone="Europe/Berlin">
          <ChroniclePanel
            events={events}
            side={side}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale}
            cardDetailsById={{}}
            cardPresentationsById={catalog}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const text = accessibleCreditText(markup);
      expect(text).not.toContain("installActionGrant");
      check(text, locale, (id) => catalog[id]!.title);
    }
  }
}

it("shows the single forfeited Viacox click to both seats when drawing is impossible", () => {
  const { runner, corp } = MECHANIC_SMOKE_DECKS.globalModifiers;
  const state = createGameAfterSetup({
    seed: "viacox-forfeit-2",
    runnerDeck: { ...runner, cards: [{ id: 189, quantity: 1 }, ...runner.cards] },
    corpDeck: corp,
  });
  installRunnerResourceForTest(state, 189);
  for (const id of state.runner.stack.splice(0)) {
    const card = state.cardInstances[id]!;
    card.zone = { side: "runner", zone: "heap" };
    card.faceup = true;
    state.runner.heap.push(id);
  }
  const before = toRunnerTurn(state);
  expect(before.actionEconomy?.grants?.[0]?.dieRoll).toBe(1);
  const after = apply(
    before,
    "runner",
    (a) => a.payload?.actionEconomyAbility === "forced_action_not_possible",
  );
  expect(after.runner.clicks).toBe(4);

  checkLastEntry(after, (text, locale, title) => {
    expect(text).toContain(title(189));
    expect(text).toMatch({
      de: /1 Aktion verloren/i,
      en: /lost 1 action/i,
      fr: /1 action perdue/i,
    }[locale]);
  });
});

function forcedInstall(program: 233 | 234) {
  const { runner, corp } = MECHANIC_SMOKE_DECKS.globalModifiers;
  const state = createGameAfterSetup({
    seed: "viacox-install-15",
    runnerDeck: {
      ...runner,
      cards: [
        { id: 189, quantity: 1 },
        { id: 191, quantity: 1 },
        { id: 233, quantity: 1 },
        { id: 234, quantity: 1 },
        ...runner.cards,
      ],
    },
    corpDeck: corp,
  });
  installRunnerResourceForTest(state, 189);
  for (const id of state.runner.grip.splice(0)) {
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    state.runner.stack.push(id);
  }
  moveRunnerCardToGrip(state, program);
  const before = toRunnerTurn(state);
  expect(before.actionEconomy?.grants?.[0]?.dieRoll).toBe(6);
  return before;
}

it("shows Viacox memory selection, cancellation and actual replacement in both views", () => {
  const before = forcedInstall(234);
  before.runner.credits = 20;
  const trash = installRunnerProgramCopyForTest(before, 591);
  for (const id of [591, 597, 597]) installRunnerProgramCopyForTest(before, id);
  const install = (state: typeof before) =>
    apply(state, "runner", (a) => a.type === "install_card");
  const pending = install(before);
  const cancelled = applyChoices(pending, "runner", []);
  const retry = install(cancelled);
  const option = retry.pendingChoice!.options.find((o) => o.value === trash)!;
  const installed = applyChoice(retry, "runner", option.id);

  checkLastEntry(pending, (text, locale, title) => {
    expect(text).toContain(title(234));
    expect(text).toMatch({ de: /MU freigemacht/, en: /MU must be freed/, fr: /UM doivent/ }[locale]);
  });
  checkLastEntry(cancelled, (text, locale, title) => {
    expect(text).toContain(title(234));
    expect(text).toMatch({ de: /abgebrochen/, en: /cancelled/, fr: /annulée/ }[locale]);
  });
  checkLastEntry(installed, (text, locale, title) => {
    expect(text).toContain(title(234));
    expect(text).toContain(title(591));
    expect(text).toMatch({ de: /im Rig installiert/, en: /in the rig/, fr: /dans la station/ }[locale]);
  });
});

it("shows Viacox bank support before the paid installation in both views", () => {
  const before = forcedInstall(233);
  const bank = installRunnerResourceForTest(before, 191);
  Object.assign(before.cardInstances[bank]!, { faceup: false, rezzed: false, tapped: false });
  before.runner.credits = 5;
  const pending = apply(before, "runner", (a) => a.type === "install_card");
  const funded = apply(pending, "runner", (a) => a.payload?.cardId === bank);
  const installed = apply(funded, "runner", (a) => a.type === "install_card");
  checkLastEntry(pending, (text, locale, title) => {
    expect(text).toContain(title(233));
    expect(text).toMatch({
      de: /Zahlung steht noch aus/,
      en: /payment is pending/,
      fr: /paiement en attente/,
    }[locale]);
    expect(text).not.toMatch(/installiert|installed|installé/i);
  });
  checkLastEntry(funded, (text, _locale, title) => {
    expect(text).toContain(title(191));
    expect(text).toContain("4");
  });
  checkLastEntry(installed, (text, locale, title) => {
    expect(text).toContain(title(233));
    expect(text).toMatch({ de: /installiert/, en: /installed/, fr: /installé/ }[locale]);
    expect(text).toMatch(/6 (?:credits|crédits)/i);
  });
});
