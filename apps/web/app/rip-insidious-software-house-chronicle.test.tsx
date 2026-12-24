import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  softwareHouseTranscript,
  softwareHouse,
} from "../../../tests/cards/insidious-software-house/fixture";
import {
  apply,
  cardCounterAmount,
  toCorpTurnFromRunnerMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { choicePromptPresentationLabel } from "./action-board/choice-prompt";
import { choiceOptionPresentationLabel } from "./action-board/choice-option";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Das soeben installierte Programm markieren"],
  ["en", en, "Mark the newly installed program"],
  ["fr", fr, "Marquer le programme qui vient d’être installé"],
] as const)(
  "shows the exact software payment and trash in the %s choice and chronicle",
  (locale, messages, prompt) => {
    const f = softwareHouseTranscript();
    const t = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
    });
    const targetDefinitionId = f.offer.cardInstances[f.second]!.definitionId;
    expect(f.offer.pendingChoice?.sourceCardInstanceId).toBe(f.houses[0]);
    expect(f.marked.corp.credits).toBe(f.offer.corp.credits - 2);
    expect(f.marked.corp.clicks).toBe(f.offer.corp.clicks);
    expect(cardCounterAmount(f.marked, f.second, "software")).toBe(1);
    expect(cardCounterAmount(f.marked, f.installed, "software")).toBe(0);
    const catalog = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const corpView = getPlayerView(f.offer, "corp");
    const choice = corpView.pendingChoice!;
    expect(choicePromptPresentationLabel(choice, locale, catalog)).toContain(
      prompt,
    );
    const markOption = choice.options.find((row) => row.id === "mark")!;
    expect(markOption.metadata).toMatchObject({
      targetDefinitionId,
      creditCost: 2,
    });
    expect(
      choiceOptionPresentationLabel(
        choice,
        markOption,
        locale,
        catalog,
        corpView,
      ),
    ).toMatch(/2.*Icepick/);
    const corp = toCorpTurnFromRunnerMain(f.marked);
    corp.runner.tags = 1;
    const trash = getLegalActions(corp, "corp").find(
      (a) =>
        a.payload?.corpAbility === "trash_software_marked_program" &&
        a.payload.targetCardId === f.second,
    )!;
    expect(trash.source).toBe(f.houses[0]);
    expect(trash.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(2);
    expect(trash.costs.reduce((sum, c) => sum + (c.clicks ?? 0), 0)).toBe(1);
    const end = apply(corp, "corp", (a) => a.actionId === trash.actionId);
    expect(end.corp.credits).toBe(corp.corp.credits - 2);
    expect(end.corp.clicks).toBe(corp.corp.clicks - 1);
    expect(end.runner.heap).toContain(f.second);
    expect(end.runner.rig.programs).not.toContain(f.second);
    expect(end.runner.rig.programs).toContain(f.installed);
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(end, side).publicEvents.filter((e) =>
        e.publicPayload.resolvedEffects?.some((effect) =>
          effect.reason?.includes("software_marker"),
        ),
      );
      const effects = events.flatMap(
        (e) => e.publicPayload.resolvedEffects ?? [],
      );
      const marker = effects.filter(
        (e) => e.reason === "corp_program_software_marker_paid",
      );
      const trashed = effects.filter(
        (e) => e.reason === "corp_software_marker_trash_resolved",
      );
      expect(marker).toHaveLength(1);
      expect(marker[0]).toMatchObject({
        side: "corp",
        sourceDefinitionId: softwareHouse,
        targetCardDefinitionId: targetDefinitionId,
        paidCredits: 2,
        amount: 1,
      });
      expect(trashed).toHaveLength(1);
      expect(trashed[0]).toMatchObject({
        side: "corp",
        sourceDefinitionId: softwareHouse,
        targetCardDefinitionId: targetDefinitionId,
        paidCredits: 2,
        amount: 1,
        cardsTrashed: 1,
      });
      const markup = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={events}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={catalog}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const source = catalog[softwareHouse]!.title;
      const target = catalog[targetDefinitionId]!.title;
      const text = accessibleCreditText(markup);
      expect(text).toContain(
        t("softwareMarkerPaid", {
          source,
          target,
          credits: 2,
          total: 1,
        }).replace(/\.$/u, ""),
      );
      expect(text).toContain(
        t("softwareMarkerTrashResolved", {
          source,
          target,
          credits: 2,
          clicks: 1,
        }).replace(/\.$/u, ""),
      );
      expect(text).not.toContain(f.second);
    }
  },
);
