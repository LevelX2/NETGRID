import {
  isCanonicalCapabilityId,
  type CanonicalCapabilityId,
} from "@netgrid/shared";
import type { LegalAction } from "../lib/presented-player-view";

import {
  actionPresentationNoun,
  actionPresentationText,
} from "./action-presentation";
import type { AppLocale } from "./locale";

const BBS_PAYOUT_CAPABILITY_ID: CanonicalCapabilityId = 635;

export type CardCapabilityActionTranslationCatalog = Readonly<
  Partial<Record<CanonicalCapabilityId, string>>
>;

const DE_CARD_CAPABILITY_ACTION_TRANSLATIONS = {
  4: "Run beenden",
  8: "Als Agenda werten",
  36: "ICE-Stärke verdoppeln",
  37: "ICE-Stärke verdoppeln",
  170: "Subroutine kopieren",
  171: "Subroutine kopieren",
  173: "Karte ziehen",
  176: "Entwicklungsmarker in Run-Credits umwandeln",
  440: "3 Credits hinterlegen",
  441: "Alle hinterlegten Credits nehmen",
  731: "Lastregler: +4 Stärke für diese Begegnung",
  742: "Ziehe 2 Karten",
  751: "Trace endgültig erfolglos beenden",
  753: "Offene Node oder offenes Upgrade aus Archives installieren",
  758: "Programm vor der Begegnung installieren",
  759: "Erhalte 2 Credits",
  760: "Erhalte 4 Credits und beginne einen Run",
  765: "Installiertes Programm gegen Handprogramm austauschen",
  771: "Programm ohne Icebreaker suchen",
  772: "Offenes Programm aus dem Heap zurückholen",
  811: "Installierte Runner-Ressource trashen",
  778: "Bruchlinie: −3 ICE-Stärke für diese Begegnung",
  781: "Ungerezztes ICE exposen",
  782: "Bis zu zwei ICE beim Runstart exposen",
  783: "Run mit ICE-Stärkereduktion",
  784: "Run auf HQ oder R&D für Zugriff oder Credits",
  785: "Run auf HQ oder R&D mit einem Zusatzzugriff",
  786: "Ziehe 2, dann wirf 1 ab",
  788: "Lege eine offene Nichtagenda aus Archives unter R&D",
  792: "Wartung von ein oder zwei anderen Karten durchführen",
  798: "Helix R-4: Erhalte 2 Credits",
  801: "Oberste F&E-Karten ordnen, dann 1 ziehen",
  803: "Run auf F&E und vor Zugriffen die obersten 3 Karten ordnen",
  804: "Narkose: Das gerade passierte ICE derezzen",
  806: "Lastregler: allen Verschleiß eines örtlichen ICE entfernen",
  807: "Gerezztes ICE von einem anderen Fort verschieben",
  871: "Verbindung um 1 erhöhen",
  872: "Basisverbindung 2 verwenden",
  877: "Erhalte 2 Credits",
  878: "Überlastung für +3 Trace-Basisstärke",
} as const satisfies CardCapabilityActionTranslationCatalog;

const EN_CARD_CAPABILITY_ACTION_TRANSLATIONS = {
  4: "Data Fort Remapping: End the run",
  36: "Sterdroid: double ICE strength",
  37: "Sterdroid: double ICE strength",
  71: "Protected Resources: deposit credits",
  72: "Protected Resources: withdraw credits",
  104: "Choose X for rez",
  103: "Deal 2 net damage",
  102: "End the run",
  167: "Rez LDL Traffic Analyzers during the trace",
  168: "LDL Traffic Analyzers: spend 1 advancement counter for 5 temporary credits",
  187: "Select ICE",
  185: "Break sentry subroutine",
  186: "+1 strength",
  208: "Choose breaker subtype",
  206: "Change breaker subtype",
  205: "Break a subroutine of the selected subtype",
  207: "+1 strength",
  251: "Back Door to Rivals: use base link 2",
  252: "Back Door to Rivals: +1 link",
  259: "Deck, The: use base link 5",
  260: "Deck, The: +1 link",
  268: "Runner Sensei: use base link 4",
  269: "Runner Sensei: +1 link",
  273: "Swiss Bank Account: take 2 credits",
  272: "Swiss Bank Account: take 6 credits",
  278: "Baedeker’s Net Map: use base link 1",
  279: "Baedeker’s Net Map: +1 link",
  280: "Bakdoor™: use base link 3",
  281: "Bakdoor™: +1 link",
  431: "Access to Arasaka: use base link 4",
  432: "Access to Arasaka: +1 link",
  433: "Access to Kiribati: use base link 1",
  434: "Access to Kiribati: +1 link",
  436: "Back Door to Hilliard: use base link 2",
  437: "Back Door to Hilliard: +1 link",
  438: "Back Door to Orbital Air: use base link 2",
  439: "Back Door to Orbital Air: +1 link",
  440: "Broker: place 3 credits on Broker",
  441: "Broker: take all credits from Broker",
  462: "Ronin Around: search the top of the Stack for hardware",
  461: "Ronin Around: expose an installed Corp card",
  469: "Submarine Uplink: use base link 4",
  470: "Submarine Uplink: +1 link",
  641: "Department of Truth Enhancement: place 3 credits on this card",
  642: "Department of Truth Enhancement: take all hosted credits",
  665: "Vapor Ops: spend 1 advancement counter for 1 credit",
  666: "Vapor Ops: move an advancement counter",
  731: "Load Regulator: +4 strength for this encounter",
  742: "Draw 2 cards",
  751: "End this trace unsuccessfully",
  753: "Install a face-up node or upgrade from Archives",
  758: "Install a program before the encounter",
  759: "Gain 2 credits",
  760: "Gain 4 credits and initiate a run",
  765: "Swap an installed program for a program from hand",
  771: "Find a non-icebreaker program",
  772: "Recover a face-up program from the heap",
  811: "Trash an installed Runner resource",
  778: "Faultline: −3 ice strength for this encounter",
  781: "Expose an unrezzed piece of ice",
  782: "Expose up to two ice at run start",
  783: "Run with an encounter strength reduction",
  784: "Run on HQ or R&D for access or credits",
  785: "Run on HQ or R&D for one extra access",
  786: "Draw 2, then discard 1",
  788: "Put a face-up non-agenda from Archives under R&D",
  792: "Perform maintenance on one or two other cards",
  798: "Helix R-4: Gain 2 credits",
  801: "Arrange the top R&D cards, then draw 1",
  803: "Run on R&D and arrange its top 3 cards before accessing",
  804: "Narcosis: Derez the just-passed ice",
  806: "Load Regulator: remove all wear from one local ice",
  807: "Move rezzed ice from another fort",
  871: "Increase link by 1",
  872: "Use base link 2",
  877: "Gain 2 credits",
  878: "Overload for +3 trace base strength",
} as const satisfies CardCapabilityActionTranslationCatalog;

const FR_CARD_CAPABILITY_ACTION_TRANSLATIONS = {
  4: "Data Fort Remapping : Mettre fin au piratage",
  36: "Sterdroid : doubler la force de la glace",
  37: "Sterdroid : doubler la force de la glace",
  71: "Protected Resources : déposer des crédits",
  72: "Protected Resources : retirer des crédits",
  104: "Choisir X pour le rezzage",
  103: "Infliger 2 dégâts réseau",
  102: "Mettre fin au piratage",
  167: "Rezzer LDL Traffic Analyzers pendant la Trace",
  168: "LDL Traffic Analyzers : dépenser 1 pion Avancement pour 5 crédits temporaires",
  187: "Choisir une glace",
  185: "Neutraliser une routine de sentinelle",
  186: "+1 force",
  208: "Choisir un sous-type de brise-glace",
  206: "Changer le sous-type de brise-glace",
  205: "Neutraliser une routine du sous-type choisi",
  207: "+1 force",
  251: "Back Door to Rivals : utiliser le Link de base 2",
  252: "Back Door to Rivals : +1 Link",
  259: "Deck, The : utiliser le Link de base 5",
  260: "Deck, The : +1 Link",
  268: "Runner Sensei : utiliser le Link de base 4",
  269: "Runner Sensei : +1 Link",
  273: "Swiss Bank Account : prendre 2 crédits",
  272: "Swiss Bank Account : prendre 6 crédits",
  278: "Baedeker’s Net Map : utiliser le Link de base 1",
  279: "Baedeker’s Net Map : +1 Link",
  280: "Bakdoor™ : utiliser le Link de base 3",
  281: "Bakdoor™ : +1 Link",
  431: "Access to Arasaka : utiliser le Link de base 4",
  432: "Access to Arasaka : +1 Link",
  433: "Access to Kiribati : utiliser le Link de base 1",
  434: "Access to Kiribati : +1 Link",
  436: "Back Door to Hilliard : utiliser le Link de base 2",
  437: "Back Door to Hilliard : +1 Link",
  438: "Back Door to Orbital Air : utiliser le Link de base 2",
  439: "Back Door to Orbital Air : +1 Link",
  440: "Broker : placer 3 crédits sur Broker",
  441: "Broker : prendre tous les crédits de Broker",
  462: "Ronin Around : chercher un matériel au sommet de la pile",
  461: "Ronin Around : exposer une carte Corpo installée",
  469: "Submarine Uplink : utiliser le Link de base 4",
  470: "Submarine Uplink : +1 Link",
  641: "Department of Truth Enhancement : placer 3 crédits sur cette carte",
  642: "Department of Truth Enhancement : prendre tous les crédits hébergés",
  665: "Vapor Ops : dépenser 1 pion Avancement pour 1 crédit",
  666: "Vapor Ops : déplacer un pion Avancement",
  731: "Load Regulator : +4 de force pour cette rencontre",
  742: "Piocher 2 cartes",
  751: "Terminer définitivement cette Trace sans succès",
  753: "Installer un nœud ou une extension face visible depuis les Archives",
  758: "Installer un programme avant la rencontre",
  759: "Gagner 2 crédits",
  760: "Gagner 4 crédits et lancer un piratage",
  765: "Échanger un programme installé contre un programme en main",
  771: "Chercher un programme qui n’est pas un brise-glace",
  772: "Récupérer un programme face visible dans le Tas",
  811: "Effacer une ressource installée du Runner",
  778: "Faultline : −3 de force pour la glace pendant cette rencontre",
  781: "Exposer une glace non activée",
  782: "Exposer jusqu’à deux glaces au début du piratage",
  783: "Lancer un piratage avec réduction de force pendant une rencontre",
  784: "Pirater HQ ou la R&D pour accéder aux cartes ou gagner des crédits",
  785: "Pirater HQ ou la R&D pour accéder à une carte supplémentaire",
  786: "Piocher 2 cartes, puis en défausser 1",
  788: "Placer une carte face visible hors agenda des Archives sous la R&D",
  792: "Effectuer la maintenance d’une ou deux autres cartes",
  798: "Helix R-4 : Gagner 2 crédits",
  801: "Réordonner les premières cartes de la R&D, puis en piocher 1",
  803: "Pirater la R&D et réordonner ses 3 premières cartes avant d’y accéder",
  804: "Narcosis : Désactiver la glace qui vient d’être franchie",
  806: "Load Regulator : retirer tous les marqueurs de tension d’une glace locale",
  807: "Déplacer une glace activée depuis un autre serveur",
  871: "+1 Link",
  872: "Utiliser le Link de base 2",
  877: "Gagner 2 crédits",
  878: "Surcharger pour +3 à la force de base de la Trace",
} as const satisfies CardCapabilityActionTranslationCatalog;

export const CARD_CAPABILITY_ACTION_TRANSLATION_CATALOGS: Readonly<
  Record<AppLocale, CardCapabilityActionTranslationCatalog>
> = {
  de: DE_CARD_CAPABILITY_ACTION_TRANSLATIONS,
  en: EN_CARD_CAPABILITY_ACTION_TRANSLATIONS,
  fr: FR_CARD_CAPABILITY_ACTION_TRANSLATIONS,
};

export function cardCapabilityIdForAction(
  action: Pick<LegalAction, "abilityRef" | "payload">,
): CanonicalCapabilityId | null {
  const abilityRefId = action.abilityRef?.sourceAbilityId;
  const payloadId = action.payload?.cardImplementationAbilityId;
  if (
    (abilityRefId !== undefined && !isCanonicalCapabilityId(abilityRefId)) ||
    (payloadId !== undefined && !isCanonicalCapabilityId(payloadId))
  ) {
    return null;
  }
  if (
    isCanonicalCapabilityId(abilityRefId) &&
    isCanonicalCapabilityId(payloadId) &&
    abilityRefId !== payloadId
  ) {
    return null;
  }
  return abilityRefId ?? payloadId ?? null;
}

const COMPACT_CARD_CAPABILITY_LABELS: Readonly<
  Record<AppLocale, CardCapabilityActionTranslationCatalog>
> = {
  de: { 753: "Aus Archives installieren" },
  en: { 753: "Install from Archives" },
  fr: { 753: "Installer depuis les Archives" },
};

export function localizedCardCapabilityActionHelp(
  action: Pick<LegalAction, "abilityRef" | "payload">,
  locale: AppLocale,
): string | null {
  const capabilityId = cardCapabilityIdForAction(action);
  return capabilityId && COMPACT_CARD_CAPABILITY_LABELS[locale][capabilityId]
    ? (CARD_CAPABILITY_ACTION_TRANSLATION_CATALOGS[locale][capabilityId] ??
        null)
    : null;
}

export function localizedCardCapabilityActionLabel(
  action: Pick<
    LegalAction,
    "type" | "abilityRef" | "payload" | "source" | "costs"
  >,
  locale: AppLocale,
): string | null {
  if (action.payload?.hostedCreditPoolGroupSize !== undefined) {
    const amount = action.payload.hostedCreditAddAmount;
    if (
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount < 0
    )
      throw Error("hosted_reserve_action_amount_missing");
    return actionPresentationText(locale, "actionLoadHostedReserve", {
      amount,
    });
  }
  if (
    action.type === "play_operation" &&
    action.payload?.onPlaySelection === true
  ) {
    const kind = action.payload.cardImplementationEffectKind;
    const amount =
      kind === "gain_credits"
        ? action.payload.gainCreditsAmount
        : action.payload.damageAmount;
    if (
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount <= 0
    )
      throw Error("on_play_selection_presentation_amount_missing");
    if (kind === "gain_credits")
      return actionPresentationText(locale, "actionPlayGainCredits", {
        amount,
      });
    if (kind === "damage" && action.payload.damageRecipient === "runner") {
      const key = {
        meat: "actionPlayMeatDamage",
        net: "actionPlayNetDamage",
        core: "actionPlayCoreDamage",
      } as const;
      const damage = action.payload.damageType;
      if (damage === "meat" || damage === "net" || damage === "core")
        return actionPresentationText(locale, key[damage], { amount });
    }
    throw Error("on_play_selection_presentation_effect_missing");
  }
  // Granted pre-encounter installs keep the shared host/payment/replace modes.
  if (
    action.type === "install_card" &&
    action.payload?.preEncounterInstallSourceId !== undefined
  )
    return null;
  if (
    action.payload?.cardImplementationEffectKind ===
      "distribute_advancement_counters" &&
    action.payload.advancementCounterChoiceMode === "single_target"
  ) {
    const amount = action.payload.advancementCounterAmount;
    if (
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount <= 0
    )
      throw new Error("card_action_advancement_amount_missing");
    const prefix = action.costs.some(
      (cost) => cost.maintenanceSourceCardId === action.source,
    )
      ? actionPresentationText(locale, "actionEnterMaintenance") + ": "
      : "";
    return (
      prefix +
      actionPresentationText(locale, "actionPlaceAdvancementOnOneCard", {
        amount,
      })
    );
  }
  if (
    action.type === "activated_card_ability" &&
    action.payload?.cardImplementationEffectKind === "draw_cards"
  ) {
    const amount = action.payload.drawCardsAmount;
    if (
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount < 0
    )
      throw new Error("card_action_draw_amount_missing");
    return actionPresentationText(
      locale,
      action.payload.cardImplementationTrashSourceCost === true
        ? "actionTrashSourceAndDraw"
        : "choiceDrawCards",
      { amount },
    );
  }
  const capabilityId = cardCapabilityIdForAction(action);
  if (
    action.type === "activated_card_ability" &&
    capabilityId === BBS_PAYOUT_CAPABILITY_ID
  ) {
    const count = action.payload?.hostedCreditTakeAmount;
    if (typeof count !== "number" || !Number.isSafeInteger(count) || count < 1)
      throw new Error(
        `card_action_invalid_hosted_credit_take_amount:${capabilityId}`,
      );
    return actionPresentationText(locale, "actionTakeCreditsFromThisCard", {
      card: "BBS Whispering Campaign",
      count,
      credits: actionPresentationNoun(locale, "credit", count),
    });
  }
  return capabilityId
    ? (COMPACT_CARD_CAPABILITY_LABELS[locale][capabilityId] ??
        localizedCardCapabilityLabel(capabilityId, locale))
    : null;
}

export function localizedCardCapabilityLabel(
  capabilityId: CanonicalCapabilityId,
  locale: AppLocale,
): string | null {
  return (
    CARD_CAPABILITY_ACTION_TRANSLATION_CATALOGS[locale][capabilityId] ?? null
  );
}
