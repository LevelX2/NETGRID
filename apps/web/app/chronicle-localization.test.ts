import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { createTranslator } from "use-intl/core";
import { chronicleRunGroupFromEvent } from "../features/chronicle/model/grouping";
import { poolPump } from "../test-utils/chronicle-pump";
import { describe, expect, it } from "vitest";
import type { PublicGameEvent } from "@netgrid/shared";

import deMessages from "../messages/de.json";
import enMessages from "../messages/en.json";
import frMessages from "../messages/fr.json";
import type { AppLocale } from "../i18n/locale";
import {
  chronicleAccessOutcomePlan,
  formatChronicleEffectItems,
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import { coalesceAiPumpPresentationEvents } from "./ai-pump-presentation";

const messagesByLocale = { de: deMessages, en: enMessages, fr: frMessages };

const translate = (locale: AppLocale): ChronicleTranslate =>
  createTranslator({
    locale,
    messages: messagesByLocale[locale],
    namespace: "Chronicle",
  }) as unknown as ChronicleTranslate;

function event(
  actionType: string,
  payload: Record<string, unknown> = {},
): PublicGameEvent {
  return {
    eventId: 1,
    type: actionType,
    stateVersionBefore: 3,
    stateVersionAfter: 4,
    publicPayload: { actor: "runner", actionType, ...payload },
  };
}

describe("semantic chronicle localization", () => {
  it.each(["de", "en", "fr"] as const)(
    "reports scoring before the HQ choice and its result only after confirmation in %s",
    (locale) => {
      const t = translate(locale);
      const context = {
        translate: t,
        cardPresentationsById: { 406: { title: "Corporate Downsizing" } },
      };
      const scored = event("score_agenda", {
        actor: "corp",
        cardDefinitionId: 406,
        agendaPoints: 2,
        hiddenZoneBarrier: true,
        hiddenZoneAction: "scored_agenda_hq_agenda_shuffle_credits_choice",
      });
      const scoredItem = formatChronicleEvent(scored, "corp", context);
      expect(scoredItem.title).toBe(
        [
          t("event.agendaScored", {
            subject: t("actor.you"),
            card: "Corporate Downsizing",
          }),
          t("details.agendaPoints", { amount: 2 }),
        ].join(" "),
      );
      expect(scoredItem.title).not.toMatch(/unbekannt|unknown|inconnu/);

      for (const count of [0, 2]) {
        const resolved = event("resolve_choice", {
          actor: "corp",
          sourceDefinitionId: 406,
          hiddenZoneBarrier: true,
          hiddenZoneAction: "scored_agenda_hq_agenda_shuffle_credits",
          shownCount: count,
          shuffledIntoRndCount: count,
          combinedAgendaPoints: count * 2,
          gainedCredits: count * 4,
        });
        const item = formatChronicleEvent(resolved, "corp", context);
        expect(item.title).toContain(String(count * 4));
        expect(item.title).toContain(locale === "de" ? "F&E" : "R&D");
        expect(item.title).not.toBe(scoredItem.title);
        expect(item.title).not.toMatch(/unbekannt|unknown|inconnu/);
        expect(withChroniclePresentationForTest(resolved, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
      }
    },
  );

  it.each([
    ["de", "ICE 2", "würfelt 1", "Run beendet"],
    ["en", "ICE 2", "rolls 1", "run ended"],
    ["fr", "GLACE 2", "obtient 1", "piratage terminé"],
  ] as const)(
    "keeps the Rio run ending visible beside the resolved subroutine in %s",
    (locale, position, roll, result) => {
      const rio = event("continue_run", {
        abilityId: "rio_de_janeiro_passed_ice",
        sourceDefinitionId: 579,
        aiReasonCode: "plan_first.runner.convert_run_window",
        encounterContinue: true,
        serverLabel: "R&D",
        passedIcePosition: 2,
        passedIceDefinitionId: 434,
        amounts: { randomRoll: 1 },
        result: "ended",
        rioRunEnded: true,
        resolvedEffects: [
          {
            effectId: 0,
            kind: "resolve_subroutine",
            visibility: "public",
            sourceDefinitionId: 434,
            subroutineIndex: 0,
            subroutineType: "set_run_encounter_tax",
            amount: 2,
          },
        ],
      });
      const t = translate(locale);
      const cards = {
        434: { title: "Ball and Chain" },
        579: { title: "Rio de Janeiro City Grid" },
      };
      expect(withChroniclePresentationForTest(rio, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
      const item = formatChronicleEvent(rio, "corp", {
        translate: t,
        cardPresentationsById: cards,
      });
      expect(item).toMatchObject({ category: "run", importance: "critical" });
      for (const fragment of [
        position,
        "Ball and Chain",
        locale === "de" ? "F&E" : "R&D",
        locale === "fr"
          ? "Réseau urbain de Rio de Janeiro"
          : "Rio de Janeiro City Grid",
        roll,
        result,
      ])
        expect(item.title).toContain(fragment);
      expect(withChroniclePresentationForTest(rio, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", cards, t)).toHaveLength(1);
    },
  );

  it.each(["de", "en", "fr"] as const)(
    "shows a run start once when its choice already shows the same start in %s",
    (locale) => {
      const t = translate(locale);
      const result = event("resolve_choice", {
        sourceDefinitionId: 323,
        autoPassChosenIce: true,
        chosenIcePosition: 0,
        serverId: "rd",
        resolvedEffects: [
          {
            effectId: 1, runId: 1, kind: "start_run", visibility: "public", side: "runner", serverId: "hq",
          },
          {
            effectId: 2, runId: 2, kind: "start_run", visibility: "public", side: "runner", serverId: "rd",
          },
          {
            effectId: 3, runId: 4, kind: "counter_change", visibility: "public", side: "runner",
            reason: "cyber_psychosis_run_die", serverId: "hq", attackedServerId: "rd",
            sourceDefinitionId: 1308, sourceTitle: "Cyber-Psychosis", dieRoll: 2,
          },
          {
            effectId: 4, runId: 4, kind: "start_run", visibility: "public", side: "runner", serverId: "rd",
          },
        ],
      });
      const choiceItem = formatChronicleEvent(result, "corp", { translate: t });
      expect(choiceItem.title).toContain(t("server.hq"));
      expect(choiceItem.title).toContain(t("server.rd"));
      expect(choiceItem.title).toContain("Cyber-Psychosis");
      expect(choiceItem.description ?? "").toBe("");
      expect(chronicleRunGroupFromEvent(result)?.serverId).toBe("rd");
      expect(choiceItem.title).toContain(
        locale === "fr" ? "Ingénierie sociale" : "Social Engineering",
      );
      const effects = withChroniclePresentationForTest(result, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", undefined, t);
      expect(effects).toHaveLength(2);
      expect(effects[0]).toMatchObject({ category: "run" });
      expect(effects[0]!.title).toContain(locale === "fr" ? "QG" : "HQ");
      expect(effects[0]!.cardTitle).toBeUndefined();
      expect(effects[1]!.id).toBe(result.eventId + ":effect:2");
      expect(effects[1]!.title).toContain(t("server.rd"));
      const grouped = withChroniclePresentationForTest(result, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", undefined, t, { runGroupServerId: "rd" });
      expect(grouped[0]!.title).toContain(t("server.hq"));
      expect(grouped[1]!.title).not.toContain(t("server.rd"));
    },
  );

  it.each(["de", "en", "fr"] as const)(
    "keeps another run's die separate from the required start in %s",
    (locale) => {
      const t = translate(locale);
      const cards = { 1178: { title: "AutoCyph" } };
      const result = event("start_run", {
        sourceDefinitionId: 1178, requiredInstallRun: "start", serverId: "hq",
        resolvedEffects: [
          {
            effectId: 1, runId: 2, kind: "counter_change", visibility: "public", side: "runner",
            reason: "cyber_psychosis_run_die", serverId: "hq", attackedServerId: "rd",
            sourceDefinitionId: 1308, sourceTitle: "Earlier", dieRoll: 2,
          },
          {
            effectId: 2, runId: 4, kind: "counter_change", visibility: "public", side: "runner",
            reason: "cyber_psychosis_run_die", serverId: "hq", attackedServerId: "hq",
            sourceDefinitionId: 1308, sourceTitle: "Current", dieRoll: 4,
          },
        ],
      });
      const main = formatChronicleEvent(result, "corp", { translate: t, cardPresentationsById: cards });
      expect(main.title).toContain("Current");
      expect(main.title).not.toContain("Earlier");
      const effects = withChroniclePresentationForTest(result, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", cards, t);
      expect(effects).toHaveLength(1);
      expect(effects[0]!.title).toContain("Earlier");
    },
  );

  it.each(["de", "en", "fr"] as const)(
    "uses the affected card for public rez, score and trash effects in %s",
    (locale) => {
      const t = translate(locale);
      for (const kind of [
        "rez_card",
        "score_agenda",
        "steal_agenda",
        "trash_card",
      ] as const) {
        const outcome = event("end_turn", {
          resolvedEffects: [
            {
              effectId: 0,
              kind,
              visibility: "public",
              side: "runner",
              cardTitle: "Public target",
              cardDefinitionId: 11010,
              sourceTitle: "Public source",
            },
          ],
        });
        const [item] = withChroniclePresentationForTest(outcome, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", undefined, t);
        expect(item).toMatchObject({
          cardTitle: "Public target",
          cardDefinitionId: 11010,
        });
        expect(item!.title).toContain("Public target");
        if (kind === "rez_card")
          expect(item!.title).not.toContain("Public source");
        else expect(item!.title).toContain("Public source");

        const [hidden] = withChroniclePresentationForTest(event("end_turn", {
            resolvedEffects: [
              {
                ...outcome.publicPayload.resolvedEffects![0],
                visibility: "private_to_side",
              },
            ],
          }), presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", undefined, t);
        expect(hidden).toMatchObject({ visibility: "redacted" });
        expect(JSON.stringify(hidden)).not.toMatch(/Public (target|source)/);
      }
    },
  );

  it.each(["de", "en", "fr"] as const)(
    "names the source and the publicly revealed program in a stack install in %s",
    (locale) => {
      const outcome = event("resolve_choice", {
        hiddenZoneAction: "hidden_stack_program_install",
        hiddenZoneBarrier: true,
        sourceDefinitionId: 11011,
        publicRevealKind: "reveal",
        publicRevealDefinitionId: 11012,
        searchDestination: "runner_rig",
        installed: true,
      });
      const item = formatChronicleEvent(outcome, "corp", {
        translate: translate(locale),
        cardPresentationsById: {
          11011: { title: "Program Search" },
          11012: { title: "Selected Program" },
        },
      });
      expect(item.title).toContain("Program Search");
      expect(item.title).toContain("Selected Program");
      expect(item.visibility).toBe("public");

      const search = event("resolve_choice", {
        hiddenZoneAction: "search_stack",
        searchReveal: "public",
        searchDestination: "install_program",
        installSucceeded: true,
        cardDefinitionId: 11012,
        title: "Selected Program",
      });
      const summary = formatChronicleEvent(search, "corp", {
        translate: translate(locale),
      }).title;
      expect(summary.match(/Selected Program/g)).toHaveLength(1);
    },
  );

  it.each([
    ["de", "Der Runner: den Zugriff auf F&E abgeschlossen."],
    ["en", "The Runner: finished accessing a card on R&D."],
    ["fr", "Le Runner : accès à une carte de R&D terminé."],
  ] as const)(
    "omits redundant access confirmations from the log in %s",
    (locale, title) => {
      const access = event("access_card", { serverId: "rd" });
      const confirmation = event("decline_trash", { serverId: "rd" });
      const trash = event("trash_accessed_card", { serverId: "rd" });

      expect(withChroniclePresentationForTest(access, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
      expect(withChroniclePresentationForTest(confirmation, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(true);
      expect(withChroniclePresentationForTest(trash, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
      expect(
        formatChronicleEvent(confirmation, "corp", {
          translate: translate(locale),
        }).title,
      ).toBe(title);
    },
  );

  it.each(["de", "en", "fr"] as const)(
    "shows Social Engineering results and consequences from public event facts in %s",
    (locale) => {
      const t = translate(locale);
      for (const side of ["corp", "runner"] as const) {
        for (const correct of [true, false]) {
          for (const noIceTarget of correct ? [false] : [false, true]) {
            const result = event("resolve_choice", {
              actor: "corp",
              sourceDefinitionId: 323,
              hiddenZoneBarrier: true,
              amounts: {
                secretHiddenAmountRevealed: 3,
                secretGuessAmount: correct ? 3 : 4,
              },
              targets: {
                secretSpendGuessRunGuessCorrect: correct,
                ...(noIceTarget
                  ? { secretSpendGuessRunNoIceTarget: true }
                  : {}),
              },
            });
            const before = structuredClone(result);
            const item = formatChronicleEvent(result, side, { translate: t });
            expect(item.title).toBe(
              t("socialEngineering.result", {
                hidden: 3,
                guess: correct ? 3 : 4,
                outcome: t(
                  correct
                    ? "socialEngineering.correct"
                    : "socialEngineering.incorrect",
                ),
              }),
            );
            expect(item.description).toBe(
              correct
                ? t("socialEngineering.creditsLost", { amount: 3 })
                : t(
                    noIceTarget
                      ? "socialEngineering.noIceTarget"
                      : "socialEngineering.chooseTarget",
                  ),
            );
            expect(item).toMatchObject({
              visibility: "public",
              cardTitle: "Social Engineering",
              cardDefinitionId: 323,
            });
            expect(item.title).not.toMatch(
              /Auswahl aufgelöst|resolved a choice|résolu un choix/,
            );
            expect(withChroniclePresentationForTest(result, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
            expect(result).toEqual(before);
          }
        }
      }
      const result = formatChronicleEvent(
        event("resolve_choice", {
          actor: "corp",
          sourceDefinitionId: 323,
          amounts: { secretHiddenAmountRevealed: 3, secretGuessAmount: 4 },
          targets: { secretSpendGuessRunGuessCorrect: false },
        }),
        "corp",
        { translate: t },
      );
      expect(result.title).toBe(
        locale === "de"
          ? "Social Engineering: Runner 3 Credits, Korp 4 Credits geraten – falsch geraten."
          : locale === "en"
            ? "Social Engineering: Runner hid 3 credits, Corp guessed 4 credits – incorrect guess."
            : "Ingénierie sociale : le Runner a caché 3 crédits, la Corpo a annoncé 4 crédits – mauvaise réponse.",
      );
    },
  );

  it.each(["de", "en", "fr"] as const)(
    "keeps Social Engineering hidden choices private and shows the public run target in %s",
    (locale) => {
      const t = translate(locale);
      const hidden = event("resolve_choice", {
        sourceDefinitionId: 323,
        hiddenZoneBarrier: true,
        targets: { secretSpendGuessRunStep: "runner_hidden_amount_selected" },
      });
      expect(withChroniclePresentationForTest(hidden, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(true);
      for (const side of ["corp", "runner"] as const) {
        const hiddenItem = formatChronicleEvent(hidden, side, { translate: t });
        expect(hiddenItem.visibility).toBe("redacted");
        expect(hiddenItem.description).toBe(
          t("socialEngineering.hiddenUntilGuess"),
        );
        expect(hiddenItem.title).not.toMatch(/\d/);
        const target = event("resolve_choice", {
          sourceDefinitionId: 323,
          hiddenZoneBarrier: true,
          serverId: "hq",
          amounts: { chosenIcePosition: 0 },
          targets: {
            autoPassChosenIce: true,
            secretSpendGuessRunGuessCorrect: false,
          },
        });
        const item = formatChronicleEvent(target, side, { translate: t });
        expect(item).toMatchObject({ category: "run", visibility: "public" });
        expect(item.title).toBe(
          t("socialEngineering.targetChosen", {
            subject: t(side === "runner" ? "actor.you" : "actor.runner"),
            server: locale === "fr" ? "QG" : "HQ",
            number: 1,
          }),
        );
        expect(item.description).toBe(t("socialEngineering.rezOpportunity"));
        expect(withChroniclePresentationForTest(target, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
      }
      const incomplete = formatChronicleEvent(
        event("resolve_choice", {
          sourceDefinitionId: 323,
          targets: { secretSpendGuessRunGuessCorrect: true },
        }),
        "corp",
        { translate: t },
      );
      expect(incomplete.title).toBe(t("socialEngineering.resultMissing"));
      expect(incomplete.description).toBeUndefined();
    },
  );

  it.each(["de", "en", "fr"] as const)(
    "uses the run category for Edited Shipping Manifests only when the event starts a run in %s",
    (locale) => {
      for (const side of ["corp", "runner"] as const) {
        for (const runnerEventRun of [true, false, undefined]) {
          const item = formatChronicleEvent(
            event("play_event", {
              cardDefinitionId: 296,
              title: "Edited Shipping Manifests",
              serverId: "hq",
              aiReasonCode: "plan_bound_runner_run",
              ...(runnerEventRun !== undefined ? { runnerEventRun } : {}),
            }),
            side,
            { translate: translate(locale) },
          );
          expect(item.category).toBe(runnerEventRun === true ? "run" : "card");
          expect(item.title).toContain("Edited Shipping Manifests");
          expect(item.visibility).toBe("public");
          if (runnerEventRun === true) {
            expect(item.groupLabel).toBe(
              translate(locale)("group.run", { server: locale === "fr" ? "QG" : "HQ" }),
            );
          }
        }
      }
    },
  );

  it.each(["de", "en", "fr"] as const)(
    "shows actual trace strength and free base link in the compact title in %s",
    (locale) => {
      for (const traceStep of ["runner_bid", "post_bid_link"]) {
        for (const traceSuccessful of [false, true]) {
          const result = event("resolve_choice", {
            actor: "runner",
            traceStep,
            traceRulesProfile: traceSuccessful
              ? "classic_blind_corp_ties"
              : "classic_blind",
            traceBidsRevealed: true,
            corpBid: 1,
            runnerBid: 0,
            traceValue: 1,
            runnerStrength: 1,
            baseLinkValue: 1,
            traceBaseLinkSourceDefinitionId: 215,
            ...(traceStep === "post_bid_link"
              ? { runnerLink: 1, postBidTraceLinkBonus: 0 }
              : {}),
            traceSuccessful,
          });
          const before = structuredClone(result);
          const item = formatChronicleEvent(result, "corp", {
            translate: translate(locale),
          });
          expect(item.title).toContain(
            locale === "de"
              ? "Trace-Stärke 1 gegen Runner-Link 1"
              : locale === "en"
                ? "Trace strength 1 against Runner link 1"
                : "Force de traque 1 contre liaison du Runner 1",
          );
          expect(item.title).toContain(
            translate(locale)(
              traceSuccessful ? "trace.successful" : "trace.unsuccessful",
            ),
          );
          expect(item.title).not.toMatch(/Credit|credit|crédit/);
          expect(item.description).toMatch(/0 Credit|0 credit|0 crédit/);
          expect(result).toEqual(before);
        }
      }
    },
  );

  it("does not invent zero strength when a trace result lacks strength facts", () => {
    const item = formatChronicleEvent(
      event("resolve_choice", {
        traceStep: "runner_bid",
        traceSuccessful: false,
        corpBid: 1,
        runnerBid: 0,
      }),
      "corp",
      { translate: translate("de") },
    );
    expect(item.title).toBe(
      "Trace-Stärke unbekannt gegen Runner-Link unbekannt: Trace abgewehrt.",
    );
  });

  it.each(["de", "en", "fr"] as const)(
    "names the ICE publicly chosen by Dr. Dreff in %s",
    (locale) => {
      const chosen = event("resolve_choice", {
        actor: "corp",
        hiddenZoneBarrier: true,
        hiddenZoneAction: "successful_run_temporary_encounter",
        sourceDefinitionId: 570,
        publicRevealKind: "reveal",
        publicRevealDefinitionId: 74,
        rezCostPaid: 0,
        aiReasonCode: "plan_bound_corp_delayed_success_choice",
      });
      const context = {
        translate: translate(locale),
        cardPresentationsById: {
          570: { title: "Dr. Dreff", type: "upgrade" },
          74: { title: "Coyote", type: "ice" },
        },
      };
      for (const side of ["corp", "runner"] as const) {
        const item = formatChronicleEvent(chosen, side, context);
        expect(item).toMatchObject({
          category: "run",
          visibility: "public",
          importance: "important",
          cardDefinitionId: 570,
          chips: expect.arrayContaining(["Dr. Dreff", "Coyote"]),
        });
        expect(item.title).toContain("Dr. Dreff");
        expect(item.title).toContain("Coyote");
        expect(item.description).toContain("Coyote");
        expect(item.title).not.toMatch(
          /Auswahl aufgelöst|resolved a choice|résolu un choix/,
        );
      }
      if (locale === "de") {
        expect(formatChronicleEvent(chosen, "runner", context).title).toBe(
          "Der Korp-Bot: mit Dr. Dreff Coyote aus HQ für eine zusätzliche Begegnung gewählt.",
        );
      }
      const declined = event("resolve_choice", {
        actor: "corp",
        hiddenZoneBarrier: true,
        hiddenZoneAction: "successful_run_intervention_declined",
        sourceDefinitionId: 570,
      });
      const declineItem = formatChronicleEvent(declined, "runner", context);
      expect(declineItem).toMatchObject({
        category: "run",
        visibility: "public",
      });
      expect(declineItem.title).toContain("Dr. Dreff");
      expect(JSON.stringify(declineItem)).not.toContain("Coyote");
    },
  );

  it.each(["de", "en", "fr"] as const)(
    "names each Shell Traders counter target and keeps its card link in %s",
    (locale) => {
      const targets = ["Simple Fracter", "Simple Decoder"];
      const targetDefinitionIds = [597, 591];
      const resolvedEffects = targets.map((cardTitle, index) => ({
        effectId: index,
        kind: "counter_change",
        visibility: "public",
        side: "runner",
        amount: 1 - index,
        reason: "start_of_turn",
        counterType: "shell",
        removedCounterAmount: 1,
        remainingCounters: 1 - index,
        delayedInstallChoiceOpened:false,delayedInstallInstalledTarget:index===1,delayedInstallRemovedFromGame:false,
        ...(index===1?{delayedInstallNormalCreditCostWaived:true}:{}),
        sourceDefinitionId: 388,
        sourceTitle: "The Shell Traders",
        cardDefinitionId: targetDefinitionIds[index],
        cardTitle,
      }));
      const removal = event("end_turn", { actor: "corp", resolvedEffects });
      for (const side of ["runner", "corp"] as const) {
        const items = withChroniclePresentationForTest(removal, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, undefined, translate(locale));
        expect(items).toHaveLength(2);
        items.forEach((item, index) => {
          const expected = {
            de: `The Shell Traders: 1 Shell-Counter von ${targets[index]} entfernt.`,
            en: `The Shell Traders: removed 1 shell counter from ${targets[index]}.`,
            fr: `The Shell Traders : 1 pion Coquille retiré de ${targets[index]}.`,
          }[locale];
          expect(item).toMatchObject({
            title: [expected, translate(locale)("details.delayedInstallRemaining", { amount: 1-index }), ...(index===1?[translate(locale)("details.delayedInstallInstalled", { card:targets[index]! })]:[])].join(" "),
            category: "card",
            cardDefinitionId: targetDefinitionIds[index],
            cardTitle: targets[index],
            visibility: "public",
          });
          expect(item.chips).toContain(targets[index]);
        });
      }
      resolvedEffects.forEach((effect) => {
        effect.visibility = "private_to_side";
      });
      const hidden = withChroniclePresentationForTest(removal, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", undefined, translate(locale));
      expect(hidden.every((item) => item.visibility === "redacted")).toBe(true);
      expect(JSON.stringify(hidden)).not.toContain("The Shell Traders");
      for (const target of targets)
        expect(JSON.stringify(hidden)).not.toContain(target);
      expect(hidden.every((item) => item.cardDefinitionId === undefined)).toBe(
        true,
      );
    },
  );

  it.each(["de", "en", "fr"] as const)(
    "explains Puzzle's run end and scheduled trash in %s",
    (locale) => {
      const ended = event("continue_run", {
        encounterContinue: true,
        result: "ended",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "resolve_subroutine",
            visibility: "public",
            side: "runner",
            sourceDefinitionId: 17,
            sourceTitle: "Puzzle",
            subroutineIndex: 0,
            subroutineType: "end_the_run_and_trash_source_at_end_of_turn",
            endedRun: true,
          },
        ],
      });
      const expected = {
        de: "Puzzle: Subroutine 1 beendet den Run. Puzzle wird am Ende des Zuges getrasht.",
        en: "Puzzle: subroutine 1 ends the run. Puzzle will be trashed at the end of the turn.",
        fr: "Puzzle : le sous-programme 1 met fin au piratage. Puzzle sera effacé à la fin du tour.",
      }[locale];
      for (const side of ["runner", "corp"] as const) {
        const [item] = withChroniclePresentationForTest(ended, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, undefined, translate(locale));
        expect(item).toMatchObject({
          title: expected,
          category: "run",
          importance: "important",
          cardDefinitionId: 17,
        });
        expect(
          formatChronicleEvent(ended, side, { translate: translate(locale) })
            .title,
        ).toBe(expected);
      }
      const effect = (
        ended.publicPayload.resolvedEffects as Array<Record<string, unknown>>
      )[0]!;
      effect.visibility = "private_to_side";
      effect.side = "corp";
      const hidden = withChroniclePresentationForTest(ended, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "runner", undefined, translate(locale));
      expect(JSON.stringify(hidden)).not.toContain("Puzzle");
      expect(JSON.stringify(hidden)).not.toContain(17);
    },
  );

  it.each(["de", "en", "fr"] as const)(
    "reports each actual Puzzle trash at turn end in %s",
    (locale) => {
      const presentations = {
        17: { title: "Puzzle", type: "ice" },
      };
      const ended = event("end_turn", {
        resolvedEffects: [0, 1].map(effectId => ({
          effectId, kind: "trash_card", reason: "delayed_corp_installed_trash_at_turn_end",
          visibility: "public", side: "corp", amount: 1, cardDefinitionId: 17,
        })),
      });
      const expected = {
        de: "Puzzle wurde am Ende des Zuges getrasht.",
        en: "Puzzle was trashed at the end of the turn.",
        fr: "Puzzle a été effacé à la fin du tour.",
      }[locale];
      const items = withChroniclePresentationForTest(ended, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "runner", presentations, translate(locale));
      expect(items).toHaveLength(2);
      expect(new Set(items.map((item) => item.id)).size).toBe(2);
      for (const item of items)
        expect(item).toMatchObject({
          title: expected,
          category: "card",
          visibility: "public",
          icon: "discard",
          cardDefinitionId: 17,
          cardTitle: "Puzzle",
        });
      expect(
        withChroniclePresentationForTest(ended, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "runner", presentations, undefined)[0]?.title,
      ).toBe("Puzzle wurde am Ende des Zuges getrasht.");
      expect(
        withChroniclePresentationForTest(event("end_turn"), presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "runner", presentations, translate(locale)),
      ).toEqual([]);
    },
  );

  it.each([
    {
      payload: { runDestination: "ice", runDestinationIcePosition: 2 },
      destination: "zu ICE 2",
    },
    {
      payload: { runDestination: "ice", runDestinationIcePosition: 1 },
      destination: "zu ICE 1",
    },
    { payload: { runDestination: "root" }, destination: "zum Root" },
  ])(
    "names the next run destination $destination",
    ({ payload, destination }) => {
      const continued = event("continue_run", {
        serverLabel: "Remote 1",
        aiReasonCode: "plan_first.runner.convert_run_window",
        ...payload,
      });
      expect(
        formatChronicleEvent(continued, "corp", { translate: translate("de") })
          .title,
      ).toBe(`Der Runner-Bot: Run auf Remote 1 ${destination} fortgesetzt.`);
      for (const locale of ["en", "fr"] as const) {
        const title = formatChronicleEvent(continued, "corp", {
          translate: translate(locale),
        }).title;
        expect(title).toContain(
          locale === "fr" ? "Serveur distant 1" : "Remote 1",
        );
        expect(title).toContain(
          payload.runDestination === "ice"
            ? `${locale === "fr" ? "glace" : "ICE"} ${payload.runDestinationIcePosition}`
            : locale === "en"
              ? "root"
              : "racine",
        );
      }
      expect(formatChronicleEvent(continued, "corp").title).toContain(
        destination,
      );
    },
  );

  it.each(["de", "en", "fr"] as const)(
    "keeps the Inside Job bypass on a rez pass in %s",
    (locale) => {
      const bypass = event("decline_rez", {
        actor: "corp",
        runApproachRootRezPass: true,
        runStartBypassAutoPassedIce: true,
        runStartBypassPassedIceDefinitionId: 473,
        passedIcePosition: 3,
        serverLabel: "Remote 1",
      });
      const items = withChroniclePresentationForTest(bypass, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", {
          306: { title: locale === "fr" ? "Coup de l’intérieur" : "Inside Job", type: "event" },
          473: { title: "Quandary", type: "ice" },
        }, translate(locale));
      expect(items).toHaveLength(1);
      expect(items[0]?.title).toContain("Quandary");
      expect(items[0]?.title).toContain(
        locale === "fr" ? "Coup de l’intérieur" : "Inside Job",
      );
      expect(items[0]?.actor).toBe("runner");
    },
  );

  it.each(["de", "en", "fr"] as const)(
    "names Misleading Access Menus and its paid credit in %s",
    (locale) => {
      const paid = event("continue_run", {
        encounterContinue: true,
        resolvedEffects: [
          {
            effectId: 0,
            kind: "resolve_subroutine",
            visibility: "public",
            side: "runner",
            sourceDefinitionId: 90,
            sourceTitle: "Misleading Access Menus",
            subroutineIndex: 0,
            subroutineType: "end_the_run_unless_runner_pays",
            amount: 1,
            paidCredits: 1,
          },
        ],
      });
      const items = withChroniclePresentationForTest(paid, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", undefined, translate(locale));
      expect(items).toHaveLength(1);
      expect(items[0]?.title).toContain("Misleading Access Menus");
      expect(items[0]?.title).toContain("1");
    },
  );

  it.each([
    [
      1,
      "Du: 1 Credit erhalten.",
      "You: gained 1 credit.",
      "Vous : 1 crédit gagné.",
    ],
    [
      3,
      "Du: 3 Credits erhalten.",
      "You: gained 3 credits.",
      "Vous : 3 crédits gagnés.",
    ],
  ] as const)(
    "renders a public gain of %i in every locale",
    (amount, de, en, fr) => {
      const gained = event("gain_credits", { amount });
      const items = (["de", "en", "fr"] as const).map((locale) =>
        formatChronicleEvent(gained, "runner", {
          translate: translate(locale),
        }),
      );
      expect(items.map((item) => item.title)).toEqual([de, en, fr]);
      expect(new Set(items.map((item) => item.category)).size).toBe(1);
      expect(new Set(items.map((item) => item.id)).size).toBe(1);
    },
  );

  it("uses the summed strength for a coalesced AI breaker pump", () => {
    const pumpEvents = [1, 2, 3].map((strengthAfter, index) => ({
      ...event("pump_breaker", {
        actor: "runner",
        title: "Loony Goon",
        aiReasonCode: "runner.encounter.pump_breaker",
        pumpBreakerId: "loony_goon_1",
        pumpStrengthAmount: 1,
        ...poolPump(1, 7 - index),
        breakerStrengthAfter: strengthAfter,
      }),
      eventId: index + 2,
      stateVersionBefore: index + 3,
      stateVersionAfter: index + 4,
    }));
    const [coalesced] = coalesceAiPumpPresentationEvents(pumpEvents);

    expect(coalesced?.publicPayload).toMatchObject({
      pumpCount: 3,
      pumpStrengthAmount: 1,
      pumpStrengthTotal: 3,
    });
    expect(
      formatChronicleEvent(coalesced!, "corp", {
        translate: translate("de"),
      }).title,
    ).toBe("Der Runner-Bot: Stärke von Loony Goon um 3 erhöht. 3 Credits bezahlt.");
    expect(
      formatChronicleEvent(coalesced!, "corp", {
        translate: translate("en"),
      }).title,
    ).toBe("The Runner bot: increased Loony Goon's strength by 3. Paid 3 credits.");
  });

  it("uses public card semantics without changing technical identity", () => {
    const installed = event("install_card", {
      cardDefinitionId: 11013,
    });
    const presentations = {
      11013: { title: "Public Card", type: "program" },
    };
    const de = formatChronicleEvent(installed, "runner", {
      translate: translate("de"),
      cardPresentationsById: presentations,
    });
    const en = formatChronicleEvent(installed, "runner", {
      translate: translate("en"),
      cardPresentationsById: presentations,
    });

    expect(de.cardDefinitionId).toBe(11013);
    expect(en.cardDefinitionId).toBe(11013);
    expect(de.title).toContain("Public Card");
    expect(en.title).toContain("Public Card");
  });

  it("localizes a paired recurring-credit payout as one singular credit entry", () => {
    const payout = event("end_turn", {
      actor: "runner",
      resolvedEffects: [
        {
          effectId: 0,
          kind: "gain_credits",
          visibility: "public",
          side: "corp",
          amount: 1,
          reason: "installed_economy_start_of_corp_turn",
          sourceDefinitionId: 541,
          sourceCardInstanceId: "investment_firm_1",
          sourceTitle: "Investment Firm",
        },
        {
          effectId: 1,
          kind: "counter_change",
          visibility: "public",
          side: "corp",
          amount: 1,
          reason: "installed_economy_start_of_corp_turn",
          counterType: "recurring_credit",
          removedCounterAmount: 1,
          remainingCounters: 1,
          sourceDefinitionId: 541,
          sourceCardInstanceId: "investment_firm_1",
          sourceTitle: "Investment Firm",
        },
      ],
    });

    const corpItems = withChroniclePresentationForTest(payout, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", undefined, translate("de"));
    const runnerItems = withChroniclePresentationForTest(payout, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "runner", undefined, translate("de"));

    expect(corpItems).toHaveLength(1);
    expect(runnerItems).toHaveLength(1);
    expect(corpItems[0]?.title).toBe(
      "Du: 1 Credit durch Investment Firm erhalten.",
    );
    expect(runnerItems[0]?.title).toBe(
      "Die Korp: 1 Credit durch Investment Firm erhalten.",
    );
  });

  it("shows Karl de Veres' public credit after a successful run", () => {
    const runEnd = event("access_card", {
      actor: "runner", serverId: "rd", gainedCredits: 1,
      amounts: { karlSuccessfulRunCreditGain: 1 },
      targets: { karlSuccessfulRunSourceDefinitionIds: "378" },
      resolvedEffects: [{
        effectId: 0, kind: "gain_credits", side: "runner", visibility: "public",
        reason: "successful_run_end_credit_resource", sourceDefinitionId: 378, amount: 1,
      }],
      runnerCreditsAfter: 6,
      aiReasonCode: "plan_first.runner.pressure_central",
    });
    const presentations = {
      378: {
        title: "Karl de Veres, Corporate Stooge",
        type: "resource" as const,
      },
    };

    const [de] = withChroniclePresentationForTest(runEnd, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", presentations, translate("de"));
    const [en] = withChroniclePresentationForTest(runEnd, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", presentations, translate("en"));

    expect(de).toMatchObject({
      title:
        "Der Runner-Bot: 1 Credit durch Karl de Veres, Corporate Stooge erhalten.",
      category: "economy",
      importance: "important",
      visibility: "public",
      actor: "runner",
      cardDefinitionId: 378,
      cardTitle: "Karl de Veres, Corporate Stooge",
    });
    expect(de?.chips).toContain("+1 Credit");
    expect(en?.title).toBe(
      "The Runner bot: gained 1 credit from Karl de Veres, Corporate Stooge.",
    );
  });

  it.each(["de", "en", "fr"] as const)(
    "distinguishes Broker loading from taking all hosted credits in %s",
    (locale) => {
      const presentations = {
        366: { title: "Broker", type: "resource" as const },
      };
      for (const take of [false, true]) {
        const amount = take ? 6 : 3;
        const broker = event("activated_card_ability", {
          actor: "runner",
          cardDefinitionId: 366,
          cardImplementationAbility: "activated",
          ...(take
            ? { hostedCreditsTaken: amount, gainedCredits: amount }
            : { hostedCreditsAdded: amount }),
          hostedCreditsAfter: take ? 0 : 6,
          aiReasonCode: take
            ? "runner_credit_bank_cash_out"
            : "runner_credit_bank_build",
          resolvedEffects: [
            {
              effectId: 0,
              kind: take ? "take_hosted_credits" : "add_hosted_credits",
              visibility: "public",
              side: "runner",
              amount,
              remainingCounters: take ? 0 : 6,
              sourceDefinitionId: 366,
              sourceTitle: "Broker",
              reason: "card_resolver",
            },
          ],
        });
        const item = formatChronicleEvent(broker, "corp", {
          translate: translate(locale),
          cardPresentationsById: presentations,
        });
        const expected = {
          de: take
            ? "Der Runner-Bot: alle 6 Credits von Broker genommen."
            : "Der Runner-Bot: 3 Credits auf Broker gelegt.",
          en: take
            ? "The Runner bot: took all 6 credits from Broker."
            : "The Runner bot: placed 3 credits on Broker.",
          fr: take
            ? "Le bot du Runner : a pris les 6 crédits de Broker en totalité."
            : "Le bot du Runner : a placé 3 crédits sur Broker.",
        };
        expect(item).toMatchObject({
          title: expected[locale],
          category: "economy",
          visibility: "public",
          cardTitle: "Broker",
        });
        expect(
          withChroniclePresentationForTest(broker, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", presentations, translate(locale)),
        ).toEqual([]);
      }
    },
  );

  it("shows credits taken with Short-Term Contract instead of a generic ability", () => {
    const contract = event("activated_card_ability", {
      actor: "runner",
      cardDefinitionId: 390,
      cardImplementationAbility: "activated",
      hostedCreditsTaken: 2,
      hostedCreditsAfter: 10,
      remainingCounters: 10,
      gainedCredits: 2,
      runnerCreditsAfter: 7,
      aiReasonCode: "runner_credit_bank_cash_out",
      resolvedEffects: [
        {
          effectId: 0,
          kind: "take_hosted_credits",
          visibility: "public",
          side: "runner",
          amount: 2,
          remainingCounters: 10,
          sourceDefinitionId: 390,
          sourceTitle: "Short-Term Contract",
          reason: "card_resolver",
        },
      ],
    });
    const presentations = {
      390: {
        title: "Short-Term Contract",
        type: "resource" as const,
      },
    };

    const de = formatChronicleEvent(contract, "corp", {
      translate: translate("de"),
      cardPresentationsById: presentations,
    });
    const en = formatChronicleEvent(contract, "corp", {
      translate: translate("en"),
      cardPresentationsById: presentations,
    });
    const effects = withChroniclePresentationForTest(contract, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", presentations, translate("de"));

    expect(de).toMatchObject({
      title: "Der Runner-Bot: 2 Credits von Short-Term Contract erhalten.",
      category: "economy",
      visibility: "public",
      cardDefinitionId: 390,
      cardTitle: "Short-Term Contract",
    });
    expect(de.chips).toContain("Short-Term Contract");
    expect(de.chips).toContain("+2");
    expect(en.title).toBe(
      "The Runner bot: gained 2 credits from Short-Term Contract.",
    );
    expect(effects).toEqual([]);
    expect(`${de.title} ${en.title}`).not.toMatch(
      /Fähigkeit.+aufgelöst|resolved an ability/,
    );
  });

  it("localizes trace bids, results, and payload-based tag gains", () => {
    const corpBid = event("resolve_choice", {
      actor: "corp",
      traceStep: "corp_bid",
      corpBid: 3,
      traceValue: 7,
      runnerLink: 0,
    });
    const traceResult = event("resolve_choice", {
      actor: "runner",
      traceStep: "runner_bid",
      sourceDefinitionId: 108,
      sourceTitle: "Manhunt",
      corpBid: 3,
      runnerBid: 0,
      traceValue: 7,
      runnerStrength: 0,
      traceSuccessful: true,
      tagsAdded: 1,
      runnerTagsAfter: 1,
    });

    const deBid = formatChronicleEvent(corpBid, "corp", {
      translate: translate("de"),
    });
    const enResult = formatChronicleEvent(traceResult, "corp", {
      translate: translate("en"),
    });

    expect(deBid).toMatchObject({
      title: "Du: im Trace 3 Credits geboten.",
      description: "Trace-Wert: 7, Runner-Link: 0.",
      category: "danger",
      visibility: "public",
    });
    expect(enResult).toMatchObject({
      title:
        "Trace strength 7 against Runner link 0: trace successful; the Runner gained 1 tag.",
      description:
        "Bids: You 3 credits, Runner 0 credits. Final result: trace 7 against Runner strength 0.",
      category: "danger",
      visibility: "public",
    });

    const [de] = withChroniclePresentationForTest(traceResult, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", undefined, translate("de"));
    const [en] = withChroniclePresentationForTest(traceResult, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", undefined, translate("en"));
    const [fr] = withChroniclePresentationForTest(traceResult, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", undefined, translate("fr"));

    expect(de).toMatchObject({
      id: "1:tag-gain",
      title: "Der Runner: 1 Tag erhalten.",
      description: "Auslöser: Manhunt. Der Runner hat jetzt 1 Tag.",
    });
    expect(en).toMatchObject({
      id: de?.id,
      title: "The Runner: gained 1 tag.",
      description: "Source: Manhunt. The Runner now has 1 tag.",
    });
    expect(fr).toMatchObject({
      id: de?.id,
      title: "Le Runner : 1 balise reçue.",
      description: "Source : Manhunt. Le Runner a maintenant 1 balise.",
    });
    expect(de?.chips).toContain("+1 Tag");
    expect(en?.chips).toContain("+1 tag");
    expect(fr?.chips).toContain("+1 balise");
  });

  it("describes a blind Asp trace and its run-lock payment from public semantics", () => {
    const hiddenBid = event("resolve_choice", {
      actor: "corp",
      choiceKind: "bid_amount",
      redactedKind: "choice",
      traceRulesProfile: "classic_blind",
      traceBidsRevealed: false,
      traceBidCommittedSide: "corp",
      traceStep: "corp_bid",
      traceLimit: 5,
      runnerLink: 0,
    });
    const aspResult = event("resolve_choice", {
      actor: "runner",
      traceRulesProfile: "classic_blind",
      traceBidsRevealed: true,
      sourceDefinitionId: 433,
      traceStep: "runner_bid",
      corpBid: 2,
      traceValue: 2,
      runnerBid: 1,
      runnerStrength: 1,
      traceSuccessful: true,
      tagsAdded: 0,
      runnerRunEnded: true,
      runnerRunLockCreditCost: 1,
    });
    const lockCleared = event("trigger_ability", {
      actor: "runner",
      actionCostClicks: 1,
      runnerRunLockCreditCost: 1,
      runnerRunLockCleared: true,
      abilityId: "pay_to_remove_run_lock",
      aiReasonCode: "plan_first.runner.pressure_central",
    });

    const hiddenBidItem = formatChronicleEvent(hiddenBid, "runner", {
      translate: translate("de"),
    });
    const aspResultItem = formatChronicleEvent(aspResult, "corp", {
      cardPresentationsById: { 433: { title: "Asp" } },
      translate: translate("de"),
    });
    const lockClearedItem = formatChronicleEvent(lockCleared, "corp", {
      translate: translate("de"),
    });

    expect(hiddenBidItem).toMatchObject({
      title: "Die Korp: ein verdecktes Trace-Gebot abgegeben.",
      category: "danger",
      visibility: "redacted",
    });
    expect(hiddenBidItem.title).not.toMatch(/\b0\b/);
    expect(aspResultItem).toMatchObject({
      title: "Trace-Stärke 2 gegen Runner-Link 1: Trace erfolgreich. Asp hat den Run beendet. Für weitere Runs muss der Runner eine Aktion ausgeben und 1 Credit bezahlen.",
      description:
        "Gebote: Du 2 Credits, Runner 1 Credit. Endstand: Trace 2 gegen Runner-Stärke 1.",
      category: "danger",
      visibility: "public",
    });
    expect(aspResultItem.chips).toEqual(
      expect.arrayContaining(["Run endet", "Run-Sperre 1"]),
    );
    expect(lockClearedItem).toMatchObject({
      title: "Der Runner-Bot: 1 Credit bezahlt und die Run-Sperre entfernt.",
      category: "run",
    });
    expect(lockClearedItem.title).not.toContain("eine Karte");
  });

  it("names a hosted-credit payout from Streetware Distributor", () => {
    const payout = event("end_turn", {
      actor: "corp",
      resolvedEffects: [
        {
          effectId: 0,
          kind: "take_hosted_credits",
          visibility: "public",
          side: "runner",
          amount: 1,
          counterType: "bit",
          removedCounterAmount: 1,
          remainingCounters: 2,
          reason: "start_of_turn",
          sourceDefinitionId: 208,
          sourceTitle: "Streetware Distributor",
        },
      ],
    });

    const [item] = withChroniclePresentationForTest(payout, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "runner", undefined, translate("de"));
    const [englishItem] = withChroniclePresentationForTest(payout, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "runner", undefined, translate("en"));

    expect(item).toMatchObject({
      title: "Du: 1 Credit von Streetware Distributor erhalten.",
      category: "economy",
      visibility: "public",
      actor: "runner",
      cardDefinitionId: 208,
      cardTitle: "Streetware Distributor",
    });
    expect(englishItem?.title).toBe(
      "You: gained 1 credit from Streetware Distributor.",
    );
  });

  it("names keep and mulligan setup decisions instead of using a generic choice message", () => {
    const kept = event("resolve_choice", {
      actor: "runner",
      setupStep: "mulligan",
      setupSide: "runner",
      setupDecision: "keep",
    });
    const mulligan = event("resolve_choice", {
      actor: "corp",
      setupStep: "mulligan",
      setupSide: "corp",
      setupDecision: "mulligan",
      aiReasonCode: "setup_mulligan",
    });

    const deKept = formatChronicleEvent(kept, "runner", {
      translate: translate("de"),
    });
    const enMulligan = formatChronicleEvent(mulligan, "runner", {
      translate: translate("en"),
    });

    expect(deKept).toMatchObject({
      title: "Du: Starthand behalten (kein Mulligan).",
      category: "system",
      visibility: "system",
      groupLabel: "System",
    });
    expect(enMulligan).toMatchObject({
      title: "The Corp bot: took a mulligan and drew a new opening hand.",
      category: "system",
      visibility: "system",
      groupLabel: "System",
    });
    expect(`${deKept.title} ${enMulligan.title}`).not.toContain(
      "resolved a choice",
    );
  });

  it("locates hidden Corp installs without exposing their card identity", () => {
    const hiddenIce = event("install_card", {
      actor: "corp",
      aiReasonCode: "install_ice",
      redactedKind: "installed_card",
      serverId: "r2",
      installPlacement: "ice",
      cardDefinitionId: 11014,
    });
    const hiddenRoot = event("install_card", {
      actor: "corp",
      aiReasonCode: "install_root",
      redactedKind: "installed_card",
      serverId: "hq",
      installPlacement: "root",
      cardDefinitionId: 11015,
    });
    const presentations = {
      11014: { title: "Secret ICE", type: "ice" },
      11015: {
        title: "Secret Root Card",
        type: "agenda",
      },
    };

    const enIce = formatChronicleEvent(hiddenIce, "runner", {
      translate: translate("en"),
      cardPresentationsById: presentations,
    });
    const deRoot = formatChronicleEvent(hiddenRoot, "runner", {
      translate: translate("de"),
      cardPresentationsById: presentations,
    });

    expect(enIce.title).toBe(
      "The Corp bot: installed an ICE protecting Remote 2.",
    );
    expect(deRoot.title).toBe(
      "Der Korp-Bot: eine verdeckte Karte im Root von HQ installiert.",
    );
    expect(enIce.visibility).toBe("redacted");
    expect(deRoot.visibility).toBe("redacted");
    expect(JSON.stringify([enIce, deRoot])).not.toMatch(
      /Secret ICE|Secret Root Card|secret_ice|secret_agenda/,
    );
  });

  it("describes a hidden turn-end discard instead of showing a generic choice", () => {
    const discard = event("resolve_choice", {
      actor: "corp",
      label: "Discard wurde abgeschlossen.",
      choiceKind: "select_cards",
      discardResolved: true,
      discardSide: "corp",
      discardCount: 1,
      discardZone: "archives",
      redactedKind: "hidden_zone",
      hiddenZoneBarrier: true,
      hiddenZoneAction: "discard_phase",
      aiReasonCode: "plan_first.corp.hand_and_agenda_management",
    });

    const en = formatChronicleEvent(discard, "runner", {
      translate: translate("en"),
    });
    const de = formatChronicleEvent(discard, "runner", {
      translate: translate("de"),
    });

    expect(en).toMatchObject({
      title:
        "The Corp bot: discarded 1 card to Archives at the end of the turn.",
      category: "hidden",
      visibility: "redacted",
      icon: "discard",
    });
    expect(de.title).toBe(
      "Der Korp-Bot: am Zugende 1 Karte ins Archiv abgeworfen.",
    );
    expect(`${en.title} ${de.title}`).not.toMatch(
      /resolved a choice|Auswahl aufgelöst/,
    );
  });

  it("names the program publicly revealed with Temple Microcode Outlet", () => {
    const templeSearch = event("resolve_choice", {
      actor: "runner",
      hiddenZoneBarrier: true,
      hiddenZoneAction: "p3_37_search_stack_to_grip",
      sourceDefinitionId: 11016,
      selectedCount: 1,
      movedCardCount: 1,
      searchDestination: "runner_grip",
      publicRevealKind: "reveal",
      publicRevealDefinitionId: 11017,
      cardDefinitionId: 11017,
      shuffled: true,
      aiReasonCode: "runner_stack_search_program",
    });
    const presentations = {
      11016: {
        title: "Temple Microcode Outlet",
        type: "event",
      },
      11017: { title: "Codecracker", type: "program" },
    };

    const de = formatChronicleEvent(templeSearch, "corp", {
      translate: translate("de"),
      cardPresentationsById: presentations,
    });
    const en = formatChronicleEvent(templeSearch, "corp", {
      translate: translate("en"),
      cardPresentationsById: presentations,
    });

    expect(de).toMatchObject({
      title:
        "Der Runner-Bot: mit Temple Microcode Outlet Codecracker aus dem Stack vorgezeigt und auf die Hand genommen.",
      category: "card",
      importance: "important",
      visibility: "public",
      cardDefinitionId: 11017,
      cardTitle: "Codecracker",
    });
    expect(de.chips).toContain("Temple Microcode Outlet");
    expect(de.chips).toContain("Codecracker");
    expect(en.title).toBe(
      "The Runner bot: used Temple Microcode Outlet to reveal Codecracker from the stack and add it to the grip.",
    );
    expect(`${de.title} ${en.title}`).not.toMatch(
      /Auswahl aufgelöst|resolved a choice/,
    );
  });

  it("describes the public steps and lethal access effect of the R&D run", () => {
    const presentations = {
      11018: { title: "Krash", type: "program" },
      11019: { title: "Brain Wash", type: "ice" },
      11020: { title: "Fetal AI", type: "agenda" },
    };
    const context = {
      translate: translate("de"),
      cardPresentationsById: presentations,
      runServerLabel: "R&D",
    };
    const pump = formatChronicleEvent(
      event("pump_breaker", {
        cardDefinitionId: 11018,
        ...poolPump(2),
        pumpStrengthAmount: 1,
      }),
      "runner",
      context,
    );
    const broken = formatChronicleEvent(
      event("break_subroutine", {
        cardDefinitionId: 11018,
        targetIceDefinitionId: 11019,
        targetIceTitle: "Brain Wash",
        subroutineIndex: 0,
      }),
      "runner",
      context,
    );
    const passed = formatChronicleEvent(
      event("continue_run", {
        encounterContinue: true,
        unbrokenSubroutineCount: 0,
        sourceDefinitionId: 11019,
      }),
      "runner",
      context,
    );
    const continued = formatChronicleEvent(
      event("continue_run", { runPhase: "movement" }),
      "runner",
      context,
    );
    const access = event("access_card", {
      serverLabel: "R&D",
      cardDefinitionId: 11020,
      title: "Fetal AI",
      damageResolved: true,
      damageType: "net",
      damageAmount: 2,
      flatline: true,
      gameEndReason: "flatline",
      publicRevealKind: "reveal",
      publicRevealDefinitionId: 11020,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "damage",
          visibility: "hidden_info_barrier",
          side: "runner",
          amount: 2,
          damageType: "net",
          reason: "access_effect",
          sourceDefinitionId: 11020,
          sourceTitle: "Fetal AI",
        },
      ],
      redactedKind: "hidden_zone",
      hiddenZoneBarrier: true,
    });
    const accessItem = formatChronicleEvent(access, "runner", context);
    const effectItems = withChroniclePresentationForTest(access, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "runner", presentations, translate("de"));
    const damageItem = effectItems.find((item) => item.id.includes(":effect:"));
    const terminalItem = effectItems.find((item) =>
      item.id.includes(":game-end:"),
    );

    expect(pump.title).toBe("Du: Stärke von Krash um 1 erhöht. 2 Credits bezahlt.");
    expect(broken.title).toBe(
      "Du: Subroutine 1 von Brain Wash mit Krash gebrochen.",
    );
    expect(passed.title).toBe("Du: Brain Wash passiert.");
    expect(continued.title).toBe("Du: Run auf F&E fortgesetzt.");
    expect(accessItem.title).toBe("Du: auf Fetal AI in F&E zugegriffen.");
    expect(damageItem).toMatchObject({
      title:
        "Du: 2 Netzwerkschaden durch Fetal AI erlitten und dadurch flatlined.",
      category: "danger",
      importance: "critical",
      visibility: "public",
    });
    expect(terminalItem).toMatchObject({
      title: "Du hast das Spiel durch Flatline verloren.",
      category: "danger",
      importance: "critical",
      visibility: "public",
    });
  });

  it("describes pay-or-end-run ICE as the runner's concrete payment", () => {
    const snowbank = event("continue_run", {
      actor: "runner",
      aiReasonCode: "runner.continue_encounter",
      encounterContinue: true,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "resolve_subroutine",
          visibility: "public",
          side: "runner",
          reason: "ice_subroutine",
          sourceDefinitionId: 11021,
          sourceTitle: "Snowbank",
          subroutineIndex: 0,
          subroutineType: "end_the_run_unless_runner_pays",
          paidCredits: 1,
        },
      ],
    });

    const [de] = withChroniclePresentationForTest(snowbank, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", undefined, translate("de"));
    const [en] = withChroniclePresentationForTest(snowbank, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", undefined, translate("en"));

    expect(de).toMatchObject({
      title: "Der Runner-Bot: 1 Credit bezahlt, um Snowbank (Subroutine 1) zu passieren.",
      category: "run",
      groupLabel: "Run auf einen Server",
      importance: "normal",
      visibility: "public",
      cardDefinitionId: 11021,
      cardTitle: "Snowbank",
    });
    expect(en?.title).toBe("The Runner bot: paid 1 credit to pass Snowbank (Subroutine 1).");
    expect(en?.groupLabel).toBe("Run on a server");
    expect(`${de?.title} ${en?.title}`).not.toMatch(
      /automatischer Effekt|automatic effect/,
    );
  });

  it("describes end-the-run subroutines with ICE, number, and outcome", () => {
    const creditBlocks = event("continue_run", {
      actor: "runner",
      serverLabel: "R&D",
      resolvedEffects: [
        {
          effectId: 0,
          kind: "resolve_subroutine",
          visibility: "public",
          side: "runner",
          reason: "ice_subroutine",
          sourceDefinitionId: 75,
          sourceTitle: "Credit Blocks",
          subroutineIndex: 0,
          subroutineType: "end_the_run",
          endedRun: true,
        },
      ],
    });

    const [de] = withChroniclePresentationForTest(creditBlocks, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", undefined, translate("de"));
    const [en] = withChroniclePresentationForTest(creditBlocks, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", undefined, translate("en"));
    const [fr] = withChroniclePresentationForTest(creditBlocks, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", undefined, translate("fr"));

    expect(de).toMatchObject({
      title: "Credit Blocks: Subroutine 1 beendet den Run.",
      category: "run",
      importance: "important",
      groupLabel: "Run auf F&E",
      cardDefinitionId: 75,
      cardTitle: "Credit Blocks",
    });
    expect(de?.chips).toEqual(
      expect.arrayContaining(["Credit Blocks", "Subroutine 1", "Run beendet"]),
    );
    expect(en?.title).toBe("Credit Blocks: subroutine 1 ends the run.");
    expect(fr?.title).toBe(
      "Credit Blocks : le sous-programme 1 met fin au piratage.",
    );
    expect(`${de?.title} ${en?.title} ${fr?.title}`).not.toMatch(
      /automatischer Effekt|automatic effect|effet automatique/,
    );
  });

  it("uses the ending ICE subroutine instead of claiming that the ICE was passed", () => {
    const kipa = event("continue_run", {
      actor: "runner",
      result: "ended",
      encounterContinue: true,
      encounterWillEndRun: true,
      unbrokenSubroutineCount: 1,
      sourceDefinitionId: 11022,
      resolvedEffects: [
        {
          effectId: 0,
          kind: "resolve_subroutine",
          visibility: "public",
          side: "runner",
          reason: "ice_subroutine",
          sourceDefinitionId: 11022,
          sourceTitle: "Kipa",
          subroutineIndex: 0,
          subroutineType: "end_the_run",
          endedRun: true,
        },
      ],
    });

    const de = formatChronicleEvent(kipa, "corp", {
      translate: translate("de"),
    });
    const en = formatChronicleEvent(kipa, "corp", {
      translate: translate("en"),
    });
    const fr = formatChronicleEvent(kipa, "corp", {
      translate: translate("fr"),
    });

    expect(de.title).toBe("Kipa: Subroutine 1 beendet den Run.");
    expect(en.title).toBe("Kipa: subroutine 1 ends the run.");
    expect(fr.title).toBe(
      "Kipa\u00a0: le sous-programme 1 met fin au piratage.",
    );
    expect(`${de.title} ${en.title} ${fr.title}`).not.toMatch(
      /passiert|passed|passé/,
    );
  });

  it("numbers multiaccess cards and combines access with steal or trash outcomes", () => {
    const firstAccess = {
      ...event("access_card", {
        actor: "runner",
        aiReasonCode: "runner.access",
        breachId: "breach_rd",
        accessIndex: 0,
        serverCardOrigin: "rd", currentAccessGroup: "server_cards",
        serverCardsAccessed: 1, serverCardsTotal: 2,
        installedUpgradesAccessed: 0, installedUpgradesTotal: 0,
        effectiveAccessCount: 2,
        serverLabel: "R&D",
        cardDefinitionId: 11023,
        title: "Project Babylon",
        redactedKind: "hidden_zone",
        hiddenZoneBarrier: true,
      }),
      eventId: 100,
    };
    const stolen = {
      ...event("steal_agenda", {
        actor: "runner",
        aiReasonCode: "runner.steal",
        breachId: "breach_rd",
        accessIndex: 0,
        serverLabel: "R&D",
        cardDefinitionId: 11023,
        title: "Project Babylon",
        redactedKind: "hidden_zone",
        hiddenZoneBarrier: true,
      }),
      eventId: 101,
    };
    const secondAccess = {
      ...event("access_card", {
        actor: "runner",
        aiReasonCode: "runner.access",
        breachId: "breach_rd",
        accessIndex: 1,
        serverCardOrigin: "rd", currentAccessGroup: "server_cards",
        serverCardsAccessed: 2, serverCardsTotal: 2,
        installedUpgradesAccessed: 0, installedUpgradesTotal: 0,
        effectiveAccessCount: 2,
        serverLabel: "R&D",
        cardDefinitionId: 11024,
        title: "PAD Campaign",
        redactedKind: "hidden_zone",
        hiddenZoneBarrier: true,
      }),
      eventId: 102,
    };
    const trashed = {
      ...event("trash_accessed_card", {
        actor: "runner",
        aiReasonCode: "runner.trash",
        breachId: "breach_rd",
        accessIndex: 1,
        serverLabel: "R&D",
        cardDefinitionId: 11024,
        title: "PAD Campaign",
        redactedKind: "hidden_zone",
        hiddenZoneBarrier: true,
      }),
      eventId: 103,
    };
    const events = [firstAccess, stolen, secondAccess, trashed];
    const plan = chronicleAccessOutcomePlan(events);
    const firstAccessItem = formatChronicleEvent(firstAccess, "corp", {
      translate: translate("de"),
    });
    const stolenItem = formatChronicleEvent(stolen, "corp", {
      translate: translate("de"),
      accessContext: plan.accessContextByOutcomeEventId[stolen.eventId]!,
    });
    const trashedItem = formatChronicleEvent(trashed, "corp", {
      translate: translate("de"),
      accessContext: plan.accessContextByOutcomeEventId[trashed.eventId]!,
    });

    expect(firstAccessItem.title).toBe(
      "Der Runner-Bot: Karte 1 von 2: in F&E auf Project Babylon zugegriffen.",
    );
    expect(plan.suppressedAccessEventIds).toEqual(new Set([100, 102]));
    expect(stolenItem.title).toBe(
      "Der Runner-Bot: Karte 1 von 2: in F&E auf Project Babylon zugegriffen und die Agenda gestohlen.",
    );
    expect(stolenItem.visibility).toBe("public");
    expect(trashedItem.title).toBe(
      "Der Runner-Bot: Karte 2 von 2: in F&E auf PAD Campaign zugegriffen und die Karte getrasht.",
    );
    expect(trashedItem.visibility).toBe("public");
    for (const locale of ["de", "en", "fr"] as const) {
      const t = translate(locale);
      for (const side of ["corp", "runner"] as const)
        for (const outcome of [stolen, trashed]) {
          const accessContext = plan.accessContextByOutcomeEventId[outcome.eventId]!;
          const context = { translate: t, accessContext };
          const standalone = formatChronicleEvent(outcome, side, context);
          const unbound = formatChronicleEvent(outcome, side, { ...context, runGroupServerId: "rd" });
          expect(unbound.title).toBe(standalone.title);
          const bound = {
            ...outcome, publicPayload: { ...outcome.publicPayload, serverId: "rd" as const },
          };
          const different = formatChronicleEvent(bound, side, { ...context, runGroupServerId: "hq" });
          expect(different.title).toBe(standalone.title);
          expect(different.title).toContain(t("server.rd"));
          const grouped = formatChronicleEvent(bound, side, { ...context, runGroupServerId: "rd" });
          expect(grouped.title).not.toContain(t("server.rd"));
          expect(grouped.chips).not.toContain(t("server.rd"));
          expect(grouped.title).toContain(t("access.cardPosition", { number: accessContext.number, total: 2 }));
          expect(grouped.title).toContain(outcome.publicPayload.title);
        }
    }
  });

  it.each(["de", "en", "fr"] as const)(
    "names revealed access damage and hides an unrelated damage effect in %s",
    (locale) => {
      const t = translate(locale);
      const originalSource = 11020;
      const hiddenSource = 11029;
      const hiddenTitle = "Unrevealed damage source";
      const effect = {
        effectId: 0,
        kind: "damage",
        visibility: "hidden_info_barrier",
        side: "runner",
        amount: 2,
        damageType: "net",
        reason: "access_effect",
        sourceDefinitionId: originalSource,
        sourceTitle: "Fetal AI",
      };
      const access = event("access_card", {
        serverLabel: "Remote 1",
        cardDefinitionId: originalSource,
        title: "Fetal AI",
        damageResolved: true,
        damageType: "net",
        damageAmount: 2,
        flatline: false,
        resolvedEffects: [effect],
        redactedKind: "hidden_zone",
        hiddenZoneBarrier: true,
      });
      const mismatchedAccess = {
        ...access,
        publicPayload: {
          ...access.publicPayload,
          resolvedEffects: [
            {
              ...effect,
              sourceDefinitionId: hiddenSource,
              sourceTitle: hiddenTitle,
              reason: "unrelated_effect",
            },
          ],
        },
      } as PublicGameEvent;
      const context = {
        translate: t,
        cardPresentationsById: {
          [originalSource]: { title: "Fetal AI", type: "agenda" },
          [hiddenSource]: { title: hiddenTitle, type: "upgrade" },
        },
      };
      for (const viewer of ["runner", "corp"] as const) {
        const expectedCard = {
          visibility: "public",
          cardDefinitionId: originalSource,
          cardTitle: "Fetal AI",
        };
        expect(formatChronicleEvent(access, viewer, context)).toMatchObject(
          expectedCard,
        );
        const effects = withChroniclePresentationForTest(access, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, context.cardPresentationsById, t);
        expect(effects).toHaveLength(1);
        const damage = effects[0]!;
        expect(damage).toMatchObject({
          ...expectedCard,
          category: "danger",
          importance: "important",
          actor: "runner",
        });
        expect(damage.title).toContain(
          t(viewer === "runner" ? "actor.you" : "actor.runner"),
        );
        expect(damage.title).toContain(`2 ${t("damageType.net")}`);
        expect(damage.title).toContain("Fetal AI");

        // A public access must not make a different damage source public,
        // even if its identity exists in the catalogue.
        expect(
          formatChronicleEvent(mismatchedAccess, viewer, context),
        ).toMatchObject(expectedCard);
        const hidden = withChroniclePresentationForTest(mismatchedAccess, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, context.cardPresentationsById, t);
        expect(hidden).toHaveLength(1);
        expect(hidden[0]!.visibility).toBe("redacted");
        expect(hidden[0]!.cardDefinitionId).toBeUndefined();
        expect(hidden[0]!.cardTitle).toBeUndefined();
        expect(JSON.stringify(hidden[0])).not.toContain(hiddenTitle);
      }
    },
  );

  it("keeps hidden effect identities redacted in every locale", () => {
    const hidden = event("resolve_choice", {
      resolvedEffects: [
        {
          effectId: 0,
          kind: "trash_card",
          visibility: "private_to_side",
          side: "corp",
          sourceDefinitionId: 11025,
          sourceTitle: "Secret Card",
          amount: 1,
        },
      ],
    });

    for (const locale of ["de", "en", "fr"] as const) {
      const [item] = withChroniclePresentationForTest(hidden, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "runner", undefined, translate(locale));
      expect(item?.visibility).toBe("redacted");
      expect(JSON.stringify(item)).not.toContain("Secret Card");
      expect(JSON.stringify(item)).not.toContain(11025);
    }
  });
});
