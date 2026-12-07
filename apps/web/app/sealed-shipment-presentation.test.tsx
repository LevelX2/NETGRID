import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  CARD,
  access,
  draw,
  fixture,
} from "../../../tests/maintenance-window/sealed-shipment/fixture";
import {
  apply,
  applyChoice,
  installRunnerProgramForTest,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { accessibleCreditMarkup } from "../test-utils/credit-markup";
import {
  boardCardActionLabel,
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "renders native payment, decline, damage, self-trash and draw in %s from both sides",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const pending = access(fixture().state);
    const own = fixture({ rezzed: true, runnerTurn: false, credits: 0 });
    const guarded = fixture();
    installRunnerProgramForTest(guarded.state, 240);
    const preventing = applyChoice(access(guarded.state), "corp", "pay");
    const preventTwo = getPlayerView(
      preventing,
      "runner",
    ).pendingChoice!.options.find((option) => option.value === 2)!;
    const prevented = applyChoice(preventing, "runner", preventTwo.id);
    const paid = applyChoice(pending, "corp", "pay");
    const empty = fixture({ rezzed: true, runnerTurn: false });
    for (const id of empty.state.corp.rd.splice(0)) {
      empty.state.corp.archives.push(id);
      empty.state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
      empty.state.cardInstances[id]!.faceup = true;
    }
    for (const [mode, state] of [
      ["opened", pending],
      ["unaffordable", access(fixture({ credits: 1 }).state)],
      ["paid", paid],
      ["preventing", preventing],
      ["prevented", prevented],
      [
        "trashed",
        apply(
          paid,
          "runner",
          (action) => action.type === "trash_accessed_card",
        ),
      ],
      ["empty", draw(empty.state, empty.source)],
      ["declined", applyChoice(pending, "corp", "decline")],
      ["draw", draw(own.state, own.source)],
    ] as const) {
      for (const side of ["corp", "runner"] as const) {
        const events = getPlayerView(state, side).publicEvents.slice(-1);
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
              cardLanguage="en"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const text = accessibleCreditMarkup(html).replace(/<[^>]*>/g, "");
        expect(text).toContain(presentations[CARD]!.title);
        if (["opened", "unaffordable", "paid", "preventing"].includes(mode)) {
          expect(html).toMatch(/data-credit-amount="2"[^>]*><svg/);
          expect(html).toContain(
            `aria-label="${{ de: "2 Credits", en: "2 credits", fr: "2 crédits" }[locale]}"`,
          );
        }
        expect(text).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved|undefined/,
        );
        if (mode === "opened") {
          expect(text).toMatch(/2.*(Credit|credit|crédit)/);
          expect(text).toMatch(/entscheid|decid|décid/);
        }
        if (mode === "unaffordable") {
          expect(text).toMatch(/2.*(Credit|credit|crédit)/);
          expect(text).toMatch(
            /Kein Zugriffseffekt|No access effect|Aucun effet/,
          );
        }
        if (mode === "paid") {
          expect(text).toMatch(/2.*(Credit|credit|crédit)/);
          expect(text).toMatch(/3.*(Netz|net|réseau)/i);
        }
        if (mode === "preventing") {
          expect(text).toMatch(/2.*(Credit|credit|crédit)/);
          expect(text).not.toMatch(/3.*(erlitten|suffered|subi)/i);
        }
        if (mode === "prevented") {
          expect(text).toMatch(/1.*(Netz|net|réseau)/i);
          expect(text).toMatch(/2.*verhindert|prevented 2|2 dégâts évités/i);
        }
        if (mode === "trashed" || mode === "empty")
          expect(text).toMatch(/getrasht|trashed|effacé/);
        if (mode === "empty") {
          expect(text).toMatch(/0 (Karten|cards|carte)/);
          expect(text).not.toMatch(/3 (Karten|cards|cartes)/);
        }
        if (mode === "declined")
          expect(text).toMatch(/verzicht|declin|renonc|refusé/i);
        if (mode === "draw") {
          expect(text).toMatch(/3 (Karten|cards|cartes)/);
          expect(text).toMatch(/getrasht|trashed|effacé/);
        }
        for (const id of [...state.corp.hq, ...state.corp.rd]) {
          expect(JSON.stringify(events)).not.toContain('"' + id + '"');
        }
      }
    }
    for (const numbered of [false, true]) {
      const native = getPlayerView(pending, "corp");
      const view = numbered ? buildMatchPlayerOffer(native) : native;
      const choice = view.pendingChoice!;
      const prompt = choicePromptPresentationLabel(choice, locale);
      expect(prompt).toMatch(/Zugriff|access|accès/i);
      const labels = choice.options.map((option) =>
        choiceOptionPresentationLabel(choice, option, locale, presentations),
      );
      expect(labels[0]).toMatch(/2.*(Credit|credit|crédit)/);
      expect(labels[1]).toMatch(/Ablehnen|Decline|Refuser/);
      const ownNative = getPlayerView(own.state, "corp");
      const ownView = numbered ? buildMatchPlayerOffer(ownNative) : ownNative;
      const action = ownView.legalActions.find(
        (a) => a.type === "activated_card_ability" && a.source === own.source,
      )!;
      const label = boardCardActionLabel(
        ownView,
        action,
        presentations,
        locale,
      );
      expect(label).toMatch(/3/);
      expect(label).toMatch(/zieh|draw|pioche/i);
      expect(label).not.toContain(presentations[CARD]!.title);
    }
  },
);
