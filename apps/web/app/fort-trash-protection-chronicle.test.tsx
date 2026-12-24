import { accessibleCreditText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { authoredCardSpecByDefinitionId } from "../../../packages/cards/src/editor/index";
import {
  getPlayerView,
  getLegalActions,
  buildMatchPlayerOffer,
} from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { afterEach, expect, it, vi } from "vitest";
import * as registry from "../../../packages/engine/src/card-implementations/registry";
import { actionButtonLabel, actionCostChips } from "./action-board-ui";
import {
  prepareCentralTax,
  approachAccess,
  accessNext,
  apply,
  SOURCE,
  TARGET,
} from "../../../packages/engine/src/test-fixtures/central-trash-tax";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };
afterEach(() => vi.restoreAllMocks());
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    [2, 3].map((amount) => ({ locale, amount })),
  ),
)(
  "renders real prices, continuing and ending protection in $locale with amount $amount for both players",
  ({ locale, amount }) => {
    const sourceBaseCost =
      authoredCardSpecByDefinitionId(SOURCE)?.engine.characteristics.numeric
        .trashCost;
    const targetBaseCost =
      authoredCardSpecByDefinitionId(TARGET)?.engine.characteristics.numeric
        .trashCost;
    if (
      typeof sourceBaseCost !== "number" ||
      typeof targetBaseCost !== "number"
    )
      throw new Error(
        "Missing printed trash cost in central protection fixture",
      );
    const original = registry.cardImplementationForDefinitionId;
    const impl = original(1015)!;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) =>
        id === 1015
          ? {
              ...impl,
              modifiers: impl.modifiers!.map((m) =>
                m.kind === "trash_cost" ? { ...m, amount } : m,
              ),
            }
          : original(id),
    );
    const presentations = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const f = prepareCentralTax();
    let state = approachAccess(f.state, "hq");
    state = accessNext(state, f.sources[0]);
    const trash = getLegalActions(state, "runner").find(
      (a) => a.type === "trash_accessed_card",
    )!;
    const creditCost = (action: Pick<typeof trash, "costs">) => action.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0);
    expect(creditCost(trash)).toBe(sourceBaseCost + amount);
    const offered = buildMatchPlayerOffer(getPlayerView(state, "runner"));
    const numbered = offered.legalActions.find(
      (a) => a.type === "trash_accessed_card",
    )!;
    expect(typeof numbered.actionId).toBe("number");
    expect(creditCost(numbered)).toBe(sourceBaseCost + amount);
    expect(actionCostChips(numbered, locale)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "credit",
          amount: sourceBaseCost + amount,
        }),
      ]),
    );
    const label = actionButtonLabel(
      numbered,
      presentations,
      locale,
      offered.run?.accessedCard,
    );
    expect(label).toBe(
      actionButtonLabel(
        trash,
        presentations,
        locale,
        offered.run?.accessedCard,
      ),
    );
    expect(label).toBe(
      { de: "Mother Hen trashen", en: "Trash", fr: "Effacer" }[locale],
    );
    expect(JSON.stringify(offered)).not.toContain(
      "corpTrashProtectionQuoteJson",
    );
    const beforeSourceTrash = state.runner.credits;
    state = apply(state, "runner", (a) => a.type === "trash_accessed_card");
    expect(state.runner.credits).toBe(beforeSourceTrash - sourceBaseCost - amount);
    expect(state.corp.archives).toContain(f.sources[0]);
    state = accessNext(state);
    const beforeTargetTrash = state.runner.credits;
    const targetTrash = getLegalActions(state, "runner").find(a => a.type === "trash_accessed_card")!;
    expect(creditCost(targetTrash)).toBe(targetBaseCost + amount);
    state = apply(state, "runner", (a) => a.type === "trash_accessed_card");
    expect(state.runner.credits).toBe(beforeTargetTrash - targetBaseCost - amount);
    expect(state.corp.archives).toContain(f.target);
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(state, side).publicEvents.slice(
        f.initial.eventLog.length,
      );
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <ChroniclePanel
            events={events}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={presentations}
            displayMode="text-card"
            detailMode="simple"
            cardLanguage={locale}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const text = accessibleCreditText(html);
      expect(text).toContain(presentations[1015]!.title);
      expect(text).toContain(locale === "fr" ? "QG" : "HQ");
      expect(text).toContain(
        {
          de: `Trashkosten: ${sourceBaseCost + amount} Credits`,
          en: `Trash cost: ${sourceBaseCost + amount} credits`,
          fr: `Coût d’effacement : ${sourceBaseCost + amount} crédits`,
        }[locale],
      );
      expect(text).toContain(
        {
          de: `Trashkosten: ${targetBaseCost + amount} Credits`,
          en: `Trash cost: ${targetBaseCost + amount} credits`,
          fr: `Coût d’effacement : ${targetBaseCost + amount} crédits`,
        }[locale],
      );
      expect(text).toContain(
        {
          de: "bleiben bis zum Ende dieses Runs",
          en: "persists until this run ends",
          fr: "persiste jusqu’à la fin de ce run",
        }[locale],
      );
      expect(text).toContain(
        {
          de: "endet mit diesem Run",
          en: "ends with this run",
          fr: "prend fin avec ce run",
        }[locale],
      );
      expect(text).not.toMatch(
        /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
      );
    }
    const installEvent = getPlayerView(f.state, "runner").publicEvents.find(
      (e) => e.publicPayload.actionType === "install_card",
    );
    expect(JSON.stringify(installEvent)).not.toContain("Mother Hen");
    expect(JSON.stringify(installEvent)).not.toContain(f.target);
  },
);
