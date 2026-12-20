import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1319),
    title: "Scrap Eater",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you rez Scrap Eater, host up to 4 pieces of ice from Archives here faceup. Each hosted piece of ice gives Scrap Eater +1 strength.\n→ You may remove a hosted piece of ice from the game to trash 1 installed Runner program of your choice.\n→ End the run.\nWhen Scrap Eater leaves its installation, return its remaining hosted ice to Archives faceup.",
    localizations: {
      fr: {
        title: "Dévoreur de ferraille",
        rulesText:
          "Lorsque vous rezzez « Dévoreur de ferraille », hébergez-y jusqu’à 4 glaces des Archives, face visible. Chacune donne +1 en force à « Dévoreur de ferraille ».\n→ Vous pouvez retirer de la partie une glace hébergée pour effacer 1 programme installé du Runner, à votre choix.\n→ Mettez fin au piratage.\nLorsque « Dévoreur de ferraille » cesse d’être installé, renvoyez ses glaces hébergées restantes face visible dans les Archives.",
      },
      de: {
        title: "Schrottfresser",
        rulesText:
          "Lege beim Rezzen bis zu 4 ICE aus dem Archiv offen unter Schrottfresser. Jedes davon gibt ihm +1 Stärke.\n→ Du darfst 1 darunter liegendes ICE aus dem Spiel entfernen, um 1 installiertes Runnerprogramm deiner Wahl zu trashen.\n→ Beende den Run.\nVerlässt Schrottfresser die Installation, lege die verbliebenen ICE offen ins Archiv.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "maintenance-window-166:847233424b09f75f301362ba7086cfe38c5f5eaf:E4",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["sentry", "killer"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 7,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 3 },
    },
    corpArchivesIceHost: {
      kind: "faceup_archives_ice_at_rez",
      maximumPerRez: 4,
      strengthPerHostedIce: 1,
      visibility: "public",
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("burn_hosted_ice_trash_program"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "corp_burn_hosted_ice_trash_program",
      },
      {
        capabilityKey: capabilityKey("subroutine_end_the_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c81",
      setId: "maintenance-window",
      collectorNumber: "MW-C81",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
