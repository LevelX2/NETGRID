import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { createGameAfterSetup, getPlayerView } from "@netgrid/engine";
import type {
  LegalAction,
  PublicGameEvent,
  VisibleCard,
} from "@netgrid/shared";
import type { ReactNode } from "react";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { AiPacingControls } from "../features/debug/AiPacingControls";
import { AccessRevealModal } from "../features/actions/AccessReviewModals";
import { accessRevealFromLatestEvent } from "../features/actions/access-review-derivation";
import { SparePartBoard } from "../features/game-board/spare-part-board.fixture";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";

const messages = { de, en, fr };
const noop = () => {};
const state = createGameAfterSetup({ seed: "match-surface-language" });
const event: PublicGameEvent = {
  eventId: 1,
  type: "action",
  stateVersionBefore: 1,
  stateVersionAfter: 2,
  stateHashAfter: "test",
  publicPayload: {
    actionType: "access_card",
    actor: "runner",
    serverLabel: "R&D",
    accessOrigin: "rd",
    cardDefinitionId: 637,
    title: "South Ring Exchange",
    cardType: "asset",
    serverCardOrigin: "rd",
    currentAccessGroup: "server_cards",
    serverCardsAccessed: 1,
    serverCardsTotal: 1,
    installedUpgradesAccessed: 0,
    installedUpgradesTotal: 0,
    accessIndex: 0,
    effectiveAccessCount: 1,
  },
};
const actions: LegalAction[] = (
  ["trash_accessed_card", "decline_trash"] as const
).map((type) => ({
  actionId: type,
  side: "runner",
  type,
  label: "Unübersetzter Aktionstext",
  source: "game_rule",
  timingPoint: "access.resolve_card",
  costs: [],
  targetRequirements: [],
  visibility: "public",
  expiresAtStateVersion: 2,
}));
const details = {
  637: {
    catalogCardId: 637,
    side: "corp" as const,
    title: "South Ring Exchange",
    type: "asset",
    subtypes: [],
    text: "",
    setId: "test",
    setName: "Test",
    collectorNumber: "637",
    numeric: { trashCost: 2 },
  },
};

for (const locale of ["de", "en", "fr"] as const) {
  const render = (child: ReactNode) =>
    renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <CatalogCardPresentationsProvider value={{}}>
          {child}
        </CatalogCardPresentationsProvider>
      </IntlProvider>,
    )
      .replace(/<[^>]+>/gu, " ")
      .replaceAll("&amp;", "&")
      .replace(/\s+/gu, " ");

  it("renders simulation controls and pacing hints in " + locale, () => {
    const labels = {
      de: ["Einzelschritt", "Pause", "Weiter", "Schnell"],
      en: ["Single step", "Pause", "Resume", "Fast"],
      fr: ["Pas à pas", "Pause", "Reprendre", "Rapide"],
    }[locale];
    for (const mode of ["manual", "paced", "fast"] as const) {
      const html = render(
        <AiPacingControls
          presentation={{ canAdvanceAi: true, pacingMode: mode }}
          mode={mode}
          connection="online"
          observerMode
          onAdvance={noop}
          onMode={noop}
        />,
      );
      for (const label of labels) expect(html).toContain(label);
      expect(html).toContain(messages[locale].Settings.aiPacing.hint[mode]);
    }
  });
  it("shows localized rig groups on both sides in " + locale, () => {
    const rig: VisibleCard[] = (
      ["program", "hardware", "resource"] as const
    ).map((type) => ({ type, known: true, instanceId: type, title: type }));
    for (const side of ["corp", "runner"] as const) {
      const view = getPlayerView(state, side);
      const runner = side === "runner" ? view.own : view.opponent;
      runner.rig = rig;
      const html = render(<SparePartBoard view={view} selected="" />);
      for (const label of {
        de: ["Programme", "Hardware", "Ressourcen"],
        en: ["Programs", "Hardware", "Resources"],
        fr: ["Programmes", "Matériel", "Ressources"],
      }[locale])
        expect(html).toContain(label);
    }
  });
  it(
    "renders an R&D access from the acting and observing side in " + locale,
    () => {
      const access = (side: "runner" | "corp") =>
        render(
          <AccessRevealModal
            reveal={
              accessRevealFromLatestEvent(
                event,
                details,
                side === "runner" ? actions : [],
                side,
              )!
            }
            displayMode="text-card"
            disabled={false}
            onAction={noop}
            onDismiss={noop}
          />,
        );
      const own = access("runner"),
        other = access("corp");
      const expected = {
        de: [
          "Du hast auf eine Karte in F&E zugegriffen.",
          "Du kannst diese Karte jetzt trashen",
          "Aus F&E trashen",
          "Nicht trashen – Zugriff beenden",
          "Der Runner hat auf eine Karte in F&E zugegriffen.",
          "Der Runner entscheidet jetzt",
        ],
        en: [
          "You accessed a card in R&D.",
          "You can trash this card",
          "Trash from R&D",
          "Do not trash – end access",
          "The Runner accessed a card in R&D.",
          "The Runner is deciding",
        ],
        fr: [
          "Vous avez accédé à une carte dans la R&D.",
          "Vous pouvez effacer cette carte",
          "Effacer – R&D",
          "Ne pas effacer – terminer l’accès",
          "Le Runner a accédé à une carte dans la R&D.",
          "Le Runner décide",
        ],
      }[locale];
      for (const label of expected.slice(0, 4)) expect(own).toContain(label);
      for (const label of expected.slice(4)) expect(other).toContain(label);
      expect(own).not.toContain("Unübersetzter Aktionstext");
      if (locale !== "de")
        expect(own + other).not.toMatch(
          /F&E|zugegriffen|Zugriff|Du hast|getrasht/,
        );
    },
  );

  it(
    "keeps the source, progress and payment text localized in " + locale,
    () => {
      const show = (
        origin: string,
        serverLabel: string,
        extra: Record<string, unknown> = {},
      ) => {
        const reveal = accessRevealFromLatestEvent(
          {
            ...event,
            publicPayload: {
              actionType: "access_card",
              actor: "runner",
              cardDefinitionId: 637,
              title: "South Ring Exchange",
              serverLabel,
              accessOrigin: origin,
              ...extra,
            },
          },
          details,
          [],
          "runner",
        )!;
        return render(
          <AccessRevealModal
            reveal={reveal}
            displayMode="text-card"
            disabled={false}
            onAction={noop}
            onDismiss={noop}
          />,
        );
      };
      expect(show("hq", "HQ")).toContain(
        {
          de: "Zufällige HQ-Handkarte",
          en: "Random card from HQ",
          fr: "Carte aléatoire du QG",
        }[locale],
      );
      expect(show("central_root", "HQ")).toContain(
        {
          de: "Du hast auf ein Root-Upgrade im HQ-Root zugegriffen.",
          en: "You accessed an upgrade in the root of HQ.",
          fr: "Vous avez accédé à une amélioration à la racine du serveur QG.",
        }[locale],
      );
      expect(show("archives", "Archives")).toContain(
        {
          de: "Du hast auf eine Karte im Archiv zugegriffen.",
          en: "You accessed a card in Archives.",
          fr: "Vous avez accédé à une carte dans les Archives.",
        }[locale],
      );
      const ambush = show("rd", "R&D", {
        ambushPaymentChoiceOpened: true,
        ambushPaymentAmount: 2,
      });
      expect(ambush).toContain(
        {
          de: "2 Credits für den Access-Ambush",
          en: "pay 2 credits for the ambush",
          fr: "payer ou non 2 crédits pour l’embuscade",
        }[locale],
      );
      const damage = show("rd", "R&D", {
        flatline: true,
        damageResolved: true,
        damageAmount: 2,
        damageType: "net",
        runnerGripBefore: 1,
      });
      expect(damage).toContain(
        {
          de: "vorher hattest du 1 Handkarte",
          en: "you had 1 card in grip",
          fr: "vous aviez 1 carte en main",
        }[locale],
      );
    },
  );
}
