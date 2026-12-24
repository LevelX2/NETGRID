import { markupText } from "../test-utils/markup";
import { expect, it } from "vitest";
import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { renderToStaticMarkup } from "react-dom/server";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
  boardCardActionLabel,
} from "./action-board-ui";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import {
  fixture,
  runDamage,
  corpDamage,
  apply,
  choose,
  offer,
  prevent,
  packet,
} from "../../../tests/maintenance-window/fragment-catcher/fixture";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "renders real prevention, decline, overload and maintenance in %s for both sides",
  (locale) => {
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    for (const mode of ["run", "corp"] as const) {
      const f = fixture();
      const source = f.installed[733]![0]!;
      const opened = mode === "run" ? runDamage(f) : corpDamage(f);
      const threat = mode === "run" ? 3 : 4; // Data Darts / tagged Scorched Earth printed damage.
      expect(opened.imminentEvent?.payload.amount).toBe(threat);
      expect(opened.imminentEvent?.payload.damageType).toBe(mode === "run" ? "net" : "meat");
      expect(opened.eventModificationWindow?.candidates.some((candidate) => candidate.sourceRef.instanceId === source)).toBe(true);
      expect(opened.cardInstances[source]!.maintenance).not.toBe(true);
      for (const view of [
        getPlayerView(opened, "runner"),
        buildMatchPlayerOffer(getPlayerView(opened, "runner")),
      ]) {
        const choice = view.pendingChoice!;
        expect(choicePromptPresentationLabel(choice, locale)).not.toMatch(
          /missing|undefined/,
        );
        const labels = choice.options.map((o) =>
          choiceOptionPresentationLabel(choice, o, locale, cards, view),
        );
        expect(new Set(labels).size).toBe(3);
        expect(choice.options.filter((o) => o.metadata?.optionKind === "prevent_damage").map((o) => o.metadata?.amount).sort()).toEqual([1, 2]);
        for (const [index, label] of labels.entries()) {
          if (choice.options[index]!.metadata?.optionKind !== "prevent_damage") continue;
          expect(label).toContain(cards[733]!.title);
          expect(label).toMatch(/Überlast|Overload|Surcharge/);
          expect(label).not.toMatch(/0 Credit|0 credit|0 crédit/);
        }
      }
      const used = prevent(opened, source, 0, 2);
      const partial = prevent(opened, source, 0, 1);
      const declined = choose(opened, "pass");
      expect(used.runner.grip).toHaveLength(opened.runner.grip.length - (threat - 2));
      expect(partial.runner.grip).toHaveLength(opened.runner.grip.length - (threat - 1));
      expect(declined.runner.grip).toHaveLength(opened.runner.grip.length - threat);
      expect(used.cardInstances[source]!.maintenance).toBe(true);
      expect(partial.cardInstances[source]!.maintenance).toBe(true);
      expect(declined.cardInstances[source]!.maintenance).not.toBe(true);
      const repairFixture = fixture();
      const overloaded = prevent(
        packet(repairFixture.state, "net", 1).state,
        repairFixture.installed[733]![0]!,
        0,
        1,
      );
      const repairAction = offer(
        overloaded,
        "runner",
        (a) => a.type === "repair_card",
      );
      expect(
        boardCardActionLabel(
          getPlayerView(overloaded, "runner"),
          repairAction,
          cards,
          locale,
        ),
      ).toMatch(/Wartung|Maintenance|maintenance/);
      const repairSource = repairFixture.installed[733]![0]!;
      expect(overloaded.cardInstances[repairSource]!.maintenance).toBe(true);
      // The setup packet is synthetic; the subsequent HQ encounter is native.
      const secondThreat = runDamage({ ...repairFixture, state: structuredClone(overloaded) });
      expect(secondThreat.eventModificationWindow?.candidates.some((candidate) => candidate.sourceRef.instanceId === repairSource) ?? false).toBe(false);
      expect(secondThreat.pendingChoice).toBeUndefined();
      expect(secondThreat.runner.grip).toHaveLength(overloaded.runner.grip.length - 3);
      const repaired = apply(overloaded, repairAction);
      expect(repaired.cardInstances[repairSource]!.maintenance).not.toBe(true);
      expect(repaired.runner.credits).toBe(overloaded.runner.credits - 1);
      expect(repaired.runner.clicks).toBe(overloaded.runner.clicks - 1);
      const restoredThreat = runDamage({ ...repairFixture, state: structuredClone(repaired) });
      expect(restoredThreat.eventModificationWindow?.candidates.some((candidate) => candidate.sourceRef.instanceId === repairSource)).toBe(true);
      expect(restoredThreat.runner.grip).toHaveLength(repaired.runner.grip.length);
      for (const [kind, state] of [
        ["opened", opened],
        ["used", used],
        ["partial", partial],
        ["declined", declined],
        ["repaired", repaired],
      ] as const) {
        for (const side of ["runner", "corp"] as const) {
          const view = getPlayerView(state, side);
          const event = view.publicEvents.at(-1)!;
          const item = formatChronicleEvent(event, side, {
            translate,
            cardPresentationsById: cards,
          });
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={[event]}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={cards}
                displayMode="text-card"
                detailMode="simple"
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          expect(markupText(html)).toContain(cards[733]!.title);
          expect(item.title).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|eine Entscheidung beantwortet|missing|undefined/,
          );
          if (kind === "used" || kind === "partial") {
            expect(event.publicPayload).toMatchObject({
              enteredMaintenance: true,
              paidCredits: 0,
              preventedAmount: kind === "used" ? 2 : 1,
              damageType: mode === "run" ? "net" : "meat",
            });
            expect(html).toMatch(/überlast|overloaded|surcharge/);
            expect(html).toContain("Runner");
          }
          for (const id of [
            ...state.corp.hq,
            ...state.corp.rd,
            ...state.runner.grip,
          ])
            expect(JSON.stringify(event)).not.toContain('"' + id + '"');
        }
      }
      expect(getPlayerView(opened, "corp").pendingChoice).toBeUndefined();
    }
  },
);
