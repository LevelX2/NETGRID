import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import type { PublicGameEvent, Side } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";

import {
  formatChronicleEffectItems,
  formatChronicleEvent,
  type ChronicleTranslate,
} from "./chronicle";
import type { AppLocale } from "../../i18n/locale";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import type { CardLanguage } from "../settings/settings-model";
import { ChroniclePanel, chronicleContextByEventId } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  537: { title: "Hacker Tracker Central" },
  541: { title: "Investment Firm" },
  649: { title: "Switch It On, Please", type: "operation" },
  650: {
    title: "Hot-Plug Bay",
    type: "hardware",
    localizations: {
      de: { title: "Wechselschacht", rulesText: "Deutscher Regeltext." },
    },
  },
};

function event(
  actionType: string,
  payload: Record<string, unknown>,
): PublicGameEvent {
  return {
    eventId: 1,
    type: actionType,
    stateVersionBefore: 3,
    stateVersionAfter: 4,
    publicPayload: { actor: "runner", actionType, ...payload },
  };
}

function items(
  entry: PublicGameEvent,
  cardLanguage: CardLanguage,
  locale: AppLocale = "de",
  viewer: Side = "runner",
) {
  const translate = createTranslator({
    locale,
    messages: messages[locale],
    namespace: "Chronicle",
  }) as unknown as ChronicleTranslate;
  const context = chronicleContextByEventId(
    [entry],
    {},
    {
      cardLanguage,
      cardPresentationsById: presentations,
      translate,
    },
  )[entry.eventId]!;
  return [
    formatChronicleEvent(entry, viewer, { ...context, translate }),
    ...withChroniclePresentationForTest(entry, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, context.cardPresentationsById, translate),
  ];
}

function visibleCopy(item: ReturnType<typeof formatChronicleEvent>) {
  return [item.title, item.description, item.cardTitle, item.cardText, ...item.cardDetailLines, ...item.chips].filter(Boolean).join(" ");
}

describe("chronicle names follow the displayed card language", () => {
  it.each(["de", "en", "fr"] as const)(
    "uses the German card name for ability details in a %s interface",
    (locale) => {
      const [item] = items(
        event("trigger_ability", {
          sourceDefinitionId: 650,
          sourceTitle: "Hot-Plug Bay",
        }),
        "de",
        locale,
      );
      expect(item!.title).toContain("Wechselschacht");
      expect(item!.cardTitle).toBe("Wechselschacht");
      expect(visibleCopy(item!)).not.toContain("Hot-Plug Bay");
    },
  );

  it("uses printed names for effect sources, targets and counters", () => {
    const result = items(
      event("continue_run", {
        resolvedEffects: [
          {
            effectId: 0,
            kind: "counter_change",
            visibility: "public",
            sourceDefinitionId: 649,
            sourceTitle: "Switch It On, Please",
            cardDefinitionId: 650,
            cardTitle: "Hot-Plug Bay",
            counterType: "shell",
            counterMutation: {
              schemaVersion: "public-counter-mutation-v1",
              operation: "remove",
              counterType: "shell",
              scope: { kind: "public_card", side: "runner", cardInstanceId: "bay" },
              before: 3, amount: 1, after: 2,
            },
            removedCounterAmount: 1,
            remainingCounters: 2,
          },
          {
            effectId: 1,
            kind: "score_agenda",
            visibility: "public",
            sourceDefinitionId: 649,
            sourceTitle: "Switch It On, Please",
            cardDefinitionId: 406,
            cardTitle: "Corporate Downsizing",
          },
        ],
      }),
      "de",
    );
    expect(result[1]!.title).toContain("Einmal einschalten, bitte");
    expect(result[1]!.title).toContain("Wechselschacht");
    expect(result[1]).toMatchObject({
      cardDefinitionId: 649,
      cardTitle: "Einmal einschalten, bitte",
    });
    expect(result[2]!.title).toContain("Personalabbau");
    expect(result[2]!.cardTitle).toBe("Personalabbau");
    expect(result.map(visibleCopy).join(" ")).not.toMatch(
      /Switch It On, Please|Hot-Plug Bay|Corporate Downsizing/,
    );
  });

  it("uses the same name for a played card and its merged outcome", () => {
    const [item] = items(
      event("play_operation", {
        actor: "corp",
        cardDefinitionId: 649,
        title: "Switch It On, Please",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "gain_credits",
            visibility: "public",
            side: "corp",
            sourceDefinitionId: 649,
            sourceTitle: "Switch It On, Please",
            amount: 2,
            reason: "card_resolver",
          },
        ],
      }),
      "de",
    );
    expect(item!.title).toContain("Einmal einschalten, bitte");
    expect(visibleCopy(item!)).not.toContain("Switch It On, Please");
  });

  it.each([false, true])(
    "uses the printed ICE name when breaking a subroutine (run ends: %s)",
    (endsRun) => {
      const [item] = items(
        event("break_subroutine", {
          sourceDefinitionId: 629,
          sourceTitle: "Lattice",
          targetIceDefinitionId: 655,
          targetIceTitle: "Layered Wall",
          subroutineIndex: 0,
          ...(endsRun ? { breakerEndsRunAfterBreak: true } : {}),
        }),
        "de",
      );
      expect(item!.title).toContain("Schichtwall");
      expect(visibleCopy(item!)).not.toContain("Layered Wall");
    },
  );

  it("uses printed names in publicly revealed card lists", () => {
    const entry = event("resolve_choice", {
      sourceDefinitionId: 406,
      sourceTitle: "Corporate Downsizing",
      hiddenZoneAction: "scored_agenda_hq_agenda_shuffle_credits",
      shownCount: 1,
      shuffledIntoRndCount: 1,
      gainedCredits: 8,
      combinedAgendaPoints: 2,
      publicRevealDefinitionIds: "648",
      publicRevealTitles: ["For a Brighter Future"],
    });
    const [item] = items(entry, "de");
    expect(item!.description).toContain("Für eine bessere Zukunft");
    expect(visibleCopy(item!)).not.toMatch(
      /Corporate Downsizing|For a Brighter Future/,
    );
    for (const locale of ["de", "en", "fr"] as const) {
      for (const viewer of ["runner", "corp"] as const) {
        for (const [language, title] of [
          ["de", "Für eine bessere Zukunft"],
          ["en", "For a Brighter Future"],
        ] as const) {
          const [localized] = items(entry, language, locale, viewer);
          expect(localized!.description).toContain(title);
        }
      }
    }
  });

  it("keeps a scored agenda public while its following HQ choice is hidden", () => {
    const [item] = items(
      event("score_agenda", {
        actor: "corp",
        cardDefinitionId: 406,
        hiddenZoneBarrier: true,
        hiddenZoneAction: "scored_agenda_hq_agenda_shuffle_credits_choice",
      }),
      "de",
    );
    expect(item!.title).toContain("Personalabbau");
    expect(item!.cardTitle).toBe("Personalabbau");
    expect(item!.visibility).toBe("public");
  });

  it("switches existing entries without changing event or catalog data", () => {
    const entry = event("trigger_ability", {
      sourceDefinitionId: 650,
      sourceTitle: "Hot-Plug Bay",
    });
    const before = JSON.stringify({ entry, presentations });
    for (const [language, title] of [
      ["de", "Wechselschacht"],
      ["en", "Hot-Plug Bay"],
      ["fr", "Baie de branchement à chaud"],
      ["de", "Wechselschacht"],
    ] as const) {
      expect(items(entry, language)[0]!.cardTitle).toBe(title);
    }
    expect(JSON.stringify({ entry, presentations })).toBe(before);
  });

  it.each([
    ["fr", "en", "Investment Firm", "Hacker Tracker Central"],
    ["de", "fr", "Société d’investissement", "Centrale de traque des pirates"],
    ["en", "de", "Investmentgesellschaft", "Hacker-Ortungszentrale"],
  ] as const)(
    "uses the %s UI with %s cards for implicit public names",
    (locale, language, firm, tracker) => {
      const gain = event("play_operation", {
        actor: "corp",
        creditGainReplacement: {
          opened: {
            choiceId: "allocation",
            sourceDefinitionId: 649,
            requestedCredits: 2,
          },
        },
      });
      const trace = event("resolve_choice", {
        traceStep: "runner_bid",
        traceSuccessful: true,
        traceValue: 3,
        runnerStrength: 1,
        hackerTrackerCountersAdded: 1,
      });
      expect(items(gain, language, locale)[0]!.title).toContain(firm);
      expect(items(trace, language, locale)[0]!.title).toContain(tracker);
    },
  );

  it("retains English when no translated card name exists", () => {
    const [item] = items(
      event("install_card", {
        cardDefinitionId: 2,
        title: "Catalog Preview Resource",
      }),
      "de",
    );
    expect(item!.cardTitle).toBe("Catalog Preview Resource");
    expect(item!.title).toContain("Catalog Preview Resource");
  });

  it("keeps hidden identities out of localized entries", () => {
    const result = items(
      event("install_card", {
        actor: "corp",
        cardDefinitionId: 650,
        title: "Hot-Plug Bay",
        hiddenZoneBarrier: true,
        redactedKind: "installed_card",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "draw_cards",
            visibility: "hidden_info_barrier",
            sourceDefinitionId: 650,
            sourceTitle: "Hot-Plug Bay",
            amount: 1,
          },
        ],
      }),
      "de",
    );
    for (const item of result) {
      expect(item.cardTitle).toBeUndefined();
      expect(item.cardDefinitionId).toBeUndefined();
      expect(JSON.stringify(item)).not.toMatch(/Wechselschacht|Hot-Plug Bay/);
    }
  });

  it("renders the German name in the chronicle without waiting for card details", () => {
    const html = renderToStaticMarkup(
      <IntlProvider locale="en" messages={en} timeZone="UTC">
        <ChroniclePanel
          events={[
            event("trigger_ability", {
              sourceDefinitionId: 650,
              sourceTitle: "Hot-Plug Bay",
            }),
          ]}
          side="runner"
          cardDetailsById={{}}
          cardPresentationsById={presentations}
          cardLanguage="de"
          displayMode="text-card"
          detailMode="simple"
          onFocusCard={() => {}}
        />
      </IntlProvider>,
    );
    expect(html).toContain("Wechselschacht");
    expect(html).not.toContain("Hot-Plug Bay");
  });
});
