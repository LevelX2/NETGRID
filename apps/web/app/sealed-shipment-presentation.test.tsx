import { accessibleCreditText } from "../test-utils/markup";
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
import { deriveDamageImpactCues } from "./action-cues";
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
    const initial = fixture();
    const pending = access(initial.state);
    const own = fixture({ rezzed: true, runnerTurn: false, credits: 0 });
    const guarded = fixture();
    installRunnerProgramForTest(guarded.state, 240);
    const preventing = applyChoice(access(guarded.state), "corp", "pay");
    const preventTwo = getPlayerView(
      preventing,
      "runner",
    ).pendingChoice!.options.find((option) => option.value === 2)!;
    const prevented = applyChoice(preventing, "runner", preventTwo.id);
    const unprevented = applyChoice(preventing, "runner", "pass");
    for (const [state, amount] of [[prevented, 1], [unprevented, 3]] as const) {
      for (const side of ["runner", "corp"] as const) {
        const playerView = getPlayerView(state, side);
        const event = playerView.publicEvents.at(-1)!;
        expect(event.publicPayload.eventModificationCauseDefinitionId).toBe(CARD);
        expect(deriveDamageImpactCues({
          viewerSide: side, playerView, events: [event],
          contextByEventId: { [event.eventId]: { cardPresentationsById: presentations } },
        })).toMatchObject([{
          sourceDefinitionId: CARD, sourceLabel: presentations[CARD]!.title, amount,
        }]);
      }
    }
    const paid = applyChoice(pending, "corp", "pay");
    const declined = applyChoice(pending, "corp", "decline");
    const drawn = draw(own.state, own.source);
    expect(pending.corp.credits).toBe(initial.state.corp.credits);
    expect(paid.corp.credits).toBe(pending.corp.credits - 2);
    expect(paid.runner.grip).toHaveLength(pending.runner.grip.length - 3);
    expect(preventing.corp.credits).toBe(guarded.state.corp.credits - 2);
    expect(preventing.runner.grip).toHaveLength(guarded.state.runner.grip.length);
    expect(prevented.corp.credits).toBe(preventing.corp.credits);
    expect(prevented.runner.grip).toHaveLength(preventing.runner.grip.length - 1);
    expect(declined.corp.credits).toBe(pending.corp.credits);
    expect(declined.runner.grip).toEqual(pending.runner.grip);
    expect(drawn.corp.hq.slice(own.state.corp.hq.length)).toEqual(own.state.corp.rd.slice(0, 3));
    expect(drawn.corp.archives).toContain(own.source);
    expect(drawn.corp.clicks).toBe(own.state.corp.clicks - 1);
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
      ["declined", declined],
      ["draw", drawn],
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
        const text = accessibleCreditText(html);
        expect(text).toContain(presentations[CARD]!.title);
        if (["opened", "unaffordable", "paid", "preventing"].includes(mode)) {
          expect(text).toContain({ de: "2 Credits", en: "2 credits", fr: "2 crédits" }[locale]);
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
