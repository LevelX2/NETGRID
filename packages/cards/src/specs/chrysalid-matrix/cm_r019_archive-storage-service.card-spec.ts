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
      "A: Make a run on the Archives. If run is successful, and if there are no cards in the Archives, put an Service counter in the Archives and the Corp gives you a tag. Each Service counter forces the Corp, whenever it is about to trash a card, to trash that card face-up, and you gain [1]. The Corp may remove an Service counter by taking an action to pay [1].\nOnly one unique card of a particular name can be in play at a time. If for some reason more than one is in play, trash all but one.",
    capabilityText: [{capabilityKey:capabilityKey("run_empty_archives_add_service_counter"),actionLabel:"Run the Archives for a Service counter"}],
    localizations: {
      de: {
        title:"Archivierungsdienst",
        rulesText:"A: Führe einen Run auf das Archiv durch. Ist der Run erfolgreich und das Archiv leer, lege einen Dienstmarker ins Archiv und die Korp gibt dir einen Tag.\nJeder Dienstmarker zwingt die Korp, jede Karte, die sie trashen will, offen zu trashen, und bringt dir dabei [1].\nDie Korp darf eine Aktion ausgeben und [1] zahlen, um einen Dienstmarker zu entfernen.\nEs darf jeweils nur eine einzigartige Karte desselben Namens im Spiel sein. Sind mehrere im Spiel, trashe alle bis auf eine.",
        capabilityText:[{capabilityKey:capabilityKey("run_empty_archives_add_service_counter"),actionLabel:"Run aufs Archiv für einen Dienstmarker"}],
      },
      fr: {
        title:"Service de stockage des archives",
        rulesText:"A : Lancez une intrusion sur les Archives. Si elle réussit et si les Archives sont vides, placez-y un pion Service et la Corpo vous donne un tag. Pour chaque pion Service, la Corpo doit détruire face visible chaque carte qu’elle détruit, et vous gagnez [1]. La Corpo peut retirer un pion Service en dépensant une action et [1].\nUn seul exemplaire d’une carte unique donnée peut être en jeu. S’il y en a plusieurs, détruisez-les tous sauf un.",
        capabilityText:[{capabilityKey:capabilityKey("run_empty_archives_add_service_counter"),actionLabel:"Attaquer les Archives pour y placer un pion Service"}],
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
