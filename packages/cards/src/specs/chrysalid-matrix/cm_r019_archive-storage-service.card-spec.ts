import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1056),
    title: "Archive Storage Service",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "A: Run Archives. On success, if Archives is empty, place a Service counter there and take a tag from the Corp.\nWith Service counters, the Corp must trash cards face up. Gain [1] per counter for each card it trashes.\nCorp, A, [1]: Remove a Service counter.\nOnly one unique card per title may be in play. Trash all extra copies.",
    capabilityText: [{capabilityKey:capabilityKey("run_empty_archives_add_service_counter"),actionLabel:"Run the Archives for a Service counter"}],
    localizations: {
      de: {
        title:"Archivierungsdienst",
        rulesText:"A: Run auf das Archiv. Bei Erfolg und leerem Archiv lege dort einen Dienstmarker ab. Die Korp gibt dir dann einen Tag.\nMit Dienstmarkern muss die Korp jede Karte offen trashen. Du erhältst dabei [1] je Marker und Karte.\nKorp, A, [1]: Entferne einen Dienstmarker.\nNur eine einzigartige Karte je Titel im Spiel. Trashe alle überzähligen Kopien.",
        capabilityText:[{capabilityKey:capabilityKey("run_empty_archives_add_service_counter"),actionLabel:"Run aufs Archiv für einen Dienstmarker"}],
      },
      fr: {
        title: "Service de stockage des archives",
        rulesText:
          "A: Effectuez un piratage des Archives. S’il réussit et si les Archives sont vides, placez-y un pion Service et recevez un tag de la Corpo.\nTant qu’il y a des pions Service, la Corpo doit effacer les cartes face visible. Gagnez [1] par pion pour chaque carte qu’elle efface.\nCorpo, A, [1] : retirez un pion Service.\nUne seule carte unique de chaque titre peut être en jeu. Effacez tous les exemplaires supplémentaires.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("run_empty_archives_add_service_counter"),
            actionLabel: "Pirater les Archives pour y placer un pion Service",
          },
        ],
      },
    },
  },
  rules:{schemaVersion:"card-rules-v1",references:[{source:"card_text",reference:"docs/spoiler/chrysalid-matrix.md#cm-r019--archivierungsdienst--archive-storage-service (Chrysalid Matrix 1.1e2, Runner S. 3, Z. 1, Sp. 1)"}]},
  engine:{
    schemaVersion:"card-mechanical-spec-v1",
    characteristics:{
      faction:"onr1996_neutral",subtypes:["position"],
      numeric:{installCost:1,memoryCost:null,rezCost:null,trashCost:null,advancementRequirement:null,agendaPoints:null},
      playCost:null,strength:{kind:"not_applicable"},
    },
    unique:{kind:"unique_by_title",controller:"runner"},
    abilities:[{
      kind:"activated",capabilityKey:capabilityKey("run_empty_archives_add_service_counter"),
      addressability:["plan","action","quote","debug"],timing:"runner_main",
      costs:[{kind:"action",amount:1}],
      effects:[{
        kind:"make_run",target:{kind:"central_server",server:"archives"},
        successfulRunArchiveService:{counterAmount:1,runnerTagAmount:1,runnerCreditsPerCorpTrash:1,corpRemovalClicks:1,corpRemovalCredits:1},
        visibility:"public",
      }],
    }],
  },
  planningAnnotations:{schemaVersion:"card-planning-annotations-v1",card:[{kind:"plan_role",role:"run_pressure"},{kind:"strategic_role",role:"enabler"}],capabilities:[]},
  printings:[{schemaVersion:"printing-spec-v1",printingId:"chrysalid_matrix_cm-r019",setId:"chrysalid-matrix",collectorNumber:"CM-R019",rarity:"uncommon"}],
  publication:{schemaVersion:"card-publication-v1",status:"active"},
} satisfies CardSpec;
