import {cardDefinitionId,capabilityKey,type CardSpec} from "../..";

export const cardSpec={
  schemaVersion:"card-spec-v1",
  identity:{cardDefinitionId:cardDefinitionId(1061),title:"Headmaster, Wilson Memorial Academy",side:"runner",cardType:"resource"},
  text:{
    schemaVersion:"canonical-card-text-v1",
    rulesText:"At the start of your turn, trash an installed Connection or take a tag from the Corp. Then gain [1] per two installed Connections.\nA, A, [1]: Gain three actions. You must use them to run three different forts. Once per turn.\nT: Prevent any amount of meat damage.\nOnly one unique card per title may be in play. Trash all extra copies.",
    capabilityText:[
      {capabilityKey:capabilityKey("connection_upkeep_distinct_fort_runs"),actionLabel:"Run on three different forts"},
      {capabilityKey:capabilityKey("damage_prevention_sources_damage_prevention"),actionLabel:"Trash to prevent all meat damage"},
    ],
    localizations:{
      de:{
        title:"Schulleiter der Wilson Memorial Academy",
        rulesText:"Trashe zu Beginn deines Zuges einen installierten Kontakt oder erhalte einen Tag von der Korp. Erhalte dann [1] je zwei installierte Kontakte.\nA, A, [1]: Erhalte einmal pro Zug drei Aktionen für je einen Run auf drei verschiedene Forts.\nT: Verhindere beliebig viel Fleischschaden.\nJede einzigartige Karte darf nur einmal im Spiel sein. Trashe alle Kopien bis auf eine.",
        capabilityText:[
          {capabilityKey:capabilityKey("connection_upkeep_distinct_fort_runs"),actionLabel:"Runs auf drei verschiedene Forts durchführen"},
          {capabilityKey:capabilityKey("damage_prevention_sources_damage_prevention"),actionLabel:"Trashen, um sämtlichen Fleischschaden zu verhindern"},
        ],
      },
      fr: {
        title: "Directeur de l’académie Wilson Memorial",
        rulesText:
          "Au début de chacun de vos tours, effacez un Contact installé\nou recevez un tag de la Corpo.\nGagnez ensuite [1] par paire de Contacts installés.\nA, A, [1] : Gagnez trois actions. Vous devez les utiliser pour effectuer des piratages sur trois forts distincts. N’utilisez cette capacité qu’une fois par tour.\nT : Prévenez autant de dégâts physiques que vous le souhaitez.\nUn seul exemplaire de chaque carte unique peut être en jeu. Effacez les exemplaires en trop.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("connection_upkeep_distinct_fort_runs"),
            actionLabel: "Effectuer des piratages sur trois forts distincts",
          },
          {
            capabilityKey: capabilityKey("damage_prevention_sources_damage_prevention"),
            actionLabel: "Effacer pour prévenir tous les dégâts physiques",
          },
        ],
      },
    },
  },
  rules:{schemaVersion:"card-rules-v1",references:[{source:"card_text",reference:"docs/spoiler/chrysalid-matrix.md#cm-r024--schulleiter-der-wilson-memorial-academy--headmaster-wilson-memorial-academy (Chrysalid Matrix 1.1e2, Runner S. 3, Z. 2, Sp. 3)"}]},
  engine:{
    schemaVersion:"card-mechanical-spec-v1",
    characteristics:{faction:"onr1996_neutral",subtypes:["position"],numeric:{installCost:4,memoryCost:null,rezCost:null,trashCost:null,advancementRequirement:null,agendaPoints:null},playCost:null,strength:{kind:"not_applicable"}},
    unique:{kind:"unique_by_title",controller:"runner"},
    runnerConnectionRunProgramme:{
      capabilityKey:capabilityKey("connection_upkeep_distinct_fort_runs"),addressability:["plan","action","choice","quote","debug"],
      kind:"connection_upkeep_distinct_fort_runs",tagAmount:1,connectionsPerCredit:2,
      playClicks:2,playCredits:1,runActions:3,limit:"once_per_turn_by_title",visibility:"public",
    },
    damagePreventionSources:[{
      capabilityKey:capabilityKey("damage_prevention_sources_damage_prevention"),
      addressability:["plan","action","quote","debug"],kind:"damage_prevention",damageTypes:["meat"],amount:"all",
      cost:{kind:"trash_source"},priority:130,visibility:"public",
    }],
  },
  planningAnnotations:{schemaVersion:"card-planning-annotations-v1",card:[{kind:"plan_role",role:"run_pressure"},{kind:"plan_role",role:"survive_meat_damage"}],capabilities:[{capabilityKey:capabilityKey("connection_upkeep_distinct_fort_runs"),annotations:[{kind:"plan_owner",owner:"runner.resource_lifecycle"}]}]},
  printings:[{schemaVersion:"printing-spec-v1",printingId:"chrysalid_matrix_cm-r024",setId:"chrysalid-matrix",collectorNumber:"CM-R024",rarity:"rare"}],
  publication:{schemaVersion:"card-publication-v1",status:"active"},
} satisfies CardSpec;
