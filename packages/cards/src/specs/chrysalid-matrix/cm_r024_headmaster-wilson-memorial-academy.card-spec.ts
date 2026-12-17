import {cardDefinitionId,capabilityKey,type CardSpec} from "../..";

export const cardSpec={
  schemaVersion:"card-spec-v1",
  identity:{cardDefinitionId:cardDefinitionId(1061),title:"Headmaster, Wilson Memorial Academy",side:"runner",cardType:"resource"},
  text:{
    schemaVersion:"canonical-card-text-v1",
    rulesText:"At the start of each of your turns, either trash an installed connection or the Corp gives you a tag. Then, gain [1] for every two installed connections.\nA, A, [1]: Gain three actions which you must use to make three runs on three different forts. Use this ability only once per turn.\nT: Prevent any amount of meat damage.\nOnly one unique card of a particular name can be in play at a time. If for some reason more than one is in play, trash all but one.",
    capabilityText:[
      {capabilityKey:capabilityKey("connection_upkeep_distinct_fort_runs"),actionLabel:"Run on three different forts"},
      {capabilityKey:capabilityKey("damage_prevention_sources_damage_prevention"),actionLabel:"Trash to prevent all meat damage"},
    ],
    localizations:{
      de:{
        title:"Schulleiter der Wilson Memorial Academy",
        rulesText:"Trashe zu Beginn jedes deiner Züge einen installierten Kontakt oder die Korp gibt dir einen Tag. Erhalte dann [1] je zwei installierte Kontakte.\nA, A, [1]: Erhalte drei Aktionen, mit denen du drei Runs auf drei verschiedene Forts durchführen musst. Nutze diese Fähigkeit nur einmal pro Zug.\nT: Verhindere beliebig viel Fleischschaden.\nEs darf jeweils nur eine einzigartige Karte desselben Namens im Spiel sein. Sind mehrere im Spiel, trashe alle bis auf eine.",
        capabilityText:[
          {capabilityKey:capabilityKey("connection_upkeep_distinct_fort_runs"),actionLabel:"Drei verschiedene Forts angreifen"},
          {capabilityKey:capabilityKey("damage_prevention_sources_damage_prevention"),actionLabel:"Trashen, um sämtlichen Fleischschaden zu verhindern"},
        ],
      },
      fr:{
        title:"Directeur de l’académie Wilson Memorial",
        rulesText:"Au début de chacun de vos tours, détruisez un contact installé ou la Corpo vous donne une balise. Gagnez ensuite [1] pour deux contacts installés.\nA, A, [1] : gagnez trois actions à utiliser pour lancer trois intrusions sur trois forts différents. Une seule utilisation par tour.\nT : prévenez autant de dégâts physiques que vous le souhaitez.\nUn seul exemplaire d’une carte unique donnée peut être en jeu. S’il y en a plusieurs, détruisez-les tous sauf un.",
        capabilityText:[
          {capabilityKey:capabilityKey("connection_upkeep_distinct_fort_runs"),actionLabel:"Attaquer trois forts différents"},
          {capabilityKey:capabilityKey("damage_prevention_sources_damage_prevention"),actionLabel:"Détruire pour prévenir tous les dégâts physiques"},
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
