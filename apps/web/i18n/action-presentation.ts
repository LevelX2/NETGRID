import { isAppLocale, type AppLocale } from "./locale";

export const DEFAULT_ACTION_PRESENTATION_LOCALE: AppLocale = "en";

const EN_ACTION_PRESENTATION_MESSAGES = {
  counterSabotagePromptSource:
    "No access. Choose a card to affect or leave the counters unchanged.",
  counterSabotagePromptIce:
    "Choose counters on this ICE, then confirm the total at 1 credit per counter.",
  counterSabotagePromptDestination:
    "Choose a different installed advanceable card to receive the counters.",
  counterSabotagePromptFallback:
    "No other qualifying card. Remove advancement counters at 2 credits each?",
  counterSabotageDecline: "Leave the counters unchanged",
  counterSabotageChooseIce: "Choose counters on {target}",
  counterSabotageChooseAdvance:
    "Choose {amount} advancement counters from {target}",
  counterSabotageRootSlot: "Root card {number} in {server}",
  counterSabotageAdvancement: "Advancement",
  counterSabotageAddIce: "Select one {counter} counter",
  counterSabotageCommitIce: "Remove {amount} counters for {cost} credits",
  counterSabotagePayAdvance:
    "Remove {amount} advancement counters for {cost} credits",
  aubreyActivate: "{source}: Pay {credits} credits for two end-of-turn runs",
  aubreyActivateOnCard: "Pay {credits} credits for two consecutive runs",
  actionFortIceStrength: "Pay {price} {credits} · All ICE on {fort} gets +{amount} strength next Runner turn",
  aubreyRun: "{source}: Run {ordinal} of 2 on {server}",
  aubreyBlocked: "{source}: No legal target for the remaining run",
  aubreyFinish: "{source}: Finish the turn",
  actionPreventIceSubroutine: "Prevent subroutine {number}",
  actionRifleRollToPass: "Roll to try to pass the ice",
  actionRifleBoostStrength: "Increase strength by 1",
  choiceRunnerTemporaryConnectionSearch:
    "Choose a Connection from your stack to install for this turn.",
  choiceRunnerReservedProgramSearch:
    "Choose a program from the stack. Up to 2 credits are reserved for its installation only.",
  choicePromptRunnerUninstallTwoPrograms:
    "Uninstall two different programs and shuffle them into the stack",
  actionRotateOrderedProgram: "Rotate the top program to the bottom",
  choicePromptRunnerOrderedProgram:
    "Keep the top program or rotate it to the bottom?",
  choiceOrderedProgramKeep: "Pay {credits} credit(s) to keep {program}",
  choiceOrderedProgramRotate: "Rotate to {program}",
  choicePromptRunnerHardwareReserveRoll:
    "Roll for hardware installation credits?",
  choiceHardwareReserveRoll: "Roll the die",
  choiceHardwareReserveSkip: "Do not roll",
  choicePromptCorpRunStartSelfMove: "Move your ICE at the start of this run?",
  choicePromptCorpSwappedIceRez:
    "Rez one of the swapped pieces of ICE at its normal cost?",
  choicePromptCorpFortAdvance: "Pay 1 credit to advance a card in this fort?",
  choicePromptBadPublicityTradeAmount:
    "Choose how much Bad Publicity to remove",
  choiceCorpRunStartSelfMove: "Move {card} to {server} ({amount} credits)",
  choiceCorpFortAdvance: "Pay 1 credit: advance {card}",
  choiceBadPublicityTradeAmount: "Remove {amount} Bad Publicity",
  actionUpgradeExchange: "Exchange {card} in {server}",
  actionUpgradeExchangeDetails:
    "Search R&D for a differently named compatible replacement for {card} in {server}. Pay normal installation and mandatory rez costs; shuffle R&D.",
  choicePromptUpgradeExchange:
    "Choose up to 1 affordable replacement from R&D, or keep the existing upgrade.",
  choicePromptDelayedInstallDestination:
    "{card}: choose where to install the program",
  choiceInstallInMemory: "Install in program memory (trash programs if needed)",
  choiceInstallOnHost: "Install on {card}",
  choiceInstallIceAtServer: "Install in {server}",
  choiceInstallLocationArchives: "Archives",
  choiceInstallLocationNewRemote: "a new remote",
  choiceInstallIceAtServerWithX: "Install in {server} (X={amount})",
  choiceInstallIceAtServerWithEtr:
    "Install in {server} ({amount} ETR subroutines)",
  choiceInstallIceAtServerAsSubtype: "Install in {server} ({subtypes})",
  actionMandatoryDraw: "Draw mandatory card",
  actionGainCredit: "Take credit",
  actionDrawCard: "Draw card",
  actionUseCardAbility: "Use card ability",
  actionHiddenResourceTarget: "Hidden resource #{number}",
  actionBoostCardStrengthForRun:
    "Give {target} +{amount} strength for this run",
  actionRollCardStrengthForRun:
    "Roll a D6 for {target}: +{amount} strength on {threshold}–6 for this run",
  actionBoostCardStrengthForEncounter:
    "Give {target} a safe +{amount} strength for this encounter",
  actionRollCardStrengthForEncounter:
    "Roll a D6 for {target}: +{amount} strength on {threshold}–6 for this encounter",
  actionJackOutWithCost: "Jack out ({amount} credits)",
  actionJackOut: "Jack out",
  actionDeclineRez: "Do not rez",
  actionContinueToApproach: "Continue to approach",
  actionContinueToAccess: "Continue to access",
  actionContinueRun: "Continue run",
  actionSingleVirusCounterRemoval:
    "Remove one virus counter from {target} ({cost} credits)",
  actionVirusCounterCorpPool: "the Corp pool",
  actionTemporarilyDerezNamedIce: "Derez {count} ICE with this title",
  choiceFreeRezTempDerezzedIce: "Rez {card} for free",
  choiceKeepTemporarilyDerezzedIce: "Leave derezzed",
  placeHackCountersOnBreaker: "Place three hack counters on {target}",
  choiceRunnerInspectionSelectHq: "Choose the HQ cards the Runner may see",
  choiceRunnerInspectionViewStack:
    "Look at the top of your stack in its current order",
  choiceRunnerInspectionViewHq: "Look at the HQ cards shown to you",
  choiceRunnerInspectionViewRd: "View the top cards of R&D in order",
  choiceRunnerInspectionShuffleRd: "Pay 1 credit to shuffle R&D?",
  choiceRunnerInspectionShufflePay: "Pay 1 and shuffle R&D",
  actionRemoveCyberPsychosis:
    "Trash {target} to remove one Cyber-Psychosis counter",
  actionRemoveRunnerRunQuota:
    "Trash {target} to remove 1 Net-Psychosis counter",
  choiceRunnerInspectionShuffleDecline: "Leave R&D in order",
  choicePromptRemoveHackCounter: "Choose a program to lose one hack counter",
  actionAddBreakerStrengthCounter: "Place a +1 strength counter on {target}",
  actionStealthStrengthPass: "Spend stealth credits to pass the ICE",
  actionStealthStrengthBoost: "Spend stealth credits to boost strength",
  actionTrashStealthToTrashIce: "Trash {cost} to trash {target} ({n}/{total})",
  actionLicenseRunBaseZero: "Run on {server}: {ice} have base strength 0",
  actionLicenseIceCodeGates: "Code gates",
  actionLicenseIceWalls: "Walls",
  choicePromptLicenseHardwareInstall:
    "Install one piece of hardware from your grip at no cost?",
  choiceLicenseHardwareTarget: "Install {card} for free",
  choiceLicenseHardwareDecline: "Do not install hardware",
  choicePromptLicenseBreakerTrash:
    "Choose which icebreakers to trash for free, or decline",
  choiceLicenseBreakerTarget: "Trash {targets} for free",
  choiceLicenseBreakerDecline: "Do not trash icebreakers",
  actionLicenseTrashRdTop: "Trash top card of R&D face down",
  actionLicenseEncounterBreak:
    "Break all subroutines and forgo the next action",
  choicePromptLicenseArchivesShuffle: "Shuffle all Archives into R&D?",
  choiceLicenseShuffleArchives: "Shuffle Archives into R&D",
  choiceLicenseKeepArchives: "Leave Archives as is",
  actionLicenseAgendaBlackOps: "Black Ops",
  actionLicenseAgendaGrayOps: "Gray Ops",
  actionLicenseAgendaResearch: "Research",
  actionInstallAgendaLicense: "Install and choose {subtype}",
  actionChangeAgendaLicense: "Choose {subtype}",
  actionProtectedRun: "Trash hardware and run on {server} (ICE +{strength})",
  actionRunAndLockIceRez: "Run on {server}; block rez of ICE {position}",
  actionTrashBreakDrainStealth:
    "Trash this program: break all subroutines ({count}) and lose stealth credits",
  actionRemoveMurphyCounter: "Remove one Murphy counter from {target}",
  choiceResourceControlDiscard: "Choose one card from your grip to discard.",
  choiceMurphyProgramCounterTarget:
    "Choose an installed program for a Murphy counter.",
  counterMurphyMarker: "Murphy counter",
  actionRemoveRipCounter: "Remove 1 RIP counter from {target}",
  actionRequiredInstallRun: "Required run on {server}",
  actionRequiredInstallRunUnavailable: "No legal target for required run",
  actionCorpEncounterPass: "Let Runner act",
  archivesInstallChooseCard: "Choose a face-up node or upgrade from Archives",
  archivesInstallChooseServer: "Choose a fort for {card}",
  archivesInstallBack: "Back to cards",
  archivesInstallCancel: "Cancel selection",
  archivesInstallAbility: "{card}: install from Archives",
  actionCorpEncounterPassHint:
    "Use no further encounter abilities for now. The Runner acts next in this encounter; unbroken subroutines remain.",
  actionPostPassKeepIce: "{card}: leave installed",
  actionPostPassReturnIce: "{card}: return to HQ",
  actionPostPassReturnIceGain: "{card}: return to HQ (+{count} {credits})",
  actionPostPassPayCredits: "{card}: pay {count} {credits}",
  actionPostPassPayTax: "Pay fort-pass costs ({count} {credits})",
  strengthCounterPuzzleOne: "Puzzle counter",
  strengthCounterAcidOne: "Acid counter",
  strengthCounterLeechOne: "Leech counter",
  strengthCounterPuzzle: "Puzzle counters",
  strengthCounterAcid: "Acid counters",
  strengthCounterLeech: "Leech counters",
  actionStrengthCounterTarget: "Choose {target} for {amount} {counter}",
  actionStrengthCounterAccept: "Put {amount} {counter} on {target}",
  actionStrengthCounterPay: "Pay {price} credits to protect {target}",
  actionStrengthCounterForgo: "Forgo the next action to protect {target}",
  tooltipStrengthCounter:
    "{amount} {counter}. Persistent strength counters on this ice or icebreaker.",
  actionPostPassEndRun: "End the run",
  actionPostPassPreventStrength:
    "{card}: prevent +{amount} strength bonus ({count} {credits})",
  actionPostPassAllowStrength: "{card}: allow +{amount} strength bonus",
  actionAccessCard: "Access card",
  accessWithServer: "Accessing {server}: {status}",
  accessStealable: "You can steal this agenda now.",
  accessSawArchive: "You viewed this card in Archives. Continue or end access.",
  accessFreeSource: "Free trash",
  accessCanFreeTrash: "{source}: You can trash this card for free, even if it normally has no trash cost.",
  accessCanTrash: "You can trash this card or end access.",
  accessCanContinue: "Access to this card is complete. You can move on to the next card.",
  accessRdShown: "Card revealed from R&D.",
  accessShown: "You can close this window after viewing the card.",
  accessCannotTrash: "You don’t have enough credits to trash this card. You can end access.",
  accessNoCost: "This card has no trash cost. You can end access.",
  accessComplete: "This card has no trash cost. Access is complete.",
  accessActorCorp: "The Corp",
  accessActorRunner: "The Runner",
  accessObservedAgenda: "{actor} can now steal this agenda.",
  accessObservedArchives: "{actor} viewed this card in Archives.",
  accessObservedTrash: "{actor} is deciding whether to trash this card or leave it in place.",
  accessObservedDone: "{actor} viewed this card. Access is complete.",
  accessStealCost: "{source}: Stealing this agenda costs an additional {amount} {credits}.",
  accessCannotSteal: "You don’t have enough credits to steal this agenda.",
  accessPay: "Pay {amount} {credits} because of {source}",
  accessStealSource: "Steal cost",
  accessAnd: "{first} and {last}",
  accessNext: "Next card",
  accessNextServer: "Next card from {server}",
  accessStealServer: "Steal agenda from {server}",
  accessPaySteal: "Pay & steal",
  accessFreeTrashServer: "Trash from {server} for free",
  accessFreeTrash: "Trash for free",
  accessTrashServer: "Trash from {server}",
  accessTrashResource: "Trash resource",
  accessDontSteal: "Do not steal",
  accessDontTrash: "Do not trash",
  accessContinue: "Continue",
  accessDeclineNext: "{choice} – next card",
  accessDeclineEnd: "{choice} – end access",
  accessEnd: "End access",
  accessFinish: "Finish access",
  accessInstallProgram: "Install {card} as a program",
  accessDeclineInstall: "Do not install {card}",
  accessProgramStatus: "You can install this agenda as a program.",
  accessPaidSteal: "{payment} – {action}",
  actionFinishAccess: "Finish access",
  actionInstallDeckWithBits: "Install deck using {amount} deck-install bits",
  actionInstallDeckWithoutBits: "Install deck without deck-install bits",
  actionInstallHardwareWithBits:
    "Install hardware using {amount} reserved bits",
  actionInstallHardwareWithoutBits: "Install hardware without reserve",
  tooltipHardwareInstallCredits: "{amount} bits, only for installing hardware.",
  tooltipDeckInstallCredits: "{amount} bits, only for installing a deck.",
  actionDeclineAgendaVoluntarily: "Voluntarily leave the agenda unscored",
  actionDeclineAgendaForCredits: "Do not steal · gain {credits} credits",
  actionStealAgenda: "Steal agenda",
  actionAdvanceCard: "Advance installation",
  actionPlaceAdvancementOnOneCard:
    "Place {amount} advancement counters on 1 card",
  actionEndTurnWithRunIncome: "End turn (run income: {amount})",
  actionEndTurn: "End turn",
  actionBeginTurnEnd: "Go to end of turn",
  actionStopInstallSequence: "End installation sequence",
  actionConfirmDecision: "Confirm decision",
  actionInstall: "Install",
  actionInstallProtectServer: "Protect {server}",
  actionInstallIceHeading: "{fort} · Position 1 is innermost.",
  actionInstallIcePosition: "Position {position}",
  actionInstallProtectServerPosition:
    "Install protecting {server}, ICE position {position}",
  choiceDeclineDraw: "Decline to draw",
  choicePromptPrintedDraw: "Draw cards with this subroutine?",
  actionInstallInServer: "Install in {server}",
  actionInstallReplaceAsset: "Install in {server} (replace asset)",
  actionInstallReplaceNamedAsset:
    "Install in {server} (replace {card}, installed as card {position})",
  actionInstallOnServer: "Install: {server}",
  actionSelectInstallServer: "Target {server}",
  actionCreateRemote: "Create new remote",
  actionInstallNormal: "Install normally",
  installNoCardCredits: "No card credits",
  installOneBit: "1 bit",
  installBits: "{amount} bits",
  actionInstallWithProgramTrash: "Install with program replacement",
  actionPlay: "Play",
  actionPlayGainCredits: "Gain {amount} {credits}",
  actionPlayMeatDamage: "Do {amount} meat damage to the Runner",
  actionPlayNetDamage: "Do {amount} net damage to the Runner",
  actionPlayCoreDamage: "Do {amount} core damage to the Runner",
  actionVirusHandDraw: "Draw {count} {cards}",
  actionVirusHandDrawDetails:
    "Draw {count} {cards}. Then choose 1 card from your entire HQ and put it facedown on the bottom of R&D.",
  actionVirusHandPurge: "Purge: {target}",
  actionVirusHandPurgeDetails:
    "Remove all Virus counters from this location: {target}. Then draw {count} {cards}. Other counters and virus programs remain.",
  actionVirusHandCorpTarget: "Corp",
  actionVirusHandIceTarget: "{card} · {server}, ICE {position}",
  actionVirusHandIceTargetShort: "{server} · ICE {position}",
  actionAdvance: "Advance",
  actionAdvanceAmount: "Advance +{amount}",
  actionAdvanceOneCounter: "Advance: +1 advancement counter",
  actionAdvanceWithSources:
    "Advance with {sources} to place {amount} advancement counters in total.",
  actionAdvanceSourcePosition: "{source} (position {position})",
  actionScore: "Score",
  actionRez: "Rez",
  actionRezWithX: "Rez with X={amount}",
  actionRezWithEtr: "Rez with {amount} ETR subroutines",
  actionRezAsSubtype: "Rez as {subtypes}",
  actionTrash: "Trash",
  actionThisCard: "this card",
  actionPlayWithInstalledTrash: "Play: trash {target} (hardware {position})",
  actionTrashForAdvancement:
    "Trash {target}: place {amount} advancement counters",
  actionSteal: "Steal",
  actionSearchProgram: "Search for program",
  actionGeneric: "Use action",
  actionUseNamedCardAbility: "Use {card}",
  actionInstallCard: "Install {card}",
  actionPlayCard: "Play {card}",
  actionAdvanceNamedCard: "Advance {card}",
  actionScoreCard: "Score {card}",
  actionRezCard: "Rez {card}",
  actionCyberpunkBreachTrash: "Trash for free with a Solo ({remaining} left)",
  actionAccessTrashReward: "Trash, then gain {reward} credits",
  actionAccessFreeTrashReward: "Trash for free, then gain {reward} credits",
  actionTrashCard: "Trash {card}",
  actionLeavePlayPay: "{action} · Pay {amount} {credits}",
  actionLeavePlayLose:
    "{action} · You lose the game ({amount} {credits} required)",
  actionStealCard: "Steal {card}",
  actionRemoveTag: "Remove tag",
  actionPurgeVirusCounters: "Purge virus counters",
  actionForgoAction: "Forgo action",
  actionMoveToSetAside: "Set card aside",
  actionMoveToRemoved: "Remove card from the game",
  actionReturnFromSetAside: "Return set-aside card",
  actionChangeControl: "Change card control",
  actionEnterMaintenance: "Overload",
  actionTrashSource: "Trash this card",
  actionOverloadCard: "Overload: {card}",
  actionMaintainCard: "Maintenance: {card}",
  actionDeclineMaintenance: "Continue without overload",
  actionRepairCard: "Perform maintenance",
  maintenancePaymentPool: "{amount} credits from pool",
  counterNormalMaintenanceCredits: "maintenance credits",
  tooltipNormalMaintenanceCredits:
    "{amount} hosted credits. You may spend them on normal maintenance actions of installed cards you control, after discounts. Trash the source when it is empty.",
  maintenancePaymentSource: "{amount} credits from {card}",
  actionHeapInstall: "Install {target} from heap",
  actionRepairIceAmount: "Repair {target} (wear −{amount})",
  actionRepairIce: "Repair ice",
  iceRepairChooseTargets: "Select ice directly on the board (maximum {max}).",
  iceRepairSelectTarget: "Select ice for repair",
  iceRepairUnselectTarget: "Remove ice from repair selection",
  actionAddIceStrain: "Add {amount} wear counters",
  actionMeasureIce: "Measure ice ({amount} strength)",
  actionPrepareSparePartMemory: "Attach a spare part for +{amount} MU",
  actionPrepareReserveTrade: "Prepare a spare part for next turn",
  choiceSellReserveTrade:
    "Remove {card} from the game and gain {credits} credits",
  actionTrashReserveMaterial: "trash {card} from hand",
  choiceKeepReserveTrade: "Keep {card} as a spare part",
  choiceReturnReserveTrade: "Return {card} to hand",
  choicePromptFortTrashDamage: "Pay to deal Net damage?",
  choicePayFortTrashDamage: "Pay {credits} credit to deal {amount} Net damage",
  choiceDeclineFortTrashDamage: "Do not pay",
  choicePromptReserveTrade: "Decide what to do with the spare part",
  actionReserveHostedCredits: "Keep credits in reserve",
  actionReleaseHostedCredits: "Release credits",
  actionReserveNamedHostedCredits: "{card}: keep credits in reserve",
  actionReleaseNamedHostedCredits: "{card}: release credits",
  tooltipHostedCreditsReserved:
    "{amount} {credits} kept in reserve. Release them in the card menu before paying with them.",
  actionHostedCreditsReservationHelp:
    "Keep this card's credits out of automatic payments until you release them. Changing this setting costs no action or credits.",
  costSourceMaintenance: "Overload source",
  costSourcesMaintenance: "Overload {count} sources",
  serverRd: "R&D",
  serverArchives: "Archives",
  serverNewRemote: "new remote",
  serverRemote: "Remote {number}",
  cardActionsMenu: "Card actions",
  cardRunMenu: "Start a run",
  cardRunTargets: "Run targets",
  cardActionMenuBack: "Back",
  actionRunOn: "Run on {server}",
  actionPlayOn: "Play on {server}",
  actionInstallIn: "Install in {target}",
  actionInstallHosted: "Install hosted",
  actionTargetServer: "Target {server}",
  actionScoreSelectServer: "Score: select {server}",
  actionStrengthIncrease: "Strength {amount}",
  actionBreakAndReturnToGrip:
    "Break subroutine {number} and return this program to your grip",
  actionBreakSubroutine: "Break subroutine {number}",
  targetSubroutine: "Subroutine {number}",
  actionBreakSubroutines: "Break {count} subroutines",
  actionBreakNumberedSubroutines: "Break subroutines {numbers}",
  actionTakeCredits: "Take {count} {credits}",
  actionRemoveSelectedTags: "Remove {count} {tags}",
  actionTakeCreditsFromThisCard:
    "{card}: Take {count} {credits} from this card",
  actionLoadCredits: "Load {count} {credits}",
  actionPayCredits: "Pay {count} {credits}",
  actionRemoveCounter: "Remove {counter}",
  actionRemoveCounterFrom: "Remove {counter} from {target}",
  actionSetAsideCard: "Set {card} aside",
  actionTakeCardFromHeap: "Add {card} from the Heap to the grip",
  actionTakeTopHeapCard: "Add the top Heap card to the grip",
  groupCards: "Draw cards",
  groupCredits: "Credits",
  groupCardAbility: "Card ability",
  groupRun: "Run",
  groupInstall: "Install",
  groupPlay: "Play",
  groupAgendaServer: "Agenda/server",
  groupAdvance: "Advance",
  groupRez: "Rez",
  groupEncounter: "Encounter",
  groupAccess: "Access",
  groupTrash: "Trash",
  groupTagsResources: "Tags/resources",
  groupVirusCounters: "Virus counters",
  groupTurn: "Turn",
  groupSpecialZones: "Special zones",
  groupMaintenance: "Overload / maintenance",
  groupControl: "Control",
  groupInstallSequence: "Installation sequence",
  groupDecision: "Decision",
  groupOther: "Other actions",
  contextSelectedCard: "Selected card: {label}",
  contextSelectedServer: "Selected server: {label}",
  runJackOutAtIce: "Jack out at {ice}",
  runJackOutBeforeAccess: "Jack out before access",
  runContinueToAccess: "Continue to access",
  runContinueToIce: "Continue to {ice}",
  runContinueApproach: "Continue approach to {ice}",
  runPassIce: "Pass {ice}",
  runActionAgainstIce: "{action} against {ice}",
  runCurrentAccess: "Current: accessing the server",
  runBeforeAccess: "Current: before accessing the server",
  runServerAccess: "Server access",
  runPreAccess: "Before access",
  runAccessProgress: "Access {current} of {total}",
  tooltipUnknownCounter: "{countLabel}: card-dependent counter.",
  tooltipUnknownStatus: "{source}: active server status.",
  tooltipRemap: "{amount} Remap: Spend 1 Remap counter to end the run.",
  badgeTerm: "Term",
  tooltipTerm:
    "Term counters: {amount}. Rent-to-Own Contract adds one per credit of rez cost. At the start of its turn, the Corp loses 2 credits and removes one counter if it can. Otherwise, add one.",
  badgeDeus: "Deus",
  tooltipDeus: "Deus-Marker werden nach jeder Begegnung abgebaut.",
  badgeKludge: "Kludge",
  tooltipKludge:
    "Kludge counters: {amount}. Emergency Rig adds one per credit paid for X. Remove one at the start of each Corp turn. Trash this ICE when the last one is removed.",
  actionSpendLdlCounter: "Spend an LDL counter: gain 1 credit",
  badgeBug: "Bug",
  tooltipBug:
    "Bug counters: {amount}. This ice cannot be rezzed with 2 or more. A virus purge removes them.",
  badgeLdl: "LDL",
  tooltipLdl:
    "LDL counters: {amount}. Spend each counter for a regular credit.",
  choiceRunStartCounterRez:
    "Rez LDL Router at the start of this run for {credits}?",
  choiceRunStartCounterPay: "Pay {credits} and rez",
  choiceRunCounterBypassAllocate:
    "Spend virus counters to prepare bypasses for this run?",
  choiceRunCounterBypassApproach: "Bypass the ICE you are approaching?",
  choiceRunCounterBypassSpendNone: "Spend no counters",
  choiceRunCounterBypassSpend: "Spend {amount} virus counters",
  choiceRunCounterBypassUse: "Bypass this ICE",
  choiceRunCounterBypassContinue: "Continue normally",
  choiceRunStartCounterDecline: "Do not rez",
  actionSpendQualityCounter: "Spend a quality counter: gain 1 credit",
  badgeQuality: "Quality",
  tooltipQuality:
    "Quality counters: {amount}. Spend a counter for a regular credit; replace it at the start of the next Corp turn.",
  badgeDrip: "Drip",
  tooltipDrip:
    "Drip counters: {amount}. At the start of the Runner’s turn, Lucidrine™ Drip Feed adds one counter and grants an action. If there are already two, remove both and take 1 unpreventable brain damage instead.",
  badgeBoon: "Boon",
  tooltipBoon:
    "Boon counters: {amount}. Corporate Boon gets four when scored. Once during each Corp turn, the Corp may spend one to gain an action.",
  badgePdca: "PDCA",
  tooltipPdca:
    "PDCA counters: {amount}. Please Don’t Choke Anyone gains one per point of damage it prevents. Once during each Corp turn, the Corp may spend one to gain an action.",
  badgeRebuild: "Rebuild",
  tooltipRebuild:
    "Rebuild counters: {amount}. From the Wreckage gets three when scored. Spend one action and one counter to install a face-up node or upgrade from Archives.",
  badgeTraceCredits: "Trace credits",
  tooltipTraceCredits:
    "Trace credits: {amount}. Hacker Tracker Central gains one after each trace attempt. Each credit spent from here adds 1 to both the trace value and the trace limit.",
  tooltipStrain:
    "Wear counters: {amount}. Each counter reduces this card's strength by 1. Wear alone cannot reduce strength below 0. All wear counters still apply to later strength increases, including counters beyond that minimum. Repair removes wear counters as specified on the card.",
  tooltipStrengthModifier:
    "Current strength: {strength}. Change from the printed value: {amount} (already included).",
  tooltipPrintedStrength: "Printed strength: {strength}.",
  tooltipStrengthDebt:
    "Excess wear still to offset: {amount} strength points. This penalty still applies to strength increases.",
  tooltipStrengthAfterEncounter: "After this encounter: strength {strength}.",
  badgeEncounterStrength: "{amount} this encounter",
  tooltipEncounterStrength:
    "Temporary strength modifier: {amount} for this encounter. Already included in the current strength; ends when this encounter ends.",
  tooltipPattel:
    "Pattel’s Virus: Each Pattel counter reduces the strength of this ICE by 1. Pattel counters count as virus counters and are removed by a virus purge.",
  tooltipRunSuccessCreditBank: "{amount} Credits für einen erfolgreichen Run auf {server}. Am Ende deines Zuges verfallen nicht abgeholte Credits.",
  tooltipSocket:
    "{amount} × Socket · {server}\nDuring the Runner’s action phase or a paid ability window on a run, the Runner may use Viral Pipeline to exchange 1 Socket each from HQ, R&D and Archives for 1 Pipe counter on the Corp. This costs no action.\n“{purgeAction}” removes all Runner virus counters. The Corp skips its next 3 actions.",
  badgeCam: "Cam counter",
  actionBankResourceSacrificeRun:
    "{source}: Trash {resource} to gain a subsidiary-fort run action",
  actionSpendResourceSacrificeRun:
    "{source}: Use the prepared run action on {server}",
  actionResourceSacrificeRun:
    "{source}: Trash {resource} and use the extra run action on {server}",
  actionBankStrengthMarkerCentralRun:
    "{source}: Prepare a central run action (−1 strength counter on {breaker})",
  actionSpendStrengthMarkerCentralRun:
    "{source}: Use the prepared run action on {server}",
  actionStrengthMarkerCentralRun:
    "{source}: Run on {server} (−1 strength counter on {breaker})",
  choiceAccessedIceInstallation:
    "Choose an ICE actually accessed and a fort. The Corp installs and rezzes that ICE for free at the outermost position.",
  choiceAccessedIceFort: "{ice} → {fort} (free)",
  tooltipCam:
    "The Corp has {amount} Cam counter(s). Each active Dumpster Cam adds one after a successful Archives run. At three or more, HQ discards go face up to Archives. A virus purge removes all Virus counters, costing the Corp its next three actions.",
  tooltipThought:
    "{amount} × Thought\nWith 3 or more counters, the Runner may look at the top card of R&D at the start of each of their turns. Each installed copy of Deep Thought gives the Corp 1 counter per successful run on R&D.\n“{purgeAction}” removes all Runner virus counters immediately. The Corp skips its next 3 actions.",
  tooltipTesseractAria:
    "Tesseract Fort Construction: additional subroutine on this ICE",
  tooltipTesseract: "Tesseract Fort Construction: additional subroutine",
  tooltipIceTransmutation:
    "Ice Transmutation gives this ICE +{amount} strength. Each of its own subroutines appears {multiplier} times in succession.",
  tooltipSubroutineTotal: "The total number of subroutines is {total}.",
  tooltipAdditionalSubroutine:
    "{source}: additional subroutine {positions}: {effect}.",
  tooltipAdditionalSubroutines:
    "{source}: {amount} additional subroutines ({positions}): {effect}.",
  scoreIceTransmutationTrigger: "On score",
  scoreIceTransmutationEffect:
    "The chosen rezzed ICE gains +1 strength and one copy of each of its own subroutines.",
  tooltipVariableSubtypeAria: "{card} is currently rezzed as {current}",
  tooltipVariableSubtype:
    "{card} is currently rezzed as {current}. Printed subtypes: {printed}.",
  statusRunProhibitedByDestinationLock:
    "{source}: The Runner may only run on the fort with the Jar counter.",
  badgeJar: "Jar",
  tooltipJar:
    "Jar counter: only this fort may be run until a successful run here.",
  statusRunProhibitedUntilTurnEnd:
    "{source}: No new runs on this fort until the end of this turn. The current run continues.",
  statusRunProhibited:
    "{source}: Runs on this server are currently prohibited because the Corp neither installed a card in or protecting this server nor advanced a card there during the relevant Corp turn. A suitable install or advancement allows runs again.",
  statusCostIncrease:
    "{source}: The Corp must pay {amount} additional {credits} to install ICE protecting this server.",
  statusCostReduction:
    "{source}: The Corp’s cost to install ICE protecting this server is reduced by {amount} {credits}.",
  statusPaymentRestriction:
    "{source}: The Runner cannot use stealth bits as a payment source during runs on this server.",
  statusLabelIceStrengthReduction: "ICE strength −{amount}",
  statusIceStrengthReductionForTurn:
    "{source}: Ice protecting this fort has {amount} less strength until end of turn.",
  statusRezSupport:
    "{source}: Once per run and source, the Corp may rez one unrezzed ICE protecting this server during a run for half its rez cost, rounded down.",
  statusLabelRunProhibited: "Run prohibited",
  statusLabelStealthBlocked: "Stealth bits blocked",
  choiceApplyWithoutSelection: "Apply without selection",
  choiceApplySelection: "Apply selection",
  choiceInstallProgram: "Install {program}",
  choiceSelectMemoryTarget:
    "Select programs to replace in the rig or on one daemon",
  choiceOneMemoryTarget: "Only MU at the same destination count.",
  choiceReplaceOnHost: "Install in {target} with program replacement",
  choiceRigMemory: "Free MU in the rig",
  choiceHostMemory: "Replace programs on {target}",
  choiceMemoryProgress: "{selected}/{required} MU selected. Confirm selection?",
  choiceNeedMemory:
    "{selected}/{required} MU selected. Free another {missing} MU.",
  choiceConfirmMemory: "Confirm selection",
  choiceInstallWithoutTrash: "Install without trash",
  choiceDoNotInstall: "Do not install",
  choiceKeepHand: "Keep hand",
  choiceMulligan: "Take a mulligan",
  choiceSkip: "Skip",
  choiceDone: "Done",
  choiceConnectionUpkeepTag: "Take one tag",
  choiceConnectionUpkeepTrash: "Trash {card}",
  choiceConnectionUpkeepPrompt:
    "Trash an installed connection or take one tag. Then gain one credit per two installed connections.",
  actionStoredAccessTrashBank:
    "Prepare an HQ or R&D run (permanent hand size −2)",
  actionStoredAccessTrashRedraw: "Shuffle grip into Stack and draw two",
  actionStoredAccessTrashRun: "Use the prepared run on {server}",
  actionStoredAccessTrashCurrent:
    "Trash the currently accessed stored card for free",
  actionDistinctFortProgramme: "Prepare runs on three distinct forts",
  actionDistinctFortProgrammeForfeit: "Forfeit the impossible remaining runs",
  choicePass: "Pass",
  choicePreventDamagePaid:
    "{card}: pay {credits} {creditUnit} to prevent {amount} damage",
  choicePreventDamageMaintenance:
    "{card}: Overload: pay {credits} {creditUnit} to prevent {amount} damage",
  choicePreventDamageMaintenanceFree:
    "{card}: Overload to prevent {amount} damage",
  choiceAvoidTagTrashEndRun: "{card}: Trash to avoid 1 tag and end the run",
  choiceAvoidTagTrashDraw:
    "{card}: trash to avoid 1 tag, then draw {draw} cards",

  choiceCorpHandArchiveRecovery:
    "Overload: Pay {credits} {creditUnit} to return the trashed card to HQ",
  choicePromptTagToll:
    "Before the first access: pay {credits} {creditLabel} or take {tags} {tagLabel}. The run continues.",
  choiceTagTollPay: "Pay {amount} {credits}",
  choiceTagTollTake: "Take {amount} {tags}",
  choicePromptCorpRootToHq:
    "Overload and pay {credits} credits to return 1 other agenda or node from this fort to HQ. Select no card to decline for free.",
  choicePromptHandDiscard:
    "Discard the required number of cards of your choice from your hand.",
  actionDrawDiscardGain:
    "Draw {draw} {drawCards}, discard {discard} {discardCards} and gain {gain} {credits}",
  actionCorpDrawDiscard:
    "Draw {draw} {drawCards}, then discard {discard} {discardCards} from HQ",
  actionCorpDiscardIceBonus:
    "; gain {gain} {credits} if any discarded card is ICE",
  choicePromptCorpRootDepartureDiscard: "Discard {amount} cards from HQ",
  choicePromptCorpHandArchiveDiscard:
    "Discard the required number of cards from HQ",
  choicePromptDiscardPriceHqSelect:
    "Choose exactly {count} HQ cards for the Runner to see privately.",
  choicePromptDiscardPriceHqView: "Review the shown HQ cards and confirm.",
  choicePromptHqOperationReview:
    "Review HQ. You may trash up to {count} operations for 1 credit each.",
  choicePromptMatchedRunnerDiscard:
    "Discard up to {count} cards. The Corp will match the chosen number.",
  choiceAdvancementRunCredits: "Choose any number of advancement counters to remove for run credits.",
  choiceAdvancementRunCounter: "{location} · {card} (#{index}) · counter {ordinal}",
  choicePromptMatchedCorpDiscard: "Discard {count} cards from HQ.",
  choicePromptNegotiationAmount: "Choose how many credits to offer.",
  choicePromptNegotiationTargets: "Choose the card to bind to the offer.",
  choicePromptDamageControlVirus:
    "Choose the virus counter the Corp will remove.",
  choicePromptDamageControlIce: "Prevent the Runner from trashing this ICE?",
  choicePromptDamageControlPublicity: "Remove up to four Bad Publicity points.",
  choicePromptLocalInstallDie: "Choose a card to install in this fort.",
  choicePromptLocalDieAdvance:
    "Place one advancement counter on the card you just installed?",
  choicePlaceLocalDieAdvance: "Place one advancement counter",
  choicePromptDamageControlInstall:
    "Choose the next HQ installation. Remaining: {remaining}.",
  choicePromptSelectiveVirusRemoval:
    "Select up to two individual Virus counters.",
  choiceSelectiveVirusIceLocation: "{location} · ICE position {position}",
  choiceSelectiveVirusCounter: "{location} · Virus counter {number} {name}",
  actionBankHardwareTrashRun: "Trash {hardware} to gain a run action",
  actionSpendHardwareTrashRun:
    "Run on {server} (banked action; damage subroutines unbreakable except traces)",
  actionHardwareCostTarget: "hardware",
  actionMandatoryRunOnly: "{source}: required run on {server}",
  actionSelectiveVirusAtTurnStart: "Play Media Wipe before drawing (no action)",
  choiceDamageControlVirus: "{location} · {counter}",
  choiceDamageControlIcePass: "Let the Runner trash the ICE",
  choiceDamageControlIcePay:
    "{card}: pay {amount} credits to prevent the trash",
  choiceDamageControlPublicity: "Remove {amount} Bad Publicity",
  choiceLocalInstallDieIce:
    "{card} → {fort}, ICE position {position} · {cost} credits",
  choiceDamageControlInstall: "{card} → {fort} · {cost} credits",
  choicePromptStackRecall:
    "Privately select a card from the Runner’s stack. The grip is not searched.",
  choiceStackRecallTarget:
    "{card} · stack: {stack}, known installed: {installed}",
  choicePromptScoreBonusResponse: "Respond to the agenda just scored?",
  choiceScoreBonusPass: "Let the bonus resolve",
  choiceScoreBonusPrevent:
    "{card}: pay {amount} credits and trash to prevent the bonus",
  choicePromptNegotiationResponse: "Accept or decline the offer.",
  choiceNegotiationCredits: "Offer {amount} credits",
  choiceNegotiationHiddenTarget: "Unrevealed installation",
  choiceNegotiationAccept: "Accept {amount} credits for the removal",
  choiceNegotiationAcceptKnown: "Accept {amount} credits to remove {card}",
  choicePromptNegotiationAgendaTargets:
    "Choose up to two cards to bind to the agenda-point offer.",
  choiceNegotiationAgendaAccept:
    "Accept 1 agenda point (cards to remove: {count})",
  choiceNegotiationAgendaAcceptKnown:
    "Accept 1 agenda point (cards to remove: {count}; known: {cards})",
  choiceProgramSoftwareMarkPrompt: "Mark the newly installed program?",
  choiceProgramSoftwareMarkPay: "Pay {amount} credits to mark {card}",
  choiceProgramSoftwareMarkDecline: "Do not mark",
  counterSoftwareMarker: "Software counter",
  choicePromptNegotiationExposureTargets:
    "Bind up to five installed cards to the exposure offer.",
  choiceNegotiationExposureAcceptNone: "Accept without exposures or credits",
  choiceNegotiationExposureIce: "{server} ICE {position}",
  choiceNegotiationExposureRoot: "{server} root {position}",
  choiceNegotiationExposureAccept:
    "Expose {positions}; Corp gains {amount} credits per exposure",
  choicePromptNegotiationVirusPrice: "Set the amount the Corp would pay.",
  choicePromptNegotiationVirusTargets:
    "Bind up to three virus counters on the Corp.",
  choiceNegotiationLocationCorp: "Corp",
  choiceNegotiationVirusPrice: "Request {amount} credits from the Corp",
  choiceNegotiationVirusTarget: "{location}: {counter} counter {ordinal}",
  choiceNegotiationVirusAccept: "Pay {amount} credits to remove {counters}",
  choiceNegotiationVirusAcceptNone:
    "Pay {amount} credits without removing any counters",
  choiceNegotiationPublicityAccept:
    "Pay {amount} credits to remove 1 Bad Publicity point",
  choicePromptNegotiationScoredAmount:
    "Choose how many scored agenda points to offer.",
  choiceNegotiationScoredOffer: "Offer scored agenda points: {amount}",
  choiceNegotiationScoredAccept:
    "Accept agenda points: {amount}; trash six from R&D face down",
  choicePromptCorpHandArchiveBottom:
    "Put one face-up non-agenda from Archives at the bottom of R&D",
  choicePromptCorpHandArchiveHq:
    "Choose {count} HQ cards using their R&D symbols, then confirm. They go facedown on the bottom of R&D in selection order: 1 is the first card below the existing deck.{pass}",
  choicePromptCorpHandArchiveHqOne:
    "Choose 1 HQ card using its R&D symbol.{confirm} Put it facedown on the bottom of R&D.{pass}",
  choiceHqBottomConfirmHint: " Then confirm your selection.",
  choiceHqBottomPassHint: " Choose none to pass.",
  choiceHqBottomTitle: "Put cards under R&D",
  choiceHqBottomSubmit: "Put under R&D",
  choiceHqBottomOverloadZero: "Overload without moving cards",
  choiceHqBottomCard: "Put {card} under R&D",
  choiceHqBottomSelect: "Select {card} to put under R&D",
  choiceHqBottomUnselect:
    "Remove {card} from the selection (position {position})",
  choicePromptCorpHandArchiveRecovery:
    "Overload the source and pay {credits} {creditUnit} to return this trashed card to HQ?",

  choicePromptCorpMaintenancePairStrainRepair: "Remove 1 wear counter from a piece of ice you control, or decline.",
  choicePromptCorpStartSubtypeStrainRepair: "Remove 1 strain counter from a matching piece of ice on this fort, or decline.",
  choicePromptCorpSuccessfulRunIceStrain:
    "Strain a rezzed piece of ice, then choose an effect.",
  choiceCorpSuccessfulRunIceStrainTrace: "{target}: Trace {amount}",
  choiceCorpSuccessfulRunIceStrainCredits:
    "{target}: The Runner loses up to {amount} credits",
  choiceDecline: "Decline",
  choiceBid: "Bid {amount} {credits}",
  choicePromptRunnerDrawTax: "{card}: pay {amount} {credits} or take 1 tag?",
  choicePromptRunStartExposure:
    "Expose {count} unrezzed ice for {credits} credit(s) and put the source into maintenance, or decline",
  actionTrashSourceAndGain: "Trash this card: gain {amount} {credits}",
  choicePromptGenericSelectCards: "Select cards",
  choicePromptTrashRipMarkedPrograms:
    "Choose installed programs with RIP counters to trash ({count})",
  choicePromptTrashOwnInstalledCards:
    "Choose {count} of your installed cards to trash",
  choicePromptUniqueCleanup: "Choose the Unique copy to keep; trash the others",
  choiceUniqueFormat:
    "In {format}, only one copy can stay in play. Select the copy to keep. All others will be trashed.",
  choiceUniqueConfirm: "Keep selected copy",
  choiceUniqueExisting: "Existing copy",
  choiceUniqueNew: "New copy",
  choiceUniqueKeepCopy: "{card}: keep copy {amount}",
  choiceUniqueKeepNew: "{card}: keep newly installed copy {amount}",
  choiceUniqueKeepExisting: "{card}: keep existing copy {amount}",
  choiceTurnStartOrderTitle: "Start-of-turn effects",
  choicePromptTurnStartOrder:
    "Several effects are due at the start of your turn. Which should resolve next?",
  choiceTriggerNextEffect: "Resolve effect",
  turnStartOrderPreferenceTitle: "Start-of-turn order",
  turnStartOrderFirst: "Before",
  turnStartOrderAny: "Any order",
  turnStartOrderLast: "After",
  turnStartOrderAsk: "Ask each time",
  turnStartOrderPreferenceHelp:
    "For this copy in this game on this device: Before → Any order → Ask each time → After. Automatic groups use a fixed order. Targets, payments and optional decisions remain your choice.",
  turnStartOrderStorageError:
    "The order preference could not be loaded or saved. Automatic ordering is paused; you can choose effects manually.",
  turnStartOrderReset: "Reset saved order",
  choicePromptDistinctHardware:
    "Choose up to {amount} pieces of hardware with different names.",
  choicePromptFreeMemoryForInstall:
    "Free MU: the selected programs are trashed, then the installation continues.",
  choicePromptOrderedCards: "Select the cards one by one in the desired order.",
  choicePromptCorpDrawBottomOne:
    "After drawing extra cards, choose one of the cards shown. The selected card goes on the bottom of R&D (Research and Development); all other cards shown go to HQ (your hand).",
  choicePromptScoredAgendaHqShuffleCredits:
    "Choose any number of agendas from HQ and show them to the Runner. Gain credits equal to {rate} times their combined agenda points. Then shuffle the chosen cards into R&D.",
  choicePromptTrashInstalledPrograms:
    "Choose {count} installed programs to trash.",
  choicePromptTrashInstalledHardware:
    "Wähle 1 installierte Hardware zum Trashen.",
  choicePromptTrashInstalledProgram:
    "Choose an installed Runner program to trash.",
  choicePromptInstalledBreakerRipCounter:
    "Choose an installed icebreaker for {amount} RIP counters.",
  choicePromptInstalledBreakerCounter:
    "Choose an installed icebreaker for {amount} −1 strength counters.",
  counterStrengthPenalty: "−1 strength counters",
  tooltipStrengthPenalty:
    "Each counter reduces this icebreaker’s strength by 1. This is not a virus counter; it persists until the icebreaker leaves play.",
  choicePromptGenericBidAmount: "Choose an amount",
  choicePromptClassicRunnerBidWithoutBaseLink:
    "No suitable Base Link card selected for this trace. In Classic, you need its Link ability to spend credits, so you can only bid 0 credits here.",
  choicePromptGenericSelectOption: "Choose an option",
  choicePromptGenericConfirm: "Confirm the decision",
  choicePromptRunnerDrawTaxRez: "Rez {card} immediately before drawing?",
  choicePromptAccessAbility: "Resolve the access ability",
  choicePromptAccessDamageQuantity: "Choose how much core damage to buy",
  choiceAccessDamageQuantity: "{cost} {credits} for {amount} core damage",
  choicePromptAardvarkRez: "Rez {card} and trash {target}?",
  choicePromptAdvancementMove: "Move advancement counters",
  choicePromptAdvancementPlacement: "Place advancement counters",
  choicePromptBlackIceOrBadPublicity:
    "Derez the Black ICE or take 2 bad publicity?",
  choicePromptCorpEconomyCreditChoice:
    "Take 1 credit or place 2 credits on an economy card?",
  choicePromptCorpStartRez: "Rez a card at the start of the turn?",
  choicePromptCorpScoredIceInstall:
    "You may install one piece of ice from HQ.",
  choiceDeclineScoredIceInstall: "Do not install ice",
  choicePromptCorpScoreBuild:
    "Choose: draw cards or install one non-agenda from HQ at normal cost, without another action.",
  choicePromptCorpHqUpgradeFirst:
    "Install one upgrade from HQ at normal cost, without another action. This chooses the fort for this activation.",
  choicePromptCorpHqUpgradeNext:
    "You may install another upgrade from HQ in the same fort at normal cost. Then draw 1 card.",
  actionTrashSourceAndDraw: "Trash this card: Draw {amount} cards",
  choiceDrawCards: "Draw {amount} cards",
  choiceInstallTurnIceReserve:
    "Install {card} at {server}, ICE {position} (outermost), for {credits} credits; rez separately",
  choicePromptIceReservePrepare:
    "Set aside up to {amount} ice from Archives as face-up, inactive spare parts?",
  choicePromptIceReservePrepareHqOrArchives:
    "Set aside up to {amount} ice in total from HQ and/or Archives as face-up, inactive spare parts?",
  choicePromptIceReserveTurn:
    "Install one spare part at the start of your turn? Rez remains separate.",
  actionPrepareIceReserve: "Set {card} aside from Archives as a spare part",
  choiceInstallIceReserve:
    "Install {card} at {server}, ICE 1 (innermost), for {credits} credits; rez separately",
  choicePromptIceReserve:
    "Install the spare part innermost before access? The Runner approaches it; rez remains a separate payment.",
  choiceLockSparePart: "Lock {card} for this run",
  choicePromptSparePartLock: "Which spare part should be locked for this run?",
  actionPrepareIceReserveHq: "Place {card} from HQ as a spare part",
  choiceDeclineIceReservePrepare: "Do not store any spare parts",
  choicePromptIceReservePrepareEmpty: "There is no eligible ice in HQ or Archives.",
  actionMaintainWithReserve:
    "{base} for {credits} credits using 1 advancement on {reserve} at {server}",
  choiceTerritoryUpkeep: "Pay upkeep or trash the Territory",
  choiceCyberneticHardwareTrash:
    "Choose up to {count} cybernetic hardware cards to trash",
  choiceScoredRunStartTagToll: "Pay {credits} credits or end the run",
  choiceScoredRunStartTagTollPay: "Pay {credits} credits",
  choiceScoredRunStartTagTollEnd: "End the run",
  choiceTerritoryHardwareSearch: "Find hardware in your stack, then reveal it.",
  choiceTerritoryResourceSearch:
    "Find a resource in your stack, then reveal it.",
  choiceTerritoryPay: "Pay {cost} credits",
  choiceTerritoryTrash: "Trash the Territory",
  choicePromptHardwareSearch:
    "Search the stack for hardware costing at most {amount} credits?",
  choicePromptHardwareInstall:
    "Which piece of hardware do you want to install for free?",
  choiceSearchHardware: "Search the stack",
  choiceShuffleWithoutInstall: "Shuffle without installing",
  choiceInstallFreeHardware: "Install {card} for free",
  choicePromptCorpDraw: "Draw after maintenance?",
  choiceCorpDraw: "Draw 1 card",
  choicePromptRemoveWear: "Remove wear from ice at this fort?",
  choiceRemoveWear: "Remove 1 wear counter from {target}",
  choiceSalvageSparePart: "Salvage {card}",
  choicePromptCorpStartOverloadAdvance: "Overload to develop a card?",
  choiceCorpStartOverloadAdvance:
    "Forgo one action and pay {credits} credits: place {amount} advancement counters on {card} ({server}, position {position})",
  choicePromptRunnerStartInstallOverload: "Overload for an extra action?",
  choiceOverloadForAction: "Overload for one action",
  choicePromptSparePartSalvage: "Salvage a face-up spare part?",
  choiceReturnSparePart: "Put {card} into Archives face up",
  choicePromptSparePartReturn:
    "Put a face-up spare part from this fort into Archives?",
  choicePromptTrashedProgramReserve: "Store a trashed program as a spare part?",
  choiceDeclineTrashedProgramReserve: "Do not store a program",
  choicePrepareProgramReserve: "Set {card} aside as a spare part",
  choicePromptProgramReserve:
    "Prepare a program from your heap for installation on a later turn?",
  choiceDrawAmount: "Draw {amount} {cards}",
  choicePromptDrawAmount: "How many cards do you want to draw?",
  choiceReplaceRootPosition: " (replace root card {position})",
  choiceInstallIcePosition:
    " (ICE position {position}, counted from the inside)",
  choicePromptCorpArchivesRootRez:
    "Rez the newly installed card at normal cost?",
  choicePromptCorpIceRezPayment:
    "Pay ICE rez costs: choose reserve sources and amounts; pay the rest from your regular credit pool.",
  choicePromptSuccessfulRunCreditReplacement:
    "Give up all accesses in exchange for credits?",
  choiceInstallCardAtServerForCredits:
    "Install {card} in {server} for {amount} {credits}",
  choicePromptTagsForCredits:
    "Take tags to gain credits if you receive them? Accesses continue normally.",
  choiceTakeTagsForCredits:
    "Take {tags} {tagNoun}; gain {credits} {creditNoun} if received",
  choiceAccessNormally: "Access normally",
  choiceGainCreditsInsteadOfAccess:
    "Give up all accesses and gain {amount} {credits}",
  choicePromptCounterPrevention: "Prevent the virus counter?",
  choicePromptCrashDraw: "{card}: choose the drawn card",
  choicePromptCreditLossSpend:
    "How many credits do you want to pay? The Corp loses that many credits.",
  choicePromptDamagePrevention: "Choose damage prevention",
  choicePromptTrashPrevention: "Choose trash prevention",
  choicePromptTrashPreventionTargets:
    "Choose threatened installed cards to protect",
  choiceProtectWithOverload:
    "{card}: pay {credits} {creditUnit} and overload to protect one other threatened program",
  choicePromptDamageReplacement: "Choose damage replacement",
  choicePromptDelayedSuccess: "{card}: Use ICE from HQ?",
  choicePromptExposeFort: "Choose a remote server to expose",
  choicePromptExposePrevention: "Prevent the expose effect?",
  choicePromptExtraDraw: "Draw an additional card?",
  choicePromptEncounterProfileCopy: "Copy the profile of rezzed ICE",
  choiceEncounterProfileDecline: "Do not copy a profile",
  choiceEncounterProfileCopy:
    "{card}: copy its profile with strength {strength} for {cost} credits",
  choicePromptEncounterCopy: "Choose rezzed ICE to copy for this encounter",
  choiceEncounterCopy: "{card} · strength {strength} · {cost} credits",
  choiceEncounterCopyDecline: "Keep current strength",
  badgeFranchise: "Franchise",
  tooltipFranchise: "Spend 1 franchise counter to skip the mandatory draw.",
  choicePromptFranchise:
    "Spend 1 franchise counter to skip the mandatory draw?",
  choiceSkipMandatoryDraw: "Spend 1 franchise counter · skip mandatory draw",
  choiceKeepMandatoryDraw: "Take the mandatory draw",
  choicePromptFreeRezIce: "{card}: rez ICE at no cost",
  choicePromptGypsyReveal: "{card}: reveal R&D",
  choicePromptHiddenResourceAfterMeatDamage:
    "Use a hidden resource after meat damage?",
  choicePromptIncubatorTransform: "{card}: choose a virus counter to double",
  choicePromptInvestmentFirmRedirect:
    "How many of the {amount} credits should be redirected to {card}?",
  choicePromptJackOutAfterRez: "Jack out after the rez?",
  choicePromptPaidSourceReturn: "Return the source to the grip?",
  choicePromptRunnerDepartureOrder: "Which card’s effect resolves next after leaving play?",
  choicePromptCorpMarkerOrder: "Which run-start counter resolves next?",
  choiceCorpMarkerNet: "{card} · {amount} net damage · {count} remaining",
  choiceCorpMarkerCore: "{card} · {amount} core damage · {count} remaining",
  choicePromptPdcaDamageReplacement: "Use {card}?",
  choicePromptPlayfulAiSplit: "{card}: choose how to split the die result",
  choicePromptRdCut: "Move cards to the bottom of R&D before access",
  choicePromptResourceTrashForCredits:
    "Trash another installed card to take 2 credits?",
  choicePromptReviewCard: "Review the card",
  choicePromptReviewInstalledCorpCards: "Review installed Corp cards",
  choicePromptRezOrTrashIce: "Rez or trash the selected ICE?",
  choicePromptRunBitSpend: "Declare the run-bit spend",
  choicePromptSatelliteMonitors: "Resolve the {card} dice series?",
  choicePromptSecurityPurgeTargets:
    "{card}: choose target servers for the revealed ICE",
  choicePromptSetupMulligan: "Choose what to do with the starting hand",
  choicePromptShuffleGrip:
    "{card}: Shuffle the Runner's grip into the stack and redraw?",
  choicePromptStartRunRedirect: "Redirect the run?",
  choicePromptTraceBaseLink: "Use a base-link card for the trace?",
  choicePromptTraceStartBoost:
    "Overload to increase this trace’s base strength before payments?",
  choiceKeepTraceSource: "Keep active; do not boost this trace",
  choiceTraceBoost: "Overload {card}: +{amount} base strength for this trace",
  choicePromptTraceStartReaction: "React before either trace bid?",
  choiceNormalMaintenanceDraw: "Draw {amount} cards",
  choiceNormalMaintenanceDecline: "Decline the draw",
  choicePromptRunTagReceiptRemoval:
    "Trash this resource and remove 1 received tag?",
  choiceRunTagReceiptRemoval: "Trash and remove 1 tag",
  choicePromptNormalMaintenanceIceWear:
    "Trash this resource to put 2 wear counters on rezzed ICE?",
  choiceNormalMaintenanceIceWear: "Put 2 wear counters on {card}",
  actionLoadHostedReserve: "Place {amount} credits from the bank on this card",
  choicePromptHostedWithdrawal:
    "Choose how many hosted credits to take into your credit pool.",
  choiceHostedWithdrawal: "Take {amount} credits into your credit pool",
  choiceOptionalTraceStart: "Initiate Trace {amount}",
  choiceOptionalTraceDecline: "Decline the trace",
  choicePromptOptionalTrace:
    "You may initiate the trace. Bids are chosen afterwards.",
  choicePromptNormalAdvance:
    "Pay for additional advancement counters on the card just advanced?",
  choiceNormalAdvancePay:
    "{card} · {server}, position {position}: additional advancement counters: {amount} · pay {cost} {credits}",
  choiceNormalAdvanceDecline:
    "{card} · {server}, position {position}: decline the additional counters",
  choicePromptGripHardwareReveal:
    "Choose whether to reveal a hardware card from your hand.",
  choiceGripHardwareReveal: "Reveal {card}",
  choicePromptFreeMaintenance:
    "Choose whether to repair one installed card for free.",
  choiceFreeMaintenance: "Repair {card} for free",
  choicePromptOnPlayTags: "Choose how many tags to remove for free.",
  choiceRemoveTags: "Tags to remove: {amount}",
  choiceKeepTags: "Do not remove any tags",
  actionHardwareSalvage: "Discard {discard} for {reward} credits",
  actionRepairCoreDamage: "Pay {cost} credits to remove 1 core damage",
  actionRunnerDiscardPriceHq:
    "Discard {discard} (printed cost: {price}) to review HQ cards privately",
  actionRunnerDiscardForBlackIce:
    "Discard {discard} ({price}) to trash {target} (rez cost {threshold})",
  actionRunnerDiscardForRoot:
    "Discard {discard} ({price}) against {target} (trash cost {threshold})",
  actionPaidReturnRunnerResource: "Pay {amount} credits to return {target}",
  actionInspectRunnerGrip: "Look at the Runner’s grip",
  actionTrashPublicUniqueResource: "Trash the installed resource {target}",
  actionRemoveRunnerHeapCard:
    "Remove {target} from the game from the Runner’s trash",
  amountPromptTrashRd:
    "How many cards do you want to trash face down from the top of R&D?",
  amountPromptIncome: "Gain {amount} {credits} per card.",
  amountPromptDamage:
    "How much unpreventable brain damage do you want to take?",
  amountPromptDamageIncome: "Gain {amount} {credits} per point of damage.",
  amountPromptPump: "Gain X strength and forgo your next X actions. Choose X.",
  amountPromptTags: "How many tags do you want to remove?",
  amountPromptWithdraw: "How many credits do you want to take?",
  amountPromptDeposit: "How many credits do you want to deposit?",
  amountPromptTurns:
    "For how many turns do you want 1 extra action each? Forfeit the next X credits you gain.",
  amountPromptPartition:
    "How many partition counters do you want to place? Each raises the trash cost by 1 credit.",
  amountPromptHardware:
    "How many non-cybernetic hardware cards do you want to trash?",
  amountPromptKludge: "Rez this ICE for free and add how many Kludge counters?",
  amountPromptRepair: "How much wear do you want to remove?",
  amountPromptRezStrength: "What strength do you want to rez at?",
  amountPromptRezTrace: "What strength and trace limit do you want to rez at?",
  amountPromptRezCounters: "How many Deus counters do you want to rez with?",
  amountPromptRezEnd:
    "How many “End the run” subroutines do you want to rez with?",
  actionTrashRdForIncome:
    "Trash {count} {cards} face down from R&D (+{credits} credits)",
  actionInstallIceInnermostWithOperation:
    "Install {card} (HQ card {position}) as the innermost ICE on {server}",
  choicePromptHardwareInstallBundle:
    "Install hardware from your hand without another action, or stop.",
  choiceHardwareInstallBundleDiscount: "use the one-time discount",
  choicePromptRunnerRequiredGripInstall:
    "Install a program or hardware from your hand.",
  choicePromptRunnerInstallThenRunTarget: "Choose HQ or R&D as the run target.",
  choicePromptRunnerDrawInstall:
    "Installing now costs no extra action. Pay the normal installation cost.",
  choicePromptNormalMaintenanceDraw:
    "Draw {amount} cards after the first normal maintenance of your turn?",
  choicePromptRunnerInstallationDraw:
    "Draw {amount} cards after the first qualifying installation of your turn?",
  choicePromptFirstDamageDraw:
    "Draw {amount} cards after the first damage suffered this turn?",
  choiceEncounterAugmentationAdd: "Add subroutine for {amount} wear counter",
  choiceEncounterAugmentationDecline: "Leave unchanged",
  choiceEncounterAugmentationAddHint:
    "Put {amount} wear counter on this ice (−1 strength per counter, minimum strength 0). For this encounter only, add before its other subroutines: “Trash 1 face-up installed Runner program of your choice.” Choose the program when this subroutine resolves.",
  choiceEncounterAugmentationDeclineHint:
    "Add neither a subroutine nor wear counters. Keep the existing subroutines.",
  choicePromptEncounterAugmentation:
    "For this encounter, add a subroutine before the others that trashes a Runner program?",
  runMatchingBreakerHint: "Matching icebreaker: {cards}",
  runMatchingBreakersHint: "Matching icebreakers: {cards}",
  runNoBreakerActionHint: "No icebreaker action is currently available.",
  choiceEncounterStrengthAdd:
    "Gain +{strength} strength for this encounter; add {amount} wear counter at its end",
  choiceEncounterStrengthDecline: "Decline the strength bonus and wear",
  choicePromptEncounterStrength:
    "Give this ice +{strength} strength for this encounter and {amount} wear counter at its end?",
  choicePrintedNormalMode: "Normal mode",
  choicePrintedMaintenanceMode: "Overload mode",
  choicePrintedRunnerLosesCredits: "The Runner loses {amount} {credits}.",
  choicePrintedRunnerLosesActions:
    "The Runner loses up to {amount} remaining {actions} of their turn.",
  choicePrintedEndRunUnlessRunnerPays:
    "End the run unless the Runner pays {amount} {credits}.",
  choicePrintedTraceTagsAndCreditLoss:
    "Trace {trace}. If successful, the Runner takes {tags} {tagNoun} and loses {amount} {credits}.",
  choicePrintedOverloadCost:
    "Cost: put 1 overload counter on this ICE (no active subroutines afterward).",
  choicePrintedEndRun: "End the run",
  choicePromptInstalledIceTrashProtection:
    "Respond to the attempt to trash ICE?",
  choiceInstalledIceTrashAllow: "Allow trash",
  choiceInstalledIceTrashRez: "Rez {source} ({location}, {credits}): {target}",
  choiceInstalledIceTrashPrevent:
    "Prevent trash of {target} with {source} ({location}, {credits})",
  actionRecoverIceFromArchives: "Recover ICE from Archives",
  actionRunnerTitleRecall: "Recall {target} ({count})",
  actionRecoverUpgradeFromArchives: "Recover an upgrade from Archives",
  choiceTemporaryEncounterIce: "Encountered ICE · {card}",
  choicePromptScoredAgendaHostOperations:
    "Host up to {amount} Operations from HQ or Archives",
  choiceScoredAgendaHostOperation: "{card} ({location}, position {position})",
  choiceHostedCountertrace:
    "Play {card} from {host} (position {position}, {credits} credits), trace {trace}",
  choicePromptPaidBreakCountertrace:
    "Respond to the paid icebreaker activation?",
  choicePaidBreakCountertracePlay:
    "Play {card} (HQ position {position}, {credits} credits), trace {trace}",
  choicePromptPrintedSubroutineMode: "Subroutine {number} · Choose a mode",
  actionRootSupportInstall: "Trash to install and rez a Sysop from HQ",
  actionRootSupportMove:
    "Derez and move {card} (position {position}) from {from} to {to}",
  choicePromptCriticalPath:
    "Choose one card from R&D and shuffle the remainder.",
  choiceCriticalPathTake: "Bring {card} into HQ",
  actionCriticalPathClick:
    "Search R&D: 1 action + 2 credits; also pay 1 agenda point, discard a random HQ card and lose 1 hand size",
  actionCriticalPathCredits:
    "Search R&D: 6 credits; also pay 1 agenda point, discard a random HQ card and lose 1 hand size",
  choicePromptMulticompile:
    "Plan up to five same-title HQ copies to install and rez.",
  choiceMulticompileCommit: "Confirm and install / rez ({count})",
  choiceMulticompileAdd:
    "{card} (HQ {position}) → {server}: {amount} {credits}",
  choicePromptRootSupportInstall:
    "Trash the source to install and rez a Sysop from HQ?",
  choicePromptRootSupportRez: "Rez the moved Sysop?",
  choiceRootSupportInstall:
    "{card} (HQ {position}) → {server}: install and rez for {amount} {credits}",
  choiceRootSupportRez: "Rez for {amount} {credits}",
  choicePromptCorpPaidRunSubroutine: "Pay to resolve this subroutine?",
  choicePromptRunnerBadPublicity:
    "Respond before the Corp gains bad publicity?",
  choiceRunnerBadPublicityRez: "Rez {card} in {server} for {amount} {credits}",
  choiceRunnerBadPublicityPrevent:
    "Pay {amount} {credits} and trash {sysop} to prevent bad publicity",
  choicePromptRunnerRandomFortOrJackOut:
    "Jack out or continue on a random other data fort?",
  choiceRandomOtherFort: "Continue on a random other data fort",
  choicePromptPrintedSubroutinePayment: "Pay the selected fee or end the run",
  choiceContinueTrace: "Keep the source; continue the trace normally",
  choiceTraceLinkOverload: "{card}: overload for +{amount} link for this trace",
  choiceFailTraceWithCard: "{card}: trash to end the trace unsuccessfully",
  choicePromptTraceCorpPayment: "Choose payment sources for the trace bid",
  choicePromptTraceLinkPayment:
    "How many credits from {card} will you spend to increase link?",
  choicePromptTracePostBidLink: "Use a post-bid link ability?",
  choicePromptTraceSuccessCancel: "Cancel the successful trace effect?",
  choicePromptCorpIceRedistributionSelect: "Choose up to four pieces of your installed ice, in the order you want to reposition them.",
  choicePromptCorpIceRedistributionPlace: "Choose a fort and position for {card}. Position 1 is innermost. ICE at that position and beyond moves one space outward.",
  iceRedistributionWaiting: "ICE awaiting placement",
  choicePromptCorpIceRedistributionRez: "You may rez one of the repositioned pieces of ice with a discount.",
  choiceCorpIceRedistributionPlace: "{server}: position {position}",
  choicePromptCorpArchivesIceHostRez: "Choose up to four pieces of ice in Archives to host faceup.",
  choicePromptCorpHostedIceTrashProgram: "Remove a hosted piece of ice from the game to trash a Runner program, or decline.",
  choiceCorpHostedIceTrashProgram: "Remove {hosted} to trash {target}",
  choicePromptCorpStartIceConvoy: "Move this ice to a different fort, with or without the ice just inside it?",
  choiceCorpIceConvoySolo: "{server}: move only this ice (+{amount} wear)",
  choiceCorpIceConvoyPair: "{server}: move both pieces of ice (+{amount} wear)",
  choicePromptFirstOutermostRewind:
    "Restart the run before the outermost piece of ICE or jack out.",
  choicePromptVacuumLink:
    "{card}: continue the run from the designated ICE or jack out?",
  choicePayOneCredit: "Pay 1 credit",
  choiceTakeOneTag: "Take 1 tag",
  choiceRezCardForCredits: "Rez {card} for {amount} {credits}",
  choiceAccessRemoveMarker: "Remove 1 advancement counter",
  choiceAccessRemoveMarkers: "Remove {count} advancement counters",
  choicePayCredits: "Pay {amount} {credits}",
  choiceUseAbility: "Use ability",
  choiceUseAbilityAndTrashSource: "Use ability and trash the source",
  choiceUseAbilityAndTapSource: "Use ability and tap the source",
  choiceDrawAdditionalCard: "Draw an additional card",
  choiceDoNotReplace: "Do not replace",
  choiceReplaceDamage: "Replace {amount} damage",
  choiceDoNotRedirectCredits: "Do not redirect credits",
  choiceRedirectCredits:
    "Redirect {amount} and place {total} credits on each copy of {card}",
  choiceDerezCard: "Derez {card}",
  choiceTakeBadPublicity: "Take {amount} bad publicity",
  choiceUseHiddenResource: "{card}: the Corp discards {amount} {cards} from HQ",
  choiceTakeOneCredit: "Take 1 credit",
  choicePlaceCreditsOnEconomyCard: "Place 2 credits on economy card {number}",
  choicePreventExposeWithCard: "{card}: prevent the expose effect",
  choiceRezCard: "Rez {card}",
  choiceRunStartOverload:
    "Overload {server} ICE {position} · {card}: all {count} other ice get +{amount} strength for this run",
  choiceFinishRunStart: "Finish the run-start window",
  choicePromptRunStartEffects: "Choose an effect at run start.",
  choiceRunStartIceSwap:
    "{source} (root {sourcePosition}): Swap {first} ↔ {second} ({amount} credits)",
  choiceDoNotRedirectRun: "Do not redirect the run",
  choiceRedirectRunWithCard: "{card}: redirect the run",
  choiceReorderIceWithCard: "{card}: reorder ICE",
  choiceTakeCreditsSetAsideDice:
    "Take {creditsTaken} {credits}; set aside {dice} {diceLabel}",
  choiceTrashCard: "Trash {card}",
  choiceLeaveInHeap: "Leave in the Heap",
  choicePayOneReturnToGrip: "Pay 1 credit and return to the grip",
  choiceReceiveVirusCounter: "Receive the virus counter",
  choicePayOneWithCard: "{card}: pay 1 credit",
  choiceDoNotRez: "Do not rez",
  choiceResolveDiceSeries: "Resolve the dice series",
  choiceContinueFromDesignatedIce: "Continue the run from the designated ICE",
  choiceJackOutWithCost: "Jack out ({amount} {credits})",
  choiceContinueBeforeOutermostIce: "Continue the run before the outermost ICE",
  choiceJackOut: "Jack out",
  choiceShuffleRunnerGrip: "Shuffle the Runner's grip and draw a new grip",
  choiceSelectIce: "Select {card}",
  choiceCutCards: "Move {amount} {cards} to the bottom of R&D",
  choiceUseBaseLinkCard: "{card}: use base link {amount}",
  choiceUsePostBidLinkCard: "{card}: +{amount} link",
  choiceCancelTraceWithCard: "{card}: cancel the trace effect",
  choiceDoNotCancelTrace: "Do not cancel the trace effect",
  choiceDoNotUseBaseLink: "Do not use a base-link card",
  choiceDoNotUsePostBidLink: "Do not use a post-bid link ability",
  choiceNoAdvancementCounters: "Do not move advancement counters",
  choiceMoveAdvancementCounters:
    "Move {amount} advancement counters from {source} to {target}",
  choicePlaceAdvancementCounters:
    "Place {amount} advancement counters on {target}",
  choicePlaceAdvancementCountersSplit:
    "Place {firstAmount} on {firstTarget} and {secondAmount} on {secondTarget}",
  choicePreventDamageWithCard: "{card}: prevent {amount} damage",
  choicePreventTagsWithCard: "{card}: prevent {amount} {tags}",
  choicePreventTrashWithCard: "{card}: prevent {amount} trash effect(s)",
  choiceIncreaseDamageWithCard: "{card}: increase damage by {amount}",
  choiceDoNotPrevent: "Do not prevent",
  choicePromptTagShield:
    "The Corp can bypass {card}. Each tag it lets through is paid for separately.",
  choiceTagShieldPass: "Avoid all tags (0 credits)",
  choiceTagShieldPay: "Pay {credits} {creditUnit}: let {amount} {tags} through",
  choiceConnectionNetDamagePrevention:
    "Tap {source} and trash {target} (resource {position}): prevent {amount} net damage",
  actionSwitchHostedDeck: "Switch the hosted Deck",
  actionInstallDeckInHost: "Install Deck in {host}",
  choicePromptDeckHostSwitch:
    "{card}: install a Deck from your hand or turn a parked Deck face up.",
  choiceRestoreHostedDeck: "Turn {target} face up (free)",
  choiceInstallHostedDeck: "Install {target} ({credits} {creditUnit})",
  choiceInstallHostedDeckWithPoints:
    "Install {target} ({credits} {creditUnit} and {points} agenda point)",
  choiceAllowMeatDamage:
    "Pay {creditsAmount} {credits}: allow {damageAmount} meat damage",
  choiceUseCard: "Use {card}",
  choiceRunBitAmount: "Spend {amount} run bits",
  choiceReplaceNoDamage: "Do not replace damage",
  choiceUsePdcaCounters: "Replace {amount} damage with PDCA counters",
  choicePutCardOnTop: "Put {card} on top of the Stack",
  choiceRevealFirstRdCard: "Reveal the first card of R&D",
  choiceRevealNextRdCard: "Reveal the next card of R&D",
  choiceAgendaToHqAndShuffle: "Add the agenda to HQ and shuffle R&D",
  choiceShuffleAndFinish: "Shuffle R&D and finish the effect",
  choiceFinishEffect: "Finish the effect",
  choiceDoubleVirusCounterOnCard: "{card} ({amount})",
  choiceDoubleServerCounter: "{counter} on {server} ({amount})",
  choiceSharedCounter: "{counter} ({amount})",
  choiceEnforceSpendCapWithCard: "{card}: enforce the spending declaration",
  choiceRezAndEnforceSpendCapWithCard:
    "Rez {card} and enforce the spending declaration",
  choiceReceiveTag: "Take the tag",
  choiceAllowTrash: "Allow the trash effect",
  choiceDoNotIncrease: "Do not increase damage",
  choiceAllowPrevention: "Allow prevention",
  choiceCancelPrevention: "Pay 1 agenda point and cancel prevention",
  choiceSelectProtectedCards: "{card}: select cards to protect",
  choicePlayCard: "Play {card}",
  choiceTriggerCard: "Trigger {card}",
  choiceReplaceDamageWithTags: "Replace damage with {amount} {tags}",
  choiceRezCardWithX: "Rez {card} with X={amount}",
  choiceRezCardWithEtr: "Rez {card} with {amount} ETR subroutines",
  choiceRezCardAsSubtype: "Rez {card} as {subtypes}",
  choiceSelectFieldCard: "Select field card",
  choiceSelectFieldCards: "Select field cards",
  choiceClearSelection: "Clear selection",
  runCurrentEncounter: "Current: encountering {ice}",
  runCurrentApproach: "Current: approaching {ice}",
  runCurrentBeforeIce: "Current: before {ice}",
  nounCreditOne: "credit",
  nounCreditOther: "credits",
  nounAgendaPointOne: "agenda point",
  nounAgendaPointOther: "agenda points",
  nounActionOne: "action",
  nounActionOther: "actions",
  nounCardOne: "card",
  nounCardOther: "cards",
  nounTagOne: "tag",
  nounTagOther: "tags",
} as const;

export type ActionPresentationMessageKey =
  keyof typeof EN_ACTION_PRESENTATION_MESSAGES;

const DE_ACTION_PRESENTATION_MESSAGES: Record<
  ActionPresentationMessageKey,
  string
> = {
  counterSabotagePromptSource:
    "Kein Zugriff. Wähle eine Karte oder lass die Marker unverändert.",
  counterSabotagePromptIce:
    "Wähle die ICE-Marker und bestätige anschließend den Gesamtpreis von 1 Credit je Marker.",
  counterSabotagePromptDestination:
    "Wähle eine andere installierte, entwickelbare Karte, die die Marker erhält.",
  counterSabotagePromptFallback:
    "Keine andere geeignete Karte. Entwicklungsmarker für je 2 Credits entfernen?",
  counterSabotageDecline: "Marker unverändert lassen",
  counterSabotageChooseIce: "Marker auf {target} auswählen",
  counterSabotageChooseAdvance:
    "{amount} Entwicklungsmarker von {target} auswählen",
  counterSabotageRootSlot: "Root-Karte {number} in {server}",
  counterSabotageAdvancement: "Entwicklung",
  counterSabotageAddIce: "Einen Marker des Typs {counter} auswählen",
  counterSabotageCommitIce: "{amount} Marker für {cost} Credits entfernen",
  counterSabotagePayAdvance:
    "{amount} Entwicklungsmarker für {cost} Credits entfernen",
  aubreyActivate: "{source}: Zahle {credits} Credits für zwei Runs am Zugende",
  aubreyActivateOnCard: "Für {credits} Credits zwei Runs in Folge durchführen",
  actionFortIceStrength: "{price} {credits} zahlen · Alle ICE an {fort} erhalten im nächsten Runnerzug +{amount} Stärke",
  aubreyRun: "{source}: Run {ordinal} von 2 auf {server}",
  aubreyBlocked: "{source}: Kein legales Ziel für den verbleibenden Run",
  aubreyFinish: "{source}: Zug abschließen",
  actionPreventIceSubroutine: "Subroutine {number} verhindern",
  actionRifleRollToPass: "Würfeln, um das ICE zu passieren",
  actionRifleBoostStrength: "Stärke um 1 erhöhen",
  choiceRunnerTemporaryConnectionSearch:
    "Wähle einen Kontakt aus dem Stack zur Installation für diesen Zug.",
  choiceRunnerReservedProgramSearch:
    "Wähle ein Programm aus dem Stack. Bis zu 2 Credits sind nur für seine Installation reserviert.",
  choicePromptRunnerUninstallTwoPrograms:
    "Zwei verschiedene Programme deinstallieren und in den Stack mischen",
  actionRotateOrderedProgram: "Oberstes Programm nach unten legen",
  choicePromptRunnerOrderedProgram:
    "Oberstes Programm behalten oder nach unten legen?",
  choiceOrderedProgramKeep: "Für {credits} Credit(s) {program} behalten",
  choiceOrderedProgramRotate: "{program} nach oben drehen",
  choicePromptRunnerHardwareReserveRoll: "Für Hardware-Credits würfeln?",
  choiceHardwareReserveRoll: "Würfeln",
  choiceHardwareReserveSkip: "Nicht würfeln",
  choicePromptCorpRunStartSelfMove:
    "Eigenes ICE beim Start dieses Runs verschieben?",
  choicePromptCorpSwappedIceRez:
    "Eines der vertauschten ICE zu seinen normalen Kosten rezzen?",
  choicePromptCorpFortAdvance:
    "1 Credit zahlen, um eine Karte in diesem Fort zu entwickeln?",
  choicePromptBadPublicityTradeAmount:
    "Anzahl zu entfernender Punkte schlechter Publicity wählen",
  choiceCorpRunStartSelfMove:
    "{card} nach {server} verschieben ({amount} Credit)",
  choiceCorpFortAdvance: "1 Credit zahlen: {card} entwickeln",
  choiceBadPublicityTradeAmount: "Schlechte Publicity entfernen: {amount}",
  actionUpgradeExchange: "{card} in {server} austauschen",
  actionUpgradeExchangeDetails:
    "Suche in F&E einen andersnamigen passenden Ersatz für {card} in {server}. Zahle normale Installations- und Pflicht-Rezkosten; mische F&E.",
  choicePromptUpgradeExchange:
    "Wähle bis zu 1 bezahlbaren Ersatz aus F&E oder behalte das vorhandene Upgrade.",
  choicePromptDelayedInstallDestination:
    "{card}: Installationsziel für das Programm wählen",
  choiceInstallInMemory:
    "Im Programmspeicher installieren (bei Bedarf Programme trashen)",
  choiceInstallOnHost: "Auf {card} installieren",
  choiceInstallIceAtServer: "In {server} installieren",
  choiceInstallLocationArchives: "dem Archiv",
  choiceInstallLocationNewRemote: "einem neuen Remote",
  choiceInstallIceAtServerWithX: "In {server} installieren (X={amount})",
  choiceInstallIceAtServerWithEtr:
    "In {server} installieren ({amount} ETR-Subroutinen)",
  choiceInstallIceAtServerAsSubtype: "In {server} installieren ({subtypes})",
  actionMandatoryDraw: "Pflichtkarte ziehen",
  actionGainCredit: "Credit nehmen",
  actionDrawCard: "Karte ziehen",
  actionUseCardAbility: "Kartenfähigkeit nutzen",
  actionHiddenResourceTarget: "Verdeckte Ressource #{number}",
  actionBoostCardStrengthForRun:
    "{target} für diesen Run +{amount} Stärke geben",
  actionRollCardStrengthForRun:
    "W6 für {target}: bei {threshold}–6 +{amount} Stärke für diesen Run",
  actionBoostCardStrengthForEncounter:
    "{target} für diese Begegnung sicher +{amount} Stärke geben",
  actionRollCardStrengthForEncounter:
    "W6 für {target}: bei {threshold}–6 +{amount} Stärke für diese Begegnung",
  actionJackOutWithCost: "Run abbrechen ({amount} {credits})",
  actionJackOut: "Run abbrechen",
  actionDeclineRez: "Nicht rezzen",
  actionContinueToApproach: "Weiter zur Annäherung",
  actionContinueToAccess: "Weiter zum Zugriff",
  actionContinueRun: "Run fortsetzen",
  actionSingleVirusCounterRemoval:
    "Einen Virusmarker bei {target} entfernen ({cost} Credits)",
  actionVirusCounterCorpPool: "der Korp",
  actionTemporarilyDerezNamedIce: "{count} gleichnamige ICE derezzen",
  choiceFreeRezTempDerezzedIce: "{card} kostenlos rezzen",
  choiceKeepTemporarilyDerezzedIce: "Derezzed lassen",
  placeHackCountersOnBreaker: "Drei Hackmarker auf {target} legen",
  choiceRunnerInspectionSelectHq: "HQ-Karten wählen, die der Runner sehen darf",
  choiceRunnerInspectionViewStack:
    "Die obersten Stackkarten in ihrer Reihenfolge ansehen",
  choiceRunnerInspectionViewHq: "Die gezeigten HQ-Karten ansehen",
  choiceRunnerInspectionViewRd:
    "Oberste F&E-Karten in Stapelreihenfolge ansehen",
  choiceRunnerInspectionShuffleRd: "1 Credit für das Mischen von F&E zahlen?",
  choiceRunnerInspectionShufflePay: "1 Credit zahlen und F&E mischen",
  actionRemoveCyberPsychosis:
    "{target} trashen und einen Cyberpsychosemarker entfernen",
  actionRemoveRunnerRunQuota:
    "{target} trashen und 1 Netzpsychosemarker entfernen",
  choiceRunnerInspectionShuffleDecline: "F&E unverändert lassen",
  choicePromptRemoveHackCounter:
    "Wähle ein Programm, das einen Hackmarker verliert",
  actionAddBreakerStrengthCounter: "Einen +1-Stärkemarker auf {target} legen",
  actionStealthStrengthPass: "Mit Tarncredits am ICE vorbeigehen",
  actionStealthStrengthBoost: "Stärke mit Tarncredits erhöhen",
  actionTrashStealthToTrashIce:
    "{cost} opfern, um {target} zu trashen ({n}/{total})",
  actionLicenseRunBaseZero: "Run auf {server}: {ice} mit Grundstärke 0",
  actionLicenseIceCodeGates: "Code Gates",
  actionLicenseIceWalls: "Walls",
  choicePromptLicenseHardwareInstall:
    "Eine Hardware von der Hand kostenlos installieren?",
  choiceLicenseHardwareTarget: "{card} kostenlos installieren",
  choiceLicenseHardwareDecline: "Keine Hardware installieren",
  choicePromptLicenseBreakerTrash:
    "Wähle Icebreaker zum kostenlosen Trash oder verzichte",
  choiceLicenseBreakerTarget: "{targets} kostenlos trashen",
  choiceLicenseBreakerDecline: "Keine Icebreaker trashen",
  actionLicenseTrashRdTop: "Oberste F&E-Karte verdeckt trashen",
  actionLicenseEncounterBreak:
    "Alle Subroutinen brechen und auf die nächste Aktion verzichten",
  choicePromptLicenseArchivesShuffle: "Gesamtes Archiv in F&E mischen?",
  choiceLicenseShuffleArchives: "Archiv in F&E mischen",
  choiceLicenseKeepArchives: "Archiv liegen lassen",
  actionLicenseAgendaBlackOps: "Schwarze Operation",
  actionLicenseAgendaGrayOps: "Graue Operation",
  actionLicenseAgendaResearch: "Forschung",
  actionInstallAgendaLicense: "Installieren und {subtype} wählen",
  actionChangeAgendaLicense: "{subtype} wählen",
  actionProtectedRun: "Hardware trashen und Run auf {server} (ICE +{strength})",
  actionRunAndLockIceRez: "Run auf {server}; Rez von ICE {position} sperren",
  actionTrashBreakDrainStealth:
    "Programm trashen: alle Subroutinen ({count}) brechen und Tarncredits verlieren",
  actionRemoveMurphyCounter: "1 Murphy-Marker von {target} entfernen",
  choiceResourceControlDiscard: "Wähle eine Handkarte zum Abwerfen.",
  choiceMurphyProgramCounterTarget:
    "Wähle ein installiertes Programm für einen Murphy-Marker.",
  counterMurphyMarker: "Murphy-Marker",
  actionRemoveRipCounter: "1 RIP-Marker von {target} entfernen",
  actionRequiredInstallRun: "Pflicht-Run auf {server}",
  actionRequiredInstallRunUnavailable: "Kein legales Ziel für den Pflicht-Run",
  actionCorpEncounterPass: "Weiter zum Runner",
  archivesInstallChooseCard:
    "Offene Node oder offenes Upgrade aus dem Archiv wählen",
  archivesInstallChooseServer: "Zielfort für {card} wählen",
  archivesInstallBack: "Zurück zur Kartenauswahl",
  archivesInstallCancel: "Auswahl abbrechen",
  archivesInstallAbility: "{card}: Aus dem Archiv installieren",
  actionCorpEncounterPassHint:
    "Jetzt keine weitere Begegnungsfähigkeit nutzen. Der Runner handelt als Nächstes in dieser Begegnung; offene Subroutinen bleiben bestehen.",
  actionPostPassKeepIce: "{card}: liegen lassen",
  actionPostPassReturnIce: "{card}: nach HQ zurücknehmen",
  actionPostPassReturnIceGain:
    "{card}: nach HQ zurücknehmen (+{count} {credits})",
  actionPostPassPayCredits: "{card}: {count} {credits} zahlen",
  actionPostPassPayTax: "Fort-Pass-Kosten zahlen ({count} {credits})",
  strengthCounterPuzzleOne: "Rätselmarker",
  strengthCounterAcidOne: "Säuremarker",
  strengthCounterLeechOne: "Egelmarker",
  strengthCounterPuzzle: "Rätselmarker",
  strengthCounterAcid: "Säuremarker",
  strengthCounterLeech: "Egelmarker",
  actionStrengthCounterTarget: "{target} für {amount} {counter} wählen",
  actionStrengthCounterAccept: "{amount} {counter} auf {target} legen",
  actionStrengthCounterPay: "{price} Credits zahlen, um {target} zu schützen",
  actionStrengthCounterForgo:
    "Auf die nächste Aktion verzichten, um {target} zu schützen",
  tooltipStrengthCounter:
    "{amount} {counter}. Dauerhafte Stärkemarker auf diesem ICE oder Icebreaker.",
  actionPostPassEndRun: "Run beenden",
  actionPostPassPreventStrength:
    "{card}: Stärke-Bonus +{amount} verhindern ({count} {credits})",
  actionPostPassAllowStrength: "{card}: Stärke-Bonus +{amount} zulassen",
  actionAccessCard: "Zugriff auf Karte",
  accessWithServer: "{server}-Zugriff: {status}",
  accessStealable: "Diese Agenda kann jetzt gestohlen werden.",
  accessSawArchive: "Du hast diese Karte im Archiv gesehen. Du kannst weiter zugreifen oder den Zugriff abschließen.",
  accessFreeSource: "Gratis trashen",
  accessCanFreeTrash: "{source}: Du kannst diese Karte kostenlos trashen, auch wenn sie normalerweise keine Trashkosten hat.",
  accessCanTrash: "Du kannst diese Karte jetzt trashen oder den Zugriff abschließen.",
  accessCanContinue: "Der Zugriff auf diese Karte ist abgeschlossen. Du kannst direkt zur nächsten Karte weitergehen.",
  accessRdShown: "Angezeigte Karte aus F&E.",
  accessShown: "Angezeigte Karte. Du kannst das Fenster schließen.",
  accessCannotTrash: "Du hast aktuell nicht genug Credits, um die Trashkosten zu bezahlen. Du kannst den Zugriff abschließen.",
  accessNoCost: "Diese Karte hat keine Trashkosten. Du kannst den Zugriff abschließen.",
  accessComplete: "Diese Karte hat keine Trashkosten. Der Zugriff ist abgeschlossen.",
  accessActorCorp: "Die Korp",
  accessActorRunner: "Der Runner",
  accessObservedAgenda: "{actor} kann diese Agenda jetzt stehlen.",
  accessObservedArchives: "{actor} hat diese Karte im Archiv gesehen.",
  accessObservedTrash: "{actor} entscheidet jetzt, ob diese Karte getrasht oder liegen gelassen wird.",
  accessObservedDone: "{actor} hat diese Karte gesehen. Der Zugriff ist abgeschlossen.",
  accessStealCost: "{source}: {amount} {credits} zusätzliche Stehlkosten.",
  accessCannotSteal: "Du hast nicht genug Credits, um diese Agenda zu stehlen.",
  accessPay: "{amount} {credits} wegen {source} bezahlen",
  accessStealSource: "Stehlkosten",
  accessAnd: "{first} und {last}",
  accessNext: "Nächste Karte",
  accessNextServer: "Nächste {server}-Karte",
  accessStealServer: "Agenda aus {server} stehlen",
  accessPaySteal: "Zahlen & stehlen",
  accessFreeTrashServer: "Kostenlos aus {server} trashen",
  accessFreeTrash: "Kostenlos trashen",
  accessTrashServer: "Aus {server} trashen",
  accessTrashResource: "Resource trashen",
  accessDontSteal: "Nicht stehlen",
  accessDontTrash: "Nicht trashen",
  accessContinue: "Weiter",
  accessDeclineNext: "{choice} – nächste Karte",
  accessDeclineEnd: "{choice} – Zugriff beenden",
  accessEnd: "Zugriff beenden",
  accessFinish: "Zugriff abschließen",
  accessInstallProgram: "{card} als Programm installieren",
  accessDeclineInstall: "{card} nicht installieren",
  accessProgramStatus: "Du kannst diese Agenda als Programm installieren.",
  accessPaidSteal: "{payment} und {action}",
  actionFinishAccess: "Zugriff abschließen",
  actionInstallDeckWithBits:
    "Deck mit {amount} Deck-Installations-Bits installieren",
  actionInstallDeckWithoutBits:
    "Deck ohne Deck-Installations-Bits installieren",
  actionInstallHardwareWithBits:
    "Hardware mit {amount} reservierten Bits installieren",
  actionInstallHardwareWithoutBits: "Hardware ohne Reserve installieren",
  tooltipHardwareInstallCredits:
    "{amount} Bits, nur zum Installieren von Hardware.",
  tooltipDeckInstallCredits: "{amount} Bits, nur zum Installieren eines Decks.",
  actionDeclineAgendaVoluntarily: "Agenda freiwillig nicht stehlen",
  actionDeclineAgendaForCredits:
    "Agenda nicht stehlen · {credits} Credits erhalten",
  actionStealAgenda: "Agenda stehlen",
  actionAdvanceCard: "Installation ausbauen",
  actionPlaceAdvancementOnOneCard:
    "{amount} Entwicklungsmarker auf 1 Karte legen",
  actionEndTurnWithRunIncome: "Zug beenden (Einkommen aus Runs: {amount})",
  actionEndTurn: "Zug beenden",
  actionBeginTurnEnd: "Zum Zugende gehen",
  actionStopInstallSequence: "Installationssequenz beenden",
  actionConfirmDecision: "Entscheidung bestätigen",
  actionInstall: "Installieren",
  actionInstallProtectServer: "Vor {server}",
  actionInstallIceHeading: "{fort} · Position 1 ist ganz innen.",
  actionInstallIcePosition: "Position {position}",
  actionInstallProtectServerPosition:
    "Vor {server} an ICE-Position {position} installieren",
  choiceDeclineDraw: "Auf das Ziehen verzichten",
  choicePromptPrintedDraw: "Mit dieser Subroutine Karten ziehen?",
  actionInstallInServer: "In {server}",
  actionInstallReplaceAsset: "In {server} (Node ersetzen)",
  actionInstallReplaceNamedAsset:
    "In {server} ({card} ersetzen, als {position}. Karte installiert)",
  actionInstallOnServer: "Installieren: {server}",
  actionSelectInstallServer: "Auf {server} ausrichten",
  actionCreateRemote: "Neues Remote erstellen",
  actionInstallNormal: "Normal installieren",
  installNoCardCredits: "Ohne Kartencredits",
  installOneBit: "1 Bit",
  installBits: "{amount} Bits",
  actionInstallWithProgramTrash: "Mit Programmtrash installieren",
  actionPlay: "Spielen",
  actionPlayGainCredits: "Erhalte {amount} {credits}",
  actionPlayMeatDamage: "Verursache beim Runner {amount} Körperschaden",
  actionPlayNetDamage: "Verursache beim Runner {amount} Netzschaden",
  actionPlayCoreDamage: "Verursache beim Runner {amount} Hirnschaden",
  actionVirusHandDraw: "Ziehe {count} {cards}",
  actionVirusHandDrawDetails:
    "Ziehe {count} {cards}. Wähle danach 1 Karte aus deinem gesamten HQ und lege sie verdeckt ganz unter F&E.",
  actionVirusHandPurge: "Bereinigen: {target}",
  actionVirusHandPurgeDetails:
    "Entferne alle Virusmarker an dieser Stelle: {target}. Ziehe anschließend {count} {cards}. Andere Marker und Virusprogramme bleiben bestehen.",
  actionVirusHandCorpTarget: "Korp",
  actionVirusHandIceTarget: "{card} · {server}, ICE {position}",
  actionVirusHandIceTargetShort: "{server} · ICE {position}",
  actionAdvance: "Ausbauen",
  actionAdvanceAmount: "Entwickeln +{amount}",
  actionAdvanceOneCounter: "Entwickeln: +1 Entwicklungsmarker",
  actionAdvanceWithSources:
    "Mit {sources} insgesamt {amount} Entwicklungsmarker legen.",
  actionAdvanceSourcePosition: "{source} (Position {position})",
  actionScore: "Scoren",
  actionRez: "Rezzen",
  actionRezWithX: "Mit X={amount} rezzen",
  actionRezWithEtr: "Mit {amount} ETR-Subroutinen rezzen",
  actionRezAsSubtype: "Als {subtypes} rezzen",
  actionTrash: "Trashen",
  actionThisCard: "diese Karte",
  actionPlayWithInstalledTrash:
    "Spielen: {target} trashen (Hardware {position})",
  actionTrashForAdvancement:
    "{target} trashen: {amount} Entwicklungsmarker legen",
  actionSteal: "Stehlen",
  actionSearchProgram: "Programm suchen",
  actionGeneric: "Aktion nutzen",
  actionUseNamedCardAbility: "{card} nutzen",
  actionInstallCard: "{card} installieren",
  actionPlayCard: "{card} spielen",
  actionAdvanceNamedCard: "{card} ausbauen",
  actionScoreCard: "{card} scoren",
  actionRezCard: "{card} rezzen",
  actionCyberpunkBreachTrash: "Mit Solo kostenlos trashen ({remaining} übrig)",
  actionAccessTrashReward: "Trashen, danach {reward} Credits erhalten",
  actionAccessFreeTrashReward:
    "Kostenlos trashen, danach {reward} Credits erhalten",
  actionTrashCard: "{card} trashen",
  actionLeavePlayPay: "{action} · {amount} {credits} zahlen",
  actionLeavePlayLose:
    "{action} · Du verlierst das Spiel ({amount} {credits} nötig)",
  actionStealCard: "{card} stehlen",
  actionRemoveTag: "Tag entfernen",
  actionPurgeVirusCounters: "Virus-Counter purgen",
  actionForgoAction: "Aktion aussetzen",
  actionMoveToSetAside: "Karte zur Seite legen",
  actionMoveToRemoved: "Karte aus dem Spiel entfernen",
  actionReturnFromSetAside: "Beiseitegelegte Karte zurückholen",
  actionChangeControl: "Kartenkontrolle wechseln",
  actionEnterMaintenance: "Überlasten",
  actionTrashSource: "Diese Karte trashen",
  actionOverloadCard: "Überlasten: {card}",
  actionMaintainCard: "Wartung: {card}",
  actionDeclineMaintenance: "Ohne Überlastung fortsetzen",
  actionRepairCard: "Wartung durchführen",
  maintenancePaymentPool: "{amount} freie Credits",
  counterNormalMaintenanceCredits: "Wartungscredits",
  tooltipNormalMaintenanceCredits:
    "{amount} Credits auf dieser Karte. Du darfst sie nach Rabatten für normale Wartungsaktionen eigener installierter Karten ausgeben. Die Quelle wird getrasht, sobald sie leer ist.",
  maintenancePaymentSource: "{amount} Credits von {card}",
  actionHeapInstall: "{target} aus der Ablage installieren",
  actionRepairIceAmount: "{target} reparieren (Verschleiß −{amount})",
  actionRepairIce: "ICE reparieren",
  iceRepairChooseTargets:
    "Wähle ICE direkt auf dem Brett aus (höchstens {max}).",
  iceRepairSelectTarget: "ICE zur Reparatur auswählen",
  iceRepairUnselectTarget: "ICE aus der Reparaturauswahl entfernen",
  actionAddIceStrain: "{amount} Verschleißmarker legen",
  actionMeasureIce: "ICE vermessen ({amount} Stärke)",
  actionPrepareSparePartMemory: "Ersatzteil für +{amount} MU anbringen",
  actionPrepareReserveTrade: "Ersatzteil für den nächsten Zug bereitstellen",
  choiceSellReserveTrade:
    "{card} aus dem Spiel entfernen und {credits} Credits erhalten",
  actionTrashReserveMaterial: "{card} aus der Hand trashen",
  choiceKeepReserveTrade: "{card} als Ersatzteil liegen lassen",
  choiceReturnReserveTrade: "{card} auf die Hand nehmen",
  choicePromptFortTrashDamage: "Für Netzwerkschaden bezahlen?",
  choicePayFortTrashDamage: "{credits} Credit zahlen, um {amount} Netzwerkschaden zu verursachen",
  choiceDeclineFortTrashDamage: "Nicht bezahlen",
  choicePromptReserveTrade: "Über das Ersatzteil entscheiden",
  actionReserveHostedCredits: "Vorrat aufbewahren",
  actionReleaseHostedCredits: "Vorrat freigeben",
  actionReserveNamedHostedCredits: "{card}: Vorrat aufbewahren",
  actionReleaseNamedHostedCredits: "{card}: Vorrat freigeben",
  tooltipHostedCreditsReserved:
    "{amount} {credits} aufbewahrt. Zum Bezahlen den Vorrat im Kartenmenü freigeben.",
  actionHostedCreditsReservationHelp:
    "Diese Credits bleiben bis zur Freigabe auf der Karte und werden nicht automatisch ausgegeben. Das Umschalten kostet keine Aktion und keine Credits.",
  costSourceMaintenance: "Quelle überlasten",
  costSourcesMaintenance: "{count} Quellen überlasten",
  serverRd: "F&E",
  serverArchives: "Archiv",
  serverNewRemote: "neuem Remote",
  serverRemote: "Remote {number}",
  cardActionsMenu: "Kartenaktionen",
  cardRunMenu: "Run starten",
  cardRunTargets: "Run-Ziel auswählen",
  cardActionMenuBack: "Zurück",
  actionRunOn: "Run auf {server}",
  actionPlayOn: "Spielen auf {server}",
  actionInstallIn: "In {target} installieren",
  actionInstallHosted: "Gehostet installieren",
  actionTargetServer: "Auf {server} ausrichten",
  actionScoreSelectServer: "Scoren: {server} wählen",
  actionStrengthIncrease: "Stärke {amount}",
  actionBreakAndReturnToGrip:
    "Subroutine {number} brechen und dieses Programm zurück auf die Hand nehmen",
  actionBreakSubroutine: "Subroutine {number} brechen",
  targetSubroutine: "Subroutine {number}",
  actionBreakSubroutines: "{count} Subroutinen brechen",
  actionBreakNumberedSubroutines: "Subroutinen {numbers} brechen",
  actionTakeCredits: "{count} {credits} nehmen",
  actionRemoveSelectedTags: "{count} {tags} entfernen",
  actionTakeCreditsFromThisCard:
    "{card}: {count} {credits} von der Karte nehmen",
  actionLoadCredits: "{count} {credits} laden",
  actionPayCredits: "{count} {credits} bezahlen",
  actionRemoveCounter: "{counter} entfernen",
  actionRemoveCounterFrom: "{counter} von {target} entfernen",
  actionSetAsideCard: "{card} zur Seite legen",
  actionTakeCardFromHeap: "{card} aus der Ablage auf die Hand nehmen",
  actionTakeTopHeapCard: "Oberste Karte aus der Ablage auf die Hand nehmen",
  groupCards: "Karten ziehen",
  groupCredits: "Credits",
  groupCardAbility: "Kartenfähigkeit",
  groupRun: "Run",
  groupInstall: "Installieren",
  groupPlay: "Spielen",
  groupAgendaServer: "Agenda/Server",
  groupAdvance: "Ausbauen",
  groupRez: "Rezzen",
  groupEncounter: "Begegnung",
  groupAccess: "Zugriff",
  groupTrash: "Trashen",
  groupTagsResources: "Tags/Ressourcen",
  groupVirusCounters: "Virus-Counter",
  groupTurn: "Zug",
  groupSpecialZones: "Spezialzonen",
  groupMaintenance: "Überlastung / Wartung",
  groupControl: "Kontrolle",
  groupInstallSequence: "Installationssequenz",
  groupDecision: "Entscheidung",
  groupOther: "Weitere Aktionen",
  contextSelectedCard: "Ausgewählte Karte: {label}",
  contextSelectedServer: "Ausgewählter Server: {label}",
  runJackOutAtIce: "Run vor {ice} abbrechen",
  runJackOutBeforeAccess: "Run vor dem Zugriff abbrechen",
  runContinueToAccess: "Weiterlaufen: zum Zugriff",
  runContinueToIce: "Weiterlaufen: zu {ice}",
  runContinueApproach: "Annäherung an {ice} fortsetzen",
  runPassIce: "{ice} passieren",
  runActionAgainstIce: "{action} gegen {ice}",
  runCurrentAccess: "Aktuell: Zugriff auf den Server",
  runBeforeAccess: "Aktuell: vor dem Zugriff auf den Server",
  runServerAccess: "Serverzugriff",
  runPreAccess: "Vor dem Zugriff",
  runAccessProgress: "Zugriff {current} von {total}",
  tooltipUnknownCounter: "{countLabel}: kartenabhängiger Counter.",
  tooltipUnknownStatus: "{source}: aktiver Serverstatus.",
  tooltipRemap:
    "{amount} Remap: Gib 1 Remap-Counter aus, um den Run zu beenden.",
  badgeTerm: "Term",
  tooltipTerm:
    "{amount} Term-Marker aus dem Mietkaufvertrag. Die Rezkosten bestimmen die Startzahl. Zu Zugbeginn verliert der Konzern 2 Credits und entfernt einen Marker, wenn er mindestens 2 Credits hat. Sonst kommt einer hinzu.",
  badgeDeus: "Deus",
  tooltipDeus: "Remove a Deus counter after each encounter.",
  badgeKludge: "Kludge",
  tooltipKludge:
    "{amount} Kludge-Marker aus der Notverschaltung. Jeder für X gezahlte Credit legt einen Marker auf dieses ICE. Zu Beginn jedes Konzernzugs fällt einer weg. Mit dem letzten wird das ICE getrasht.",
  actionSpendLdlCounter: "LDL-Marker ausgeben: 1 Credit erhalten",
  badgeBug: "Bug",
  tooltipBug:
    "Bugmarker: {amount}. Ab 2 Markern kann die Korp dieses ICE nicht rezzen. Eine Virusbereinigung entfernt sie.",
  badgeLdl: "LDL",
  tooltipLdl:
    "{amount} LDL-Marker. Für jeden ausgegebenen Marker erhältst du einen frei verfügbaren Credit.",
  choiceRunStartCounterRez: "LDL-Router am Runbeginn für {credits} rezzen?",
  choiceRunStartCounterPay: "{credits} zahlen und rezzen",
  choiceRunCounterBypassAllocate:
    "Virusmarker für Ausweichmöglichkeiten in diesem Run ausgeben?",
  choiceRunCounterBypassApproach: "Das ICE, dem du dich näherst, umgehen?",
  choiceRunCounterBypassSpendNone: "Keine Marker ausgeben",
  choiceRunCounterBypassSpend: "{amount} Virusmarker ausgeben",
  choiceRunCounterBypassUse: "Dieses ICE umgehen",
  choiceRunCounterBypassContinue: "Normal fortsetzen",
  choiceRunStartCounterDecline: "Nicht rezzen",
  actionSpendQualityCounter: "Qualitätsmarker ausgeben: 1 Credit erhalten",
  badgeQuality: "Qualität",
  tooltipQuality:
    "{amount} Qualitätsmarker. Für einen Marker erhältst du einen frei verfügbaren Credit. Der Marker wird zum nächsten Korp-Zug ersetzt.",
  badgeDrip: "Drip",
  tooltipDrip:
    "{amount} Drip-Counter. Zu Beginn des Runnerzugs legt die Lucidrine-Tropfinfusion einen Counter dazu und gewährt eine Aktion. Liegen bereits zwei darauf, verliert sie beide und der Runner erleidet stattdessen 1 unverhinderbaren Hirnschaden.",
  badgeBoon: "Bonus",
  tooltipBoon:
    "{amount} Bonusmarker. Beim Werten erhält „Konzernbonus“ vier Marker. Einmal pro eigenem Zug kann der Konzern einen davon für eine zusätzliche Aktion ausgeben.",
  badgePdca: "PDCA",
  tooltipPdca:
    "{amount} PDCA-Counter. „Bitte niemanden würgen“ erhält einen Counter pro Schadenspunkt, den die Agenda verhindert. Einmal pro eigenem Zug kann der Konzern einen Counter für eine zusätzliche Aktion ausgeben.",
  badgeRebuild: "Wiederaufbau",
  tooltipRebuild:
    "{amount} Wiederaufbaumarker. Beim Werten erhält „Aus den Resten“ drei Marker. Für eine Aktion und einen Marker kann der Konzern einen offenen Datenknoten oder ein offenes Upgrade aus dem Archiv installieren.",
  badgeTraceCredits: "Trace-Credits",
  tooltipTraceCredits:
    "Trace-Credits auf der Hacker-Ortungszentrale: {amount}. Nach jedem Trace-Versuch kommt ein Credit hinzu. Jeder hier ausgegebene Credit erhöht den Trace-Wert und das Trace-Limit um je 1.",
  tooltipStrain:
    "{amount} Verschleißmarker. Jeder Marker senkt die Stärke dieser Karte um 1. Durch Verschleiß allein sinkt sie nie unter 0. Bei Stärkeerhöhungen werden weiterhin alle Verschleißmarker angerechnet, auch die über diese Untergrenze hinaus. Eine Reparatur entfernt Marker gemäß Kartentext.",
  tooltipStrengthModifier:
    "Aktuelle Stärke: {strength}. Änderung gegenüber dem gedruckten Wert: {amount} (bereits eingerechnet).",
  tooltipPrintedStrength: "Gedruckte Stärke: {strength}.",
  tooltipStrengthDebt:
    "Noch auszugleichender Verschleiß: {amount} Stärkepunkte. Dieser Abzug wird bei Stärkeerhöhungen weiterhin angerechnet.",
  tooltipStrengthAfterEncounter: "Nach dieser Begegnung: Stärke {strength}.",
  badgeEncounterStrength: "{amount} diese Begegnung",
  tooltipEncounterStrength:
    "Temporärer Stärkemodifikator: {amount} für diese Begegnung. In der aktuellen Stärke bereits enthalten; endet mit dieser Begegnung.",
  tooltipPattel:
    "Pattel’s Virus: Jeder Pattel-Counter reduziert die Stärke dieses ICE um 1. Die Pattel-Counter gelten technisch als Virus-Counter und werden durch Virus-Purge entfernt.",
  tooltipRunSuccessCreditBank: "{amount} credits for a successful run on {server}. Unclaimed credits expire at the end of your turn.",
  tooltipSocket:
    "{amount} × Socket · {server}\nMit der Virenpipeline kann der Runner je 1 Socket aus HQ, F&E und Archiv gegen 1 Pipe-Counter für die Korp tauschen. Das kostet keine Aktion und geht in der eigenen Aktionsphase sowie in passenden Zeitfenstern während eines Runs.\nMit „{purgeAction}“ entfernt die Korp alle Runner-Virus-Counter. Dafür setzt sie ihre nächsten 3 Aktionen aus.",
  badgeCam: "Kameramarker",
  actionBankResourceSacrificeRun:
    "{source}: {resource} für eine Aktion auf ein Neben-Datenfort trashen",
  actionSpendResourceSacrificeRun:
    "{source}: Vorbereitete Run-Aktion auf {server} nutzen",
  actionResourceSacrificeRun:
    "{source}: {resource} trashen und Zusatzaktion für einen Run auf {server} nutzen",
  actionBankStrengthMarkerCentralRun:
    "{source}: Zentral-Run vorbereiten (−1-Stärkemarker auf {breaker})",
  actionSpendStrengthMarkerCentralRun:
    "{source}: Vorbereitete Run-Aktion auf {server} nutzen",
  actionStrengthMarkerCentralRun:
    "{source}: Run auf {server} (−1-Stärkemarker auf {breaker})",
  choiceAccessedIceInstallation:
    "Wähle ein tatsächlich zugegriffenes ICE und ein Fort. Die Korp installiert und rezzt das ICE kostenlos ganz außen.",
  choiceAccessedIceFort: "{ice} → {fort} (kostenlos)",
  tooltipCam:
    "Die Korp hat {amount} Kameramarker. Jede aktive Müllcontainerkamera fügt nach einem erfolgreichen Archiv-Run einen hinzu. Ab drei werden HQ-Karten offen ins Archiv abgeworfen. Eine Virenbereinigung entfernt alle Virus-Counter; die Korp verzichtet dafür auf ihre nächsten drei Aktionen.",
  tooltipThought:
    "{amount} Thought-Counter\nAb 3 Countern darf der Runner zu Beginn jedes seiner Züge die oberste Karte von F&E ansehen. Jede installierte Kopie von Deep Thought gibt der Korp bei einem erfolgreichen Run auf F&E 1 Counter.\nMit „{purgeAction}“ entfernt die Korp sofort alle Runner-Virus-Counter. Dafür setzt sie ihre nächsten 3 Aktionen aus.",
  tooltipTesseractAria:
    "Tesseract Fort Construction: zusätzliche Subroutine auf diesem ICE",
  tooltipTesseract: "Tesseract Fort Construction: zusätzliche Subroutine",
  tooltipIceTransmutation:
    "Ice Transmutation gibt diesem ICE +{amount} Stärke. Jede eigene Subroutine steht {multiplier}-mal direkt hintereinander.",
  tooltipSubroutineTotal: "Die Gesamtzahl der Subroutinen beträgt {total}.",
  tooltipAdditionalSubroutine:
    "{source}: zusätzliche Subroutine {positions}: {effect}.",
  tooltipAdditionalSubroutines:
    "{source}: {amount} zusätzliche Subroutinen ({positions}): {effect}.",
  scoreIceTransmutationTrigger: "Wertung",
  scoreIceTransmutationEffect:
    "Das gewählte gerezzte ICE erhält +1 Stärke und eine Kopie jeder eigenen Subroutine.",
  tooltipVariableSubtypeAria: "{card} ist aktuell als {current} gerezzt",
  tooltipVariableSubtype:
    "{card} ist aktuell als {current} gerezzt. Gedruckte Subtypen: {printed}.",
  statusRunProhibitedByDestinationLock:
    "{source}: Der Runner darf nur auf das Fort mit dem Glasmarker einen Run machen.",
  badgeJar: "Glas",
  tooltipJar:
    "Glasmarker: Nur auf dieses Fort sind Runs erlaubt, bis dort ein Run erfolgreich ist.",
  statusRunProhibitedUntilTurnEnd:
    "{source}: Bis Zugende sind keine neuen Runs auf dieses Fort erlaubt. Der laufende Run geht weiter.",
  statusRunProhibited:
    "{source}: Runs auf diesen Server sind derzeit gesperrt, weil die Korp im maßgeblichen Korpzug keine Karte in oder vor diesem Server installiert und dort keine Karte entwickelt hat. Nach einer passenden Installation oder Entwicklung ist der Run wieder erlaubt.",
  statusCostIncrease:
    "{source}: Die Korp muss {amount} zusätzliche {credits} zahlen, um ICE vor diesem Server zu installieren.",
  statusCostReduction:
    "{source}: Die Kosten der Korp, ICE vor diesem Server zu installieren, sind um {amount} {credits} reduziert.",
  statusPaymentRestriction:
    "{source}: Der Runner kann während Runs auf diesen Server keine Credits aus Quellen mit Tarnung verwenden.",
  statusLabelIceStrengthReduction: "ICE-Stärke −{amount}",
  statusIceStrengthReductionForTurn:
    "{source}: ICE an diesem Fort hat bis zum Zugende {amount} Stärke weniger.",
  statusRezSupport:
    "{source}: Die Korp darf während eines Runs auf diesen Server einmal pro Run und Quelle ein unrezztes ICE dieses Forts für die Hälfte der Rezkosten (abgerundet) rezzen.",
  statusLabelRunProhibited: "Run gesperrt",
  statusLabelStealthBlocked: "Credits aus Quellen mit Tarnung gesperrt",
  choiceApplyWithoutSelection: "Ohne Auswahl übernehmen",
  choiceApplySelection: "Auswahl übernehmen",
  choiceInstallProgram: "{program} installieren",
  choiceSelectMemoryTarget:
    "Wähle Programme im Rig oder in einem Daemon zum Austausch",
  choiceOneMemoryTarget: "Nur MU am selben Ziel zählen.",
  choiceReplaceOnHost: "Mit Programmtrash in {target} installieren",
  choiceRigMemory: "MU im Rig freimachen",
  choiceHostMemory: "Programmtausch in {target}",
  choiceMemoryProgress: "{selected}/{required} MU gewählt. Auswahl bestätigen?",
  choiceNeedMemory:
    "{selected}/{required} MU gewählt. Noch {missing} MU freimachen.",
  choiceConfirmMemory: "Auswahl bestätigen",
  choiceInstallWithoutTrash: "Ohne Trashen installieren",
  choiceDoNotInstall: "Nicht installieren",
  choiceKeepHand: "Hand behalten",
  choiceMulligan: "Mulligan nehmen",
  choiceSkip: "Überspringen",
  choiceDone: "Fertig",
  choiceConnectionUpkeepTag: "Einen Tag erhalten",
  choiceConnectionUpkeepTrash: "{card} trashen",
  choiceConnectionUpkeepPrompt:
    "Einen installierten Kontakt trashen oder einen Tag erhalten. Danach erhältst du für je zwei installierte Kontakte einen Credit.",
  actionStoredAccessTrashBank:
    "HQ-/F&E-Run vorbereiten (Handkartenlimit dauerhaft −2)",
  actionStoredAccessTrashRedraw:
    "Hand in den Stack mischen und zwei Karten ziehen",
  actionStoredAccessTrashRun: "Vorbereitete Aktion für Run auf {server} nutzen",
  actionStoredAccessTrashCurrent:
    "Aktuell aufgerufene gespeicherte Karte kostenlos trashen",
  actionDistinctFortProgramme: "Drei Runs auf verschiedenen Forts vorbereiten",
  actionDistinctFortProgrammeForfeit:
    "Nicht durchführbare Runs verfallen lassen",
  choicePass: "Passen",
  choicePreventDamagePaid:
    "{card}: {credits} {creditUnit} zahlen, um {amount} Schaden zu verhindern",
  choicePreventDamageMaintenance:
    "{card}: Überlastung: {credits} {creditUnit} zahlen, um {amount} Schaden zu verhindern",
  choicePreventDamageMaintenanceFree:
    "{card}: Überlastung: {amount} Schaden verhindern",
  choiceAvoidTagTrashEndRun:
    "{card}: Trashen, um 1 Tag zu vermeiden und den Run zu beenden",
  choiceAvoidTagTrashDraw:
    "{card}: trashen, um 1 Tag zu vermeiden, dann {draw} Karten ziehen",

  choiceCorpHandArchiveRecovery:
    "Überlastung: {credits} {creditUnit} zahlen, um die getrashte Karte nach HQ zu nehmen",
  choicePromptTagToll:
    "Vor dem ersten Zugriff: {credits} {creditLabel} bezahlen oder {tags} {tagLabel} nehmen. Der Run geht weiter.",
  choiceTagTollPay: "{amount} {credits} bezahlen",
  choiceTagTollTake: "{amount} {tags} nehmen",
  choicePromptCorpRootToHq:
    "Überlasten und {credits} Credits zahlen, um 1 andere Agenda oder 1 anderen Node aus diesem Fort nach HQ zurückzunehmen. Ohne Kartenauswahl kostenfrei verzichten.",
  choicePromptHandDiscard:
    "Wirf die geforderte Anzahl Karten deiner Wahl aus deiner Hand ab.",
  actionDrawDiscardGain:
    "{draw} {drawCards} ziehen, {discard} {discardCards} abwerfen und {gain} {credits} erhalten",
  actionCorpDrawDiscard:
    "{draw} {drawCards} ziehen, dann {discard} {discardCards} aus HQ abwerfen",
  actionCorpDiscardIceBonus: "; bei abgeworfenem ICE {gain} {credits} erhalten",
  choicePromptCorpRootDepartureDiscard: "Wirf {amount} Karten aus HQ ab",
  choicePromptCorpHandArchiveDiscard:
    "Die geforderte Anzahl Karten aus HQ abwerfen",
  choicePromptDiscardPriceHqSelect:
    "Wähle genau {count} HQ-Karten, die nur der Runner sieht.",
  choicePromptDiscardPriceHqView:
    "Sieh dir die gezeigten HQ-Karten an und bestätige.",
  choicePromptHqOperationReview:
    "Sieh dir HQ an. Du darfst bis zu {count} Operationen für je 1 Credit trashen.",
  choicePromptMatchedRunnerDiscard:
    "Wirf bis zu {count} Karten ab. Die Korp muss dieselbe Anzahl abwerfen.",
  choiceAdvancementRunCredits: "Wähle beliebig viele Entwicklungsmarker, die du für Run-Credits entfernen willst.",
  choiceAdvancementRunCounter: "{location} · {card} (Nr. {index}) · Marker {ordinal}",
  choicePromptMatchedCorpDiscard: "Wirf {count} Karten aus HQ ab.",
  choicePromptNegotiationAmount: "Wähle die Anzahl Credits für das Angebot.",
  choicePromptNegotiationTargets:
    "Wähle die Karte, die an das Angebot gebunden wird.",
  choicePromptDamageControlVirus:
    "Wähle den Virusmarker, den die Korp entfernen muss.",
  choicePromptDamageControlIce:
    "Verhindern, dass der Runner dieses ICE trasht?",
  choicePromptDamageControlPublicity:
    "Entferne bis zu vier Punkte schlechte Publicity.",
  choicePromptLocalInstallDie:
    "Wähle eine Karte zur Installation in diesem Fort.",
  choicePromptLocalDieAdvance:
    "Einen Entwicklungsmarker auf die gerade installierte Karte legen?",
  choicePlaceLocalDieAdvance: "Einen Entwicklungsmarker legen",
  choicePromptDamageControlInstall:
    "Wähle die nächste Installation aus dem HQ. Verbleibend: {remaining}.",
  choicePromptSelectiveVirusRemoval: "Wähle bis zu zwei einzelne Virusmarker.",
  choiceSelectiveVirusIceLocation: "{location} · ICE-Position {position}",
  choiceSelectiveVirusCounter: "{location} · Virusmarker {number} {name}",
  actionBankHardwareTrashRun: "{hardware} für eine Run-Aktion trashen",
  actionSpendHardwareTrashRun:
    "Run auf {server} (vorbereitet; Schadenssubroutinen nur bei Traces brechbar)",
  actionHardwareCostTarget: "Hardware",
  actionMandatoryRunOnly: "{source}: Pflicht-Run auf {server}",
  actionSelectiveVirusAtTurnStart:
    "Medienbereinigung vor dem Pflichtzug (ohne Aktion)",
  choiceDamageControlVirus: "{location} · {counter}",
  choiceDamageControlIcePass: "Runner das ICE trashen lassen",
  choiceDamageControlIcePay:
    "{card}: {amount} Credits zahlen, um den Trash zu verhindern",
  choiceDamageControlPublicity: "{amount} Punkte schlechte Publicity entfernen",
  choiceLocalInstallDieIce:
    "{card} → {fort}, ICE-Position {position} · {cost} Credits",
  choiceDamageControlInstall: "{card} → {fort} · {cost} Credits",
  choicePromptStackRecall:
    "Wähle privat eine Karte aus dem Runner-Stack. Die Hand wird nicht durchsucht.",
  choiceStackRecallTarget:
    "{card} · im Stack: {stack}, bekannt installiert: {installed}",
  choicePromptScoreBonusResponse: "Auf die gerade gewertete Agenda reagieren?",
  choiceScoreBonusPass: "Bonus zulassen",
  choiceScoreBonusPrevent:
    "{card}: {amount} Credits zahlen und trashen, um den Bonus zu verhindern",
  choicePromptNegotiationResponse: "Nimm das Angebot an oder lehne es ab.",
  choiceNegotiationCredits: "{amount} Credits anbieten",
  choiceNegotiationHiddenTarget: "Verdeckte Installation",
  choiceNegotiationAccept: "{amount} Credits für die Entfernung annehmen",
  choiceNegotiationAcceptKnown:
    "{amount} Credits annehmen und {card} entfernen",
  choicePromptNegotiationAgendaTargets:
    "Binde bis zu zwei Karten an das Angebot über einen Agendapunkt.",
  choiceNegotiationAgendaAccept:
    "1 Agendapunkt annehmen (zu entfernende Karten: {count})",
  choiceNegotiationAgendaAcceptKnown:
    "1 Agendapunkt annehmen (zu entfernende Karten: {count}; bekannt: {cards})",
  choiceProgramSoftwareMarkPrompt:
    "Das soeben installierte Programm markieren?",
  choiceProgramSoftwareMarkPay: "{amount} Credits zahlen und {card} markieren",
  choiceProgramSoftwareMarkDecline: "Nicht markieren",
  counterSoftwareMarker: "Softwaremarker",
  choicePromptNegotiationExposureTargets:
    "Wähle für dieses Angebot bis zu fünf installierte Karten zum Exponieren.",
  choiceNegotiationExposureAcceptNone:
    "Ohne Exponierung und ohne Credits annehmen",
  choiceNegotiationExposureIce: "{server} ICE {position}",
  choiceNegotiationExposureRoot: "{server} Root {position}",
  choiceNegotiationExposureAccept:
    "{positions} exponieren; die Korp erhält {amount} Credits je Exponierung",
  choicePromptNegotiationVirusPrice:
    "Lege den Betrag fest, den die Korp zahlen würde.",
  choicePromptNegotiationVirusTargets:
    "Binde bis zu drei Virusmarker bei der Korp.",
  choiceNegotiationLocationCorp: "Korp",
  choiceNegotiationVirusPrice: "{amount} Credits von der Korp verlangen",
  choiceNegotiationVirusTarget: "{location}: {counter}-Marker {ordinal}",
  choiceNegotiationVirusAccept:
    "{amount} Credits zahlen, um diese Marker zu entfernen: {counters}",
  choiceNegotiationVirusAcceptNone:
    "{amount} Credits zahlen, ohne Marker zu entfernen",
  choiceNegotiationPublicityAccept:
    "{amount} Credits zahlen, um 1 Punkt schlechte Publicity zu entfernen",
  choicePromptNegotiationScoredAmount:
    "Lege die Anzahl der erzielten Agendapunkte für das Angebot fest.",
  choiceNegotiationScoredOffer: "Erzielte Agendapunkte anbieten: {amount}",
  choiceNegotiationScoredAccept:
    "Agendapunkte annehmen: {amount}; sechs Karten von F&E verdeckt trashen",
  choicePromptCorpHandArchiveBottom:
    "Eine offenliegende Nichtagenda aus dem Archiv unter F&E legen",
  choicePromptCorpHandArchiveHq:
    "Wähle {count} HQ-Karten über ihre F&E-Symbole und bestätige. Sie kommen verdeckt in Auswahlreihenfolge unter F&E: 1 liegt direkt unter dem bisherigen Stapel.{pass}",
  choicePromptCorpHandArchiveHqOne:
    "Wähle 1 HQ-Karte über ihr F&E-Symbol.{confirm} Sie wird verdeckt ganz unter F&E gelegt.{pass}",
  choiceHqBottomConfirmHint: " Bestätige anschließend die Auswahl.",
  choiceHqBottomPassHint: " Zum Passen keine Karte auswählen.",
  choiceHqBottomTitle: "Karten unter F&E legen",
  choiceHqBottomSubmit: "Unter F&E legen",
  choiceHqBottomOverloadZero: "Ohne Karten überlasten",
  choiceHqBottomCard: "{card} unter F&E legen",
  choiceHqBottomSelect: "{card} zum Unterlegen unter F&E auswählen",
  choiceHqBottomUnselect:
    "{card} aus der Auswahl entfernen (Position {position})",
  choicePromptCorpHandArchiveRecovery:
    "Die Quelle überlasten und {credits} {creditUnit} zahlen, um diese getrashte Karte nach HQ zu nehmen?",

  choicePromptCorpMaintenancePairStrainRepair: "Entferne 1 Verschleißmarker von einem eigenen ICE oder verzichte.",
  choicePromptCorpStartSubtypeStrainRepair: "Entferne 1 Verschleißmarker von passendem ICE auf diesem Fort oder verzichte.",
  choicePromptCorpSuccessfulRunIceStrain:
    "Lege Verschleiß auf gerezztes ICE und wähle eine Wirkung.",
  choiceCorpSuccessfulRunIceStrainTrace: "{target}: Aufspüren {amount}",
  choiceCorpSuccessfulRunIceStrainCredits:
    "{target}: Der Runner verliert bis zu {amount} Credits",
  choiceDecline: "Ablehnen",
  choiceBid: "{amount} {credits} bieten",
  choicePromptRunnerDrawTax: "{card}: {amount} {credits} zahlen oder 1 Tag nehmen?",
  choicePromptRunStartExposure:
    "{count} ungerezzte ICE für {credits} Credit(s) aufdecken und die Quelle in Wartung versetzen, oder verzichten",
  actionTrashSourceAndGain: "Diese Karte trashen: {amount} {credits} erhalten",
  choicePromptGenericSelectCards: "Karten auswählen",
  choicePromptTrashRipMarkedPrograms:
    "Wähle installierte Programme mit RIP-Markern zum Trashen (Anzahl: {count})",
  choicePromptTrashOwnInstalledCards:
    "Wähle {count} eigene installierte Karte(n) zum Trashen",
  choicePromptUniqueCleanup:
    "Unique-Kopie zum Behalten wählen; die übrigen werden getrasht",
  choiceUniqueFormat:
    "In {format} darf nur eine Kopie bleiben. Wähle die Kopie, die du behalten möchtest. Alle übrigen werden getrasht.",
  choiceUniqueConfirm: "Markierte Kopie behalten",
  choiceUniqueExisting: "Vorhandene Kopie",
  choiceUniqueNew: "Neue Kopie",
  choiceUniqueKeepCopy: "{card}: Kopie {amount} behalten",
  choiceUniqueKeepNew: "{card}: neu installierte Kopie {amount} behalten",
  choiceUniqueKeepExisting: "{card}: vorhandene Kopie {amount} behalten",
  choiceTurnStartOrderTitle: "Effekte am Zugbeginn",
  choicePromptTurnStartOrder:
    "Mehrere Effekte werden zu Beginn deines Zugs ausgelöst. Welcher soll als Nächstes aufgelöst werden?",
  choiceTriggerNextEffect: "Effekt auslösen",
  turnStartOrderPreferenceTitle: "Reihenfolge am Zugbeginn",
  turnStartOrderFirst: "Vorher",
  turnStartOrderAny: "Egal",
  turnStartOrderLast: "Nachher",
  turnStartOrderAsk: "Jedes Mal fragen",
  turnStartOrderPreferenceHelp:
    "Für diese Kopie in dieser Partie auf diesem Gerät: Vorher → Egal → Jedes Mal fragen → Nachher. Automatische Gruppen verwenden eine feste Reihenfolge. Ziele, Zahlungen und Verzicht wählst du weiterhin selbst.",
  turnStartOrderStorageError:
    "Die Reihenfolge konnte nicht geladen oder gespeichert werden. Die automatische Auswahl ist angehalten; du kannst Effekte manuell wählen.",
  turnStartOrderReset: "Gespeicherte Reihenfolge zurücksetzen",
  choicePromptDistinctHardware:
    "Wähle bis zu {amount} Hardwarekarten mit unterschiedlichen Namen.",
  choicePromptFreeMemoryForInstall:
    "MU freimachen: Die gewählten Programme werden getrasht, danach geht die Installation weiter.",
  choicePromptOrderedCards:
    "Wähle die Karten nacheinander in der gewünschten Reihenfolge.",
  choicePromptCorpDrawBottomOne:
    "Nach dem zusätzlichen Kartenziehen wählst du eine der gezeigten Karten. Die gewählte Karte wird unter F&E (Research and Development) gelegt; alle übrigen gezeigten Karten kommen in HQ (deine Hand).",
  choicePromptScoredAgendaHqShuffleCredits:
    "Wähle beliebig viele Agenden aus HQ und zeige sie dem Runner. Du erhältst die {rate}-fache Summe ihrer Agendapunkte als Credits. Anschließend werden die gewählten Karten in F&E gemischt.",
  choicePromptTrashInstalledPrograms:
    "Wähle {count} installierte Programme zum Trashen.",
  choicePromptTrashInstalledHardware:
    "Choose 1 installed piece of hardware to trash.",
  choicePromptTrashInstalledProgram:
    "Wähle ein installiertes Runner-Programm zum Trashen.",
  choicePromptInstalledBreakerRipCounter:
    "Wähle einen installierten Icebreaker für {amount} RIP-Marker.",
  choicePromptInstalledBreakerCounter:
    "Wähle einen installierten Icebreaker für {amount} −1-Stärkemarker.",
  counterStrengthPenalty: "−1-Stärkemarker",
  tooltipStrengthPenalty:
    "Jeder Marker senkt die Stärke dieses Icebreakers um 1. Er ist kein Virusmarker und bleibt erhalten, bis der Icebreaker das Spiel verlässt.",
  choicePromptGenericBidAmount: "Betrag auswählen",
  choicePromptClassicRunnerBidWithoutBaseLink:
    "Keine passende Basis-Link-Karte für diesen Trace gewählt. Im Classic-Profil brauchst du ihre Link-Fähigkeit, um Credits einzusetzen. Deshalb kannst du hier nur 0 Credits bieten.",
  choicePromptGenericSelectOption: "Option auswählen",
  choicePromptGenericConfirm: "Entscheidung bestätigen",
  choicePromptRunnerDrawTaxRez: "{card} unmittelbar vor dem Ziehen rezzen?",
  choicePromptAccessAbility: "Zugriffsfähigkeit auflösen",
  choicePromptAccessDamageQuantity: "Menge des bezahlten Hirnschadens wählen",
  choiceAccessDamageQuantity: "{cost} {credits} für {amount} Hirnschaden",
  choicePromptAardvarkRez: "{card} rezzen und {target} trashen?",
  choicePromptAdvancementMove: "Entwicklungsmarker bewegen",
  choicePromptAdvancementPlacement: "Entwicklungsmarker legen",
  choicePromptBlackIceOrBadPublicity:
    "Black ICE derezzen oder 2 Schlechte Publicity erhalten?",
  choicePromptCorpEconomyCreditChoice:
    "1 Credit nehmen oder 2 Credits auf eine Einkommenskarte legen?",
  choicePromptCorpStartRez: "Karte am Beginn des Zuges rezzen?",
  choicePromptCorpScoredIceInstall:
    "Du darfst ein ICE aus HQ installieren.",
  choiceDeclineScoredIceInstall: "Kein ICE installieren",
  choicePromptCorpScoreBuild:
    "Wähle: Karten ziehen oder eine Nicht-Agenda aus HQ zu normalen Kosten ohne weitere Aktion installieren.",
  choicePromptCorpHqUpgradeFirst:
    "Installiere ein Upgrade aus HQ zu normalen Kosten ohne weitere Aktion. Damit legst du das Fort für diese Aktivierung fest.",
  choicePromptCorpHqUpgradeNext:
    "Du darfst ein weiteres Upgrade aus HQ auf demselben Fort zu normalen Kosten installieren. Ziehe danach 1 Karte.",
  actionTrashSourceAndDraw: "Diese Karte trashen: {amount} Karten ziehen",
  choiceDrawCards: "{amount} Karten ziehen",
  choiceDrawAmount: "{amount} {cards} ziehen",
  choiceInstallTurnIceReserve:
    "{card} an {server}, ICE {position} (ganz außen), für {credits} Credits installieren; separat rezzen",
  choicePromptIceReservePrepare:
    "Bis zu {amount} ICE aus Archives offen als inaktive Ersatzteile einlagern?",
  choicePromptIceReservePrepareHqOrArchives:
    "Insgesamt bis zu {amount} ICE aus HQ und/oder dem Archiv offen als inaktive Ersatzteile einlagern?",
  choicePromptIceReserveTurn:
    "Ein Ersatzteil zu Beginn deines Zuges installieren? Rez bleibt getrennt.",
  actionPrepareIceReserve: "{card} aus dem Archiv als Ersatzteil einlagern",
  choiceInstallIceReserve:
    "{card} an {server}, ICE 1 (ganz innen), für {credits} Credits installieren; separat rezzen",
  choicePromptIceReserve:
    "Ersatzteil vor dem Zugriff ganz innen installieren? Der Runner nähert sich ihm; Rez bleibt eine eigene Zahlung.",
  choiceLockSparePart: "{card} für diesen Run sperren",
  choicePromptSparePartLock:
    "Welches Ersatzteil soll für diesen Run gesperrt werden?",
  actionPrepareIceReserveHq: "{card} aus HQ als Ersatzteil einlagern",
  choiceDeclineIceReservePrepare: "Keine Ersatzteile einlagern",
  choicePromptIceReservePrepareEmpty: "In HQ und Archiv ist kein ICE für die Einlagerung verfügbar.",
  actionMaintainWithReserve:
    "{base} für {credits} Credits mit 1 Entwicklungsmarker von {reserve} an {server}",
  choiceTerritoryUpkeep: "Unterhalt zahlen oder das Territorium trashen",
  choiceCyberneticHardwareTrash:
    "Bis zu {count} kybernetische Hardwarekarten zum Trashen wählen",
  choiceScoredRunStartTagToll: "{credits} Credits zahlen oder den Run beenden",
  choiceScoredRunStartTagTollPay: "{credits} Credits zahlen",
  choiceScoredRunStartTagTollEnd: "Run beenden",
  choiceTerritoryHardwareSearch: "Suche Hardware im Stack und zeige sie vor.",
  choiceTerritoryResourceSearch:
    "Suche eine Ressource im Stack und zeige sie vor.",
  choiceTerritoryPay: "{cost} Credits zahlen",
  choiceTerritoryTrash: "Territorium trashen",
  choicePromptHardwareSearch:
    "Den Stack nach Hardware für höchstens {amount} Credits durchsuchen?",
  choicePromptHardwareInstall:
    "Welche Hardware möchtest du kostenlos installieren?",
  choiceSearchHardware: "Stack durchsuchen",
  choiceShuffleWithoutInstall: "Ohne Einbau mischen",
  choiceInstallFreeHardware: "{card} kostenlos installieren",
  choicePromptCorpDraw: "Nach der Wartung ziehen?",
  choiceCorpDraw: "1 Karte ziehen",
  choicePromptRemoveWear: "Verschleiß von einem ICE an diesem Fort entfernen?",
  choiceRemoveWear: "1 Verschleißmarker von {target} entfernen",
  choiceSalvageSparePart: "{card} verwerten",
  choicePromptCorpStartOverloadAdvance:
    "Überlasten, um eine Karte zu entwickeln?",
  choiceCorpStartOverloadAdvance:
    "Auf eine Aktion verzichten und {credits} Credits zahlen: {amount} Entwicklungsmarker auf {card} legen ({server}, Position {position})",
  choicePromptRunnerStartInstallOverload: "Für eine Zusatzaktion überlasten?",
  choiceOverloadForAction: "Für eine Aktion überlasten",
  choicePromptSparePartSalvage: "Ein offenes Ersatzteil verwerten?",
  choiceReturnSparePart: "{card} offen ins Archiv legen",
  choicePromptSparePartReturn:
    "Ein offenes Ersatzteil dieses Forts ins Archiv legen?",
  choicePromptTrashedProgramReserve:
    "Ein getrashtes Programm als Ersatzteil ablegen?",
  choiceDeclineTrashedProgramReserve: "Kein Programm ablegen",
  choicePrepareProgramReserve: "{card} als Ersatzteil bereitstellen",
  choicePromptProgramReserve:
    "Ein Programm aus deinem Heap für die Installation in einem späteren Zug bereitstellen?",
  choicePromptDrawAmount: "Wie viele Karten möchtest du ziehen?",
  choiceReplaceRootPosition: " (Karte an Root-Position {position} ersetzen)",
  choiceInstallIcePosition: " (ICE-Position {position}, von innen gezählt)",
  choicePromptCorpArchivesRootRez:
    "Die soeben installierte Karte zu normalen Kosten rezzen?",
  choicePromptCorpIceRezPayment:
    "ICE-Rezkosten bezahlen: Wähle Vorräte und Beträge; den Rest bezahlt der normale Creditpool.",
  choicePromptSuccessfulRunCreditReplacement:
    "Alle Zugriffe gegen Credits eintauschen?",
  choiceInstallCardAtServerForCredits:
    "{card} auf {server} für {amount} {credits} installieren",
  choicePromptTagsForCredits:
    "Tags nehmen und bei tatsächlichem Erhalt Credits bekommen? Die Zugriffe bleiben erhalten.",
  choiceTakeTagsForCredits:
    "{tags} {tagNoun} nehmen; bei tatsächlichem Erhalt {credits} {creditNoun} bekommen",
  choiceAccessNormally: "Regulär zugreifen",
  choiceGainCreditsInsteadOfAccess:
    "Auf alle Zugriffe verzichten und {amount} {credits} erhalten",
  choicePromptCounterPrevention: "Virus-Counter vermeiden?",
  choicePromptCrashDraw: "{card}: gezogene Karte wählen",
  choicePromptCreditLossSpend:
    "Wie viele Credits zahlen? Die Korp verliert genauso viele.",
  choicePromptDamagePrevention: "Schadensverhinderung wählen",
  choicePromptTrashPrevention: "Trashverhinderung wählen",
  choicePromptTrashPreventionTargets:
    "Bedrohte installierte Karten zum Schutz auswählen",
  choiceProtectWithOverload:
    "{card}: {credits} {creditUnit} zahlen und überlasten, um ein anderes bedrohtes Programm zu schützen",
  choicePromptDamageReplacement: "Ersatz für den Schaden wählen",
  choicePromptDelayedSuccess: "{card}: ICE aus HQ einsetzen?",
  choicePromptExposeFort: "Fort zum Aufdecken wählen",
  choicePromptExposePrevention: "Aufdecken verhindern?",
  choicePromptExtraDraw: "Zusätzliche Karte ziehen?",
  choicePromptEncounterProfileCopy: "Profil eines gerezzten ICE übernehmen",
  choiceEncounterProfileDecline: "Profil nicht übernehmen",
  choiceEncounterProfileCopy:
    "{card}: Profil mit Stärke {strength} für {cost} Credits übernehmen",
  choicePromptEncounterCopy: "Gerezztes ICE für diese Begegnung auswählen",
  choiceEncounterCopy: "{card} · Stärke {strength} · {cost} Credits",
  choiceEncounterCopyDecline: "Aktuelle Stärke beibehalten",
  badgeFranchise: "Franchise",
  tooltipFranchise:
    "Setze 1 Franchisemarker ein, um das Pflichtziehen auszulassen.",
  choicePromptFranchise: "Pflichtziehen mit 1 Franchisemarker auslassen?",
  choiceSkipMandatoryDraw:
    "1 Franchisemarker einsetzen · Pflichtziehen auslassen",
  choiceKeepMandatoryDraw: "Pflichtziehen ausführen",
  choicePromptFreeRezIce: "{card}: ICE kostenlos rezzen",
  choicePromptGypsyReveal: "{card}: F&E aufdecken",
  choicePromptHiddenResourceAfterMeatDamage:
    "Verdeckte Ressource nach Fleischschaden nutzen?",
  choicePromptIncubatorTransform: "{card}: Virus-Counter zum Verdoppeln wählen",
  choicePromptInvestmentFirmRedirect:
    "Wie viele der {amount} Credits zu „{card}“ umleiten?",
  choicePromptJackOutAfterRez: "Run nach dem Rez abbrechen?",
  choicePromptPaidSourceReturn: "Quelle auf die Hand zurücknehmen?",
  choicePromptRunnerDepartureOrder: "Welche Karte soll ihren Abgangseffekt als Nächstes auslösen?",
  choicePromptCorpMarkerOrder: "Welcher Marker wird zu Beginn des Runs als Nächstes aufgelöst?",
  choiceCorpMarkerNet: "{card} · {amount} Netzwerkschaden · noch {count}",
  choiceCorpMarkerCore: "{card} · {amount} Hirnschaden · noch {count}",
  choicePromptPdcaDamageReplacement: "„{card}“ nutzen?",
  choicePromptPlayfulAiSplit: "{card}: Würfelergebnis aufteilen",
  choicePromptRdCut: "Karten vor dem Zugriff unter F&E legen",
  choicePromptResourceTrashForCredits:
    "Andere installierte Karte trashen und 2 Credits nehmen?",
  choicePromptReviewCard: "Karte ansehen",
  choicePromptReviewInstalledCorpCards: "Installierte Korp-Karten ansehen",
  choicePromptRezOrTrashIce: "Gewähltes ICE rezzen oder trashen?",
  choicePromptRunBitSpend: "Ausgabe von Credits für den Run ansagen",
  choicePromptSatelliteMonitors: "{card}: Würfelserie ausführen?",
  choicePromptSecurityPurgeTargets:
    "{card}: Zielserver für die aufgedeckten ICE wählen",
  choicePromptSetupMulligan: "Über die Starthand entscheiden",
  choicePromptShuffleGrip:
    "{card}: Runner-Hand in den Stack mischen und neu ziehen lassen?",
  choicePromptStartRunRedirect: "Run umlenken?",
  choicePromptTraceBaseLink: "Basis-Link-Karte für den Trace nutzen?",
  choicePromptTraceStartBoost:
    "Vor den Zahlungen überlasten und die Basisstärke dieses Traces erhöhen?",
  choiceKeepTraceSource: "Aktiv lassen; diesen Trace nicht verstärken",
  choiceTraceBoost: "{card} überlasten: +{amount} Basisstärke für diesen Trace",
  choicePromptTraceStartReaction: "Vor den beiden Trace-Geboten reagieren?",
  choiceNormalMaintenanceDraw: "{amount} Karten ziehen",
  choiceNormalMaintenanceDecline: "Auf das Ziehen verzichten",
  choicePromptRunTagReceiptRemoval:
    "Diese Ressource trashen und 1 erhaltenen Tag entfernen?",
  choiceRunTagReceiptRemoval: "Trashen und 1 Tag entfernen",
  choicePromptNormalMaintenanceIceWear:
    "Diese Ressource trashen, um 2 Verschleißmarker auf gerezztes ICE zu legen?",
  choiceNormalMaintenanceIceWear: "2 Verschleißmarker auf {card} legen",
  actionLoadHostedReserve:
    "{amount} Credits aus der Bank auf diese Karte legen",
  choicePromptHostedWithdrawal:
    "Wähle die Anzahl der gehosteten Credits, die du in deinen Creditpool nimmst.",
  choiceHostedWithdrawal: "{amount} Credits in den Creditpool nehmen",
  choiceOptionalTraceStart: "Trace {amount} durchführen",
  choiceOptionalTraceDecline: "Auf den Trace verzichten",
  choicePromptOptionalTrace:
    "Du darfst den Trace durchführen. Die Gebote werden anschließend gewählt.",
  choicePromptNormalAdvance:
    "Für zusätzliche Entwicklungsmarker auf der gerade entwickelten Karte bezahlen?",
  choiceNormalAdvancePay:
    "{card} · {server}, Position {position}: Zusatzmarker: {amount} · {cost} {credits} bezahlen",
  choiceNormalAdvanceDecline:
    "{card} · {server}, Position {position}: auf die Zusatzmarker verzichten",
  choicePromptGripHardwareReveal:
    "Wähle, ob du eine Hardwarekarte aus deiner Hand vorzeigen möchtest.",
  choiceGripHardwareReveal: "{card} vorzeigen",
  choicePromptFreeMaintenance:
    "Wähle, ob du eine installierte Karte kostenlos warten möchtest.",
  choiceFreeMaintenance: "{card} kostenlos warten",
  choicePromptOnPlayTags:
    "Wähle, wie viele Tags du kostenlos entfernen möchtest.",
  choiceRemoveTags: "Tags entfernen: {amount}",
  choiceKeepTags: "Keine Tags entfernen",
  actionHardwareSalvage: "{discard} abwerfen und {reward} Credits erhalten",
  actionRepairCoreDamage: "Für {cost} Credits 1 Kernschaden entfernen",
  actionRunnerDiscardPriceHq:
    "{discard} abwerfen (gedruckte Kosten: {price}), um privat HQ-Karten zu sehen",
  actionRunnerDiscardForBlackIce:
    "{discard} ({price}) abwerfen, um {target} (Rezkosten {threshold}) zu trashen",
  actionRunnerDiscardForRoot:
    "{discard} ({price}) gegen {target} (Trashkosten {threshold}) abwerfen",
  actionPaidReturnRunnerResource:
    "{amount} Credits zahlen, um {target} auf die Hand zurückzugeben",
  actionInspectRunnerGrip: "Runnerhand ansehen",
  actionTrashPublicUniqueResource: "Installierte Ressource {target} trashen",
  actionRemoveRunnerHeapCard:
    "{target} aus der Runner-Ablage aus dem Spiel entfernen",
  amountPromptTrashRd: "Wie viele Karten von oben aus F&E verdeckt trashen?",
  amountPromptIncome: "Du erhältst {amount} {credits} pro Karte.",
  amountPromptDamage: "Wie viel unverhinderbaren Hirnschaden nehmen?",
  amountPromptDamageIncome: "Du erhältst {amount} {credits} pro Schadenspunkt.",
  amountPromptPump:
    "Um wie viel die Stärke erhöhen? Du setzt genauso viele der nächsten Aktionen aus.",
  amountPromptTags: "Wie viele Tags entfernen?",
  amountPromptWithdraw: "Wie viele Credits entnehmen?",
  amountPromptDeposit: "Wie viele Credits einlagern?",
  amountPromptTurns:
    "Für wie viele Züge je 1 zusätzliche Aktion erhalten? Du verzichtest auf genauso viele Credits.",
  amountPromptPartition:
    "Wie viele Partitionsmarker legen? Jeder erhöht die Trashkosten um 1 Credit.",
  amountPromptHardware: "Wie viele Hardwarekarten außer Cybernetik trashen?",
  amountPromptKludge:
    "ICE kostenlos rezzen und wie viele Kludge-Marker darauflegen?",
  amountPromptRepair: "Wie viele Verschleißmarker entfernen?",
  amountPromptRezStrength: "Mit welcher Stärke rezzen?",
  amountPromptRezTrace: "Mit welcher Stärke und welchem Trace-Limit rezzen?",
  amountPromptRezCounters: "Mit wie vielen Deus-Markern rezzen?",
  amountPromptRezEnd: "Mit wie vielen „Beende den Run“-Subroutinen rezzen?",
  actionTrashRdForIncome:
    "{count} {cards} verdeckt von F&E trashen (+{credits} Credits)",
  actionInstallIceInnermostWithOperation:
    "{card} (HQ-Karte {position}) als innerstes ICE an {server} installieren",
  choicePromptHardwareInstallBundle:
    "Hardware aus deiner Hand ohne weitere Aktion installieren oder aufhören.",
  choiceHardwareInstallBundleDiscount: "Einmalrabatt verwenden",
  choicePromptRunnerRequiredGripInstall:
    "Installiere ein Programm oder Hardware aus deiner Hand.",
  choicePromptRunnerInstallThenRunTarget: "Wähle HQ oder F&E als Run-Ziel.",
  choicePromptRunnerDrawInstall:
    "Die Installation kostet jetzt keine zusätzliche Aktion. Du zahlst die normalen Installationskosten.",
  choicePromptNormalMaintenanceDraw:
    "Nach der ersten normalen Wartung deines Zugs {amount} Karten ziehen?",
  choicePromptRunnerInstallationDraw:
    "Nach der ersten passenden Wiederinstallation deines Zugs {amount} Karten ziehen?",
  choicePromptFirstDamageDraw:
    "Nach dem ersten erlittenen Schaden dieses Zugs {amount} Karten ziehen?",
  choiceEncounterAugmentationAdd: "Subroutine für {amount} Verschleißmarker",
  choiceEncounterAugmentationDecline: "Unverändert lassen",
  choiceEncounterAugmentationAddHint:
    "Lege {amount} Verschleißmarker auf dieses ICE (je −1 Stärke, mindestens Stärke 0). Füge nur für diese Begegnung vor seinen übrigen Subroutinen hinzu: „Trashe 1 offen installiertes Runnerprogramm deiner Wahl.“ Wähle das Programm erst bei Auflösung dieser Subroutine.",
  choiceEncounterAugmentationDeclineHint:
    "Füge weder eine Subroutine noch Verschleißmarker hinzu. Die vorhandenen Subroutinen bleiben erhalten.",
  choicePromptEncounterAugmentation:
    "Für diese Begegnung eine Subroutine voranstellen, die ein Runnerprogramm trasht?",
  runMatchingBreakerHint: "Passender Eisbrecher: {cards}",
  runMatchingBreakersHint: "Passende Eisbrecher: {cards}",
  runNoBreakerActionHint: "Derzeit keine Eisbrecheraktion möglich.",
  choiceEncounterStrengthAdd:
    "Für diese Begegnung +{strength} Stärke erhalten; an ihrem Ende {amount} Verschleißmarker erhalten",
  choiceEncounterStrengthDecline: "Auf Stärkeschub und Verschleiß verzichten",
  choicePromptEncounterStrength:
    "Diesem ICE für diese Begegnung +{strength} Stärke und an ihrem Ende {amount} Verschleißmarker geben?",
  choicePrintedNormalMode: "Grundmodus",
  choicePrintedMaintenanceMode: "Überlastungsmodus",
  choicePrintedRunnerLosesCredits: "Der Runner verliert {amount} {credits}.",
  choicePrintedRunnerLosesActions:
    "Der Runner verliert bis zu {amount} verbleibende {actions} seines Zugs.",
  choicePrintedEndRunUnlessRunnerPays:
    "Beende den Run, es sei denn, der Runner zahlt {amount} {credits}.",
  choicePrintedTraceTagsAndCreditLoss:
    "Trace {trace}. Bei Erfolg erhält der Runner {tags} {tagNoun} und verliert {amount} {credits}.",
  choicePrintedOverloadCost:
    "Kosten: 1 Überlastungsmarker auf dieses ICE (danach keine aktiven Subroutinen).",
  choicePrintedEndRun: "Run beenden",
  choicePromptInstalledIceTrashProtection:
    "Auf den Versuch reagieren, ein ICE zu trashen?",
  choiceInstalledIceTrashAllow: "Trash zulassen",
  choiceInstalledIceTrashRez:
    "{source} rezzen ({location}, {credits}): {target}",
  choiceInstalledIceTrashPrevent:
    "Trash von {target} mit {source} verhindern ({location}, {credits})",
  actionRecoverIceFromArchives: "ICE aus dem Archiv ins HQ nehmen",
  actionRunnerTitleRecall: "{target} zurückrufen ({count})",
  actionRecoverUpgradeFromArchives: "Upgrade aus dem Archiv ins HQ nehmen",
  choiceTemporaryEncounterIce: "Begegnetes ICE · {card}",
  choicePromptScoredAgendaHostOperations:
    "Bis zu {amount} Operationen aus HQ oder Archiv hosten",
  choiceScoredAgendaHostOperation: "{card} ({location}, Position {position})",
  choiceHostedCountertrace:
    "{card} von {host} spielen (Position {position}, {credits} Credits), Trace {trace}",
  choicePromptPaidBreakCountertrace:
    "Auf den bezahlten Icebreaker-Einsatz reagieren?",
  choicePaidBreakCountertracePlay:
    "{card} spielen (HQ-Position {position}, {credits} Credits), Trace {trace}",
  choicePromptPrintedSubroutineMode: "Subroutine {number} · Modus wählen",
  actionRootSupportInstall:
    "Trashen, um einen Sysop aus dem HQ zu installieren und zu rezzen",
  actionRootSupportMove:
    "{card} (Position {position}) derezzen und von {from} nach {to} verschieben",
  choicePromptCriticalPath: "Eine Karte aus F&E wählen und den Rest mischen.",
  choiceCriticalPathTake: "{card} ins HQ nehmen",
  actionCriticalPathClick:
    "F&E durchsuchen: 1 Aktion + 2 Credits; zusätzlich 1 Agendapunkt, zufälliger HQ-Abwurf und −1 Handkartenlimit",
  actionCriticalPathCredits:
    "F&E durchsuchen: 6 Credits; zusätzlich 1 Agendapunkt, zufälliger HQ-Abwurf und −1 Handkartenlimit",
  choicePromptMulticompile:
    "Bis zu fünf gleichnamige HQ-Karten zur Installation und zum Rez planen.",
  choiceMulticompileCommit: "Bestätigen und installieren / rezzen ({count})",
  choiceMulticompileAdd:
    "{card} (HQ {position}) → {server}: {amount} {credits}",
  choicePromptRootSupportInstall:
    "Die Quelle trashen, um einen Sysop aus dem HQ zu installieren und zu rezzen?",
  choicePromptRootSupportRez: "Den verschobenen Sysop rezzen?",
  choiceRootSupportInstall:
    "{card} (HQ {position}) → {server}: für {amount} {credits} installieren und rezzen",
  choiceRootSupportRez: "Für {amount} {credits} rezzen",
  choicePromptCorpPaidRunSubroutine: "Für diese Subroutine zahlen?",
  choicePromptRunnerBadPublicity: "Auf drohende schlechte Publicity reagieren?",
  choiceRunnerBadPublicityRez:
    "{card} in {server} für {amount} {credits} rezzen",
  choiceRunnerBadPublicityPrevent:
    "{amount} {credits} zahlen und {sysop} für die Verhinderung trashen",
  choicePromptRunnerRandomFortOrJackOut:
    "Run abbrechen oder an einem zufälligen anderen Datenfort fortsetzen?",
  choiceRandomOtherFort: "Run an einem zufälligen anderen Datenfort fortsetzen",
  choicePromptPrintedSubroutinePayment:
    "Gewählte Kosten zahlen oder den Run beenden",
  choiceContinueTrace: "Quelle behalten; Trace regulär fortsetzen",
  choiceTraceLinkOverload:
    "{card}: überlasten für +{amount} Link für diesen Trace",
  choiceFailTraceWithCard:
    "{card}: trashen und Trace endgültig erfolglos beenden",
  choicePromptTraceCorpPayment: "Zahlungsquellen für das Trace-Gebot wählen",
  choicePromptTracePostBidLink: "Link-Fähigkeit nach dem Gebot nutzen?",
  choicePromptTraceSuccessCancel: "Erfolgreichen Trace-Effekt aufheben?",
  choicePromptTraceLinkPayment:
    "Wie viele Credits von {card} möchtest du für die Linkerhöhung ausgeben?",
  choicePromptCorpIceRedistributionSelect: "Wähle bis zu vier eigene installierte ICE in der gewünschten Reihenfolge.",
  choicePromptCorpIceRedistributionPlace: "Wähle für {card} Fort und Position. Position 1 ist ganz innen. Ab der gewählten Position rücken alle ICE eine Stelle nach außen.",
  iceRedistributionWaiting: "Noch zu platzierende ICE",
  choicePromptCorpIceRedistributionRez: "Du darfst eines der verteilten ICE mit Rabatt rezzen.",
  choiceCorpIceRedistributionPlace: "{server}: Position {position}",
  choicePromptCorpArchivesIceHostRez: "Wähle bis zu vier ICE aus dem Archiv, um sie offen zu hosten.",
  choicePromptCorpHostedIceTrashProgram: "Entferne ein gehostetes ICE aus dem Spiel, um ein Runnerprogramm zu trashen, oder lehne ab.",
  choiceCorpHostedIceTrashProgram: "{hosted} entfernen, um {target} zu trashen",
  choicePromptCorpStartIceConvoy: "Dieses ICE allein oder mit dem unmittelbar dahinterliegenden ICE an ein anderes Fort verschieben?",
  choiceCorpIceConvoySolo: "{server}: nur dieses ICE verschieben (+{amount} Verschleiß)",
  choiceCorpIceConvoyPair: "{server}: beide ICE verschieben (+{amount} Verschleiß)",
  choicePromptFirstOutermostRewind:
    "Run abbrechen oder vor dem äußersten ICE fortsetzen?",
  choicePromptVacuumLink:
    "{card}: Run abbrechen oder am ermittelten ICE fortsetzen?",
  choicePayOneCredit: "1 Credit zahlen",
  choiceTakeOneTag: "1 Tag nehmen",
  choiceRezCardForCredits: "{card} für {amount} {credits} rezzen",
  choiceAccessRemoveMarker: "1 Entwicklungsmarker entfernen",
  choiceAccessRemoveMarkers: "{count} Entwicklungsmarker entfernen",
  choicePayCredits: "{amount} {credits} zahlen",
  choiceUseAbility: "Fähigkeit nutzen",
  choiceUseAbilityAndTrashSource: "Fähigkeit nutzen und Quelle trashen",
  choiceUseAbilityAndTapSource: "Fähigkeit nutzen und Quelle tappen",
  choiceDrawAdditionalCard: "Zusätzliche Karte ziehen",
  choiceDoNotReplace: "Nicht ersetzen",
  choiceReplaceDamage: "{amount} Schaden ersetzen",
  choiceDoNotRedirectCredits: "Keine Credits umleiten",
  choiceRedirectCredits:
    "Leite {amount} um und lege {total} Credits auf jede Kopie von „{card}“",
  choiceDerezCard: "{card} derezzen",
  choiceTakeBadPublicity: "{amount} Schlechte Publicity erhalten",
  choiceUseHiddenResource: "{card}: Korp wirft {amount} {cards} aus HQ ab",
  choiceTakeOneCredit: "1 Credit nehmen",
  choicePlaceCreditsOnEconomyCard:
    "2 Credits auf Einkommensquelle {number} legen",
  choicePreventExposeWithCard: "{card}: Aufdecken verhindern",
  choiceRezCard: "{card} rezzen",
  choiceRunStartOverload:
    "{server} ICE {position} · {card} überlasten: alle {count} anderen ICE erhalten für diesen Run +{amount} Stärke",
  choiceFinishRunStart: "Runbeginnfenster abschließen",
  choicePromptRunStartEffects: "Effekt bei Runbeginn wählen.",
  choiceRunStartIceSwap:
    "{source} (Fortinneres {sourcePosition}): {first} ↔ {second} vertauschen ({amount} Credits)",
  choiceDoNotRedirectRun: "Run nicht umlenken",
  choiceRedirectRunWithCard: "{card}: Run umlenken",
  choiceReorderIceWithCard: "{card}: ICE neu anordnen",
  choiceTakeCreditsSetAsideDice:
    "{creditsTaken} {credits} nehmen; {dice} {diceLabel} beiseitelegen",
  choiceTrashCard: "{card} trashen",
  choiceLeaveInHeap: "In der Ablage lassen",
  choicePayOneReturnToGrip: "1 Credit zahlen und auf die Hand zurücknehmen",
  choiceReceiveVirusCounter: "Virus-Counter erhalten",
  choicePayOneWithCard: "{card}: 1 Credit zahlen",
  choiceDoNotRez: "Nicht rezzen",
  choiceResolveDiceSeries: "Würfelserie ausführen",
  choiceContinueFromDesignatedIce: "Run vom bestimmten ICE fortsetzen",
  choiceJackOutWithCost: "Run abbrechen ({amount} {credits})",
  choiceContinueBeforeOutermostIce: "Run vor dem äußersten ICE fortsetzen",
  choiceJackOut: "Run abbrechen",
  choiceShuffleRunnerGrip: "Runner-Hand mischen und nachziehen lassen",
  choiceSelectIce: "{card} wählen",
  choiceCutCards: "{amount} {cards} unter F&E legen",
  choiceUseBaseLinkCard: "{card}: Basis-Link {amount} nutzen",
  choiceUsePostBidLinkCard: "{card}: +{amount} Link",
  choiceCancelTraceWithCard: "{card}: Trace-Effekt aufheben",
  choiceDoNotCancelTrace: "Trace-Effekt nicht aufheben",
  choiceDoNotUseBaseLink: "Keine Basis-Link-Karte nutzen",
  choiceDoNotUsePostBidLink: "Keine Link-Fähigkeit nach dem Gebot nutzen",
  choiceNoAdvancementCounters: "Keine Entwicklungsmarker bewegen",
  choiceMoveAdvancementCounters:
    "{amount} Entwicklungsmarker von {source} auf {target} bewegen",
  choicePlaceAdvancementCounters:
    "{amount} Entwicklungsmarker auf {target} legen",
  choicePlaceAdvancementCountersSplit:
    "{firstAmount} auf {firstTarget} und {secondAmount} auf {secondTarget} legen",
  choicePreventDamageWithCard: "{card}: {amount} Schaden verhindern",
  choicePreventTagsWithCard: "{card}: {amount} {tags} vermeiden",
  choicePreventTrashWithCard: "{card}: {amount} Trash-Effekt(e) verhindern",
  choiceIncreaseDamageWithCard: "{card}: Schaden um {amount} erhöhen",
  choiceDoNotPrevent: "Nicht verhindern",
  choicePromptTagShield:
    "Die Korp kann die Vermeidung durch {card} umgehen. Für jedes durchgelassene Tag zahlt sie separat.",
  choiceTagShieldPass: "Alle Tags vermeiden (0 Credits)",
  choiceTagShieldPay:
    "{credits} {creditUnit} zahlen: {amount} {tags} durchlassen",
  choiceConnectionNetDamagePrevention:
    "{source} tappen und {target} (Ressource {position}) trashen: {amount} Netzwerkschaden verhindern",
  actionSwitchHostedDeck: "Gehostetes Deck wechseln",
  actionInstallDeckInHost: "Deck in {host} installieren",
  choicePromptDeckHostSwitch:
    "{card}: Installiere ein Deck aus deiner Hand oder drehe ein geparktes Deck auf.",
  choiceRestoreHostedDeck: "{target} aufdecken (kostenlos)",
  choiceInstallHostedDeck: "{target} installieren ({credits} {creditUnit})",
  choiceInstallHostedDeckWithPoints:
    "{target} installieren ({credits} {creditUnit} und {points} Agendapunkt)",
  choiceAllowMeatDamage:
    "{creditsAmount} {credits} zahlen: {damageAmount} Fleischschaden durchlassen",
  choiceUseCard: "{card} nutzen",
  choiceRunBitAmount: "{amount} Credits für den Run ausgeben",
  choiceReplaceNoDamage: "Keinen Schaden ersetzen",
  choiceUsePdcaCounters: "{amount} Schaden durch PDCA-Counter ersetzen",
  choicePutCardOnTop: "{card} oben auf den Stack legen",
  choiceRevealFirstRdCard: "Erste F&E-Karte zeigen",
  choiceRevealNextRdCard: "Nächste F&E-Karte zeigen",
  choiceAgendaToHqAndShuffle: "Agenda nach HQ legen und F&E mischen",
  choiceShuffleAndFinish: "F&E mischen und Effekt abschließen",
  choiceFinishEffect: "Effekt abschließen",
  choiceDoubleVirusCounterOnCard: "{card} ({amount})",
  choiceDoubleServerCounter: "{counter} auf {server} ({amount})",
  choiceSharedCounter: "{counter} ({amount})",
  choiceEnforceSpendCapWithCard: "{card}: Ansage erzwingen",
  choiceRezAndEnforceSpendCapWithCard: "{card} rezzen und Ansage erzwingen",
  choiceReceiveTag: "Tag erhalten",
  choiceAllowTrash: "Trashen zulassen",
  choiceDoNotIncrease: "Schaden nicht erhöhen",
  choiceAllowPrevention: "Verhinderung wirken lassen",
  choiceCancelPrevention: "1 Agendapunkt zahlen und Verhinderung aufheben",
  choiceSelectProtectedCards: "{card}: geschützte Karten auswählen",
  choicePlayCard: "{card} spielen",
  choiceTriggerCard: "{card} auslösen",
  choiceReplaceDamageWithTags: "Damage durch {amount} {tags} ersetzen",
  choiceRezCardWithX: "{card} mit X={amount} rezzen",
  choiceRezCardWithEtr: "{card} mit {amount} ETR-Subroutinen rezzen",
  choiceRezCardAsSubtype: "{card} als {subtypes} rezzen",
  choiceSelectFieldCard: "Feldkarte auswählen",
  choiceSelectFieldCards: "Feldkarten auswählen",
  choiceClearSelection: "Auswahl leeren",
  runCurrentEncounter: "Aktuell: Begegnung mit {ice}",
  runCurrentApproach: "Aktuell: Annäherung an {ice}",
  runCurrentBeforeIce: "Aktuell: vor {ice}",
  nounCreditOne: "Credit",
  nounCreditOther: "Credits",
  nounAgendaPointOne: "Agendapunkt",
  nounAgendaPointOther: "Agendapunkte",
  nounActionOne: "Aktion",
  nounActionOther: "Aktionen",
  nounCardOne: "Karte",
  nounCardOther: "Karten",
  nounTagOne: "Tag",
  nounTagOther: "Tags",
};

const FR_ACTION_PRESENTATION_MESSAGES: Record<
  ActionPresentationMessageKey,
  string
> = {
  counterSabotagePromptSource:
    "Aucun accès. Choisissez une carte ou laissez les compteurs inchangés.",
  counterSabotagePromptIce:
    "Choisissez les compteurs de cette glace, puis confirmez pour 1 crédit par compteur.",
  counterSabotagePromptDestination:
    "Choisissez une autre carte installée pouvant recevoir les compteurs Avancement.",
  counterSabotagePromptFallback:
    "Aucune autre carte éligible. Retirer les compteurs Avancement pour 2 crédits chacun ?",
  counterSabotageDecline: "Laisser les compteurs inchangés",
  counterSabotageChooseIce: "Choisir les compteurs de {target}",
  counterSabotageChooseAdvance:
    "Choisir {amount} compteurs Avancement sur {target}",
  counterSabotageRootSlot: "Carte {number} dans la racine de {server}",
  counterSabotageAdvancement: "Avancement",
  counterSabotageAddIce: "Sélectionner un compteur {counter}",
  counterSabotageCommitIce: "Retirer {amount} compteurs pour {cost} crédits",
  counterSabotagePayAdvance:
    "Retirer {amount} compteurs Avancement pour {cost} crédits",
  aubreyActivate:
    "{source} : payer {credits} crédits pour deux piratages en fin de tour",
  aubreyActivateOnCard: "Payer {credits} crédits pour deux piratages consécutifs",
  actionFortIceStrength: "Payer {price} {credits} · Toutes les glaces de {fort} gagnent +{amount} en force au prochain tour du Runner",
  aubreyRun: "{source} : piratage {ordinal} sur 2 sur {server}",
  aubreyBlocked: "{source} : aucune cible légale pour le piratage restant",
  aubreyFinish: "{source} : terminer le tour",
  actionPreventIceSubroutine: "Neutraliser la sous-routine {number}",
  actionRifleRollToPass: "Lancer le dé pour tenter de franchir la glace",
  actionRifleBoostStrength: "Augmenter la force de 1",
  choiceRunnerTemporaryConnectionSearch:
    "Choisir un Contact dans le Stack à installer pour ce tour.",
  choiceRunnerReservedProgramSearch:
    "Choisir un programme dans le Stack. Jusqu’à 2 crédits sont réservés uniquement à son installation.",
  choicePromptRunnerUninstallTwoPrograms:
    "Désinstaller deux programmes différents et les mélanger dans le Stack",
  actionRotateOrderedProgram: "Placer le programme du dessus en dessous",
  choicePromptRunnerOrderedProgram:
    "Garder le programme du dessus ou le placer en dessous ?",
  choiceOrderedProgramKeep: "Payer {credits} crédit(s) pour garder {program}",
  choiceOrderedProgramRotate: "Faire remonter {program}",
  choicePromptRunnerHardwareReserveRoll:
    "Lancer le dé pour obtenir des crédits d’installation de matériel ?",
  choiceHardwareReserveRoll: "Lancer le dé",
  choiceHardwareReserveSkip: "Ne pas lancer le dé",
  choicePromptCorpRunStartSelfMove:
    "Déplacer votre glace au début de ce piratage ?",
  choicePromptCorpSwappedIceRez:
    "Rezzer l’une des glaces échangées à son coût normal ?",
  choicePromptCorpFortAdvance:
    "Payer 1 crédit pour avancer une carte dans ce fort ?",
  choicePromptBadPublicityTradeAmount:
    "Choisir le nombre de points de mauvaise publicité à retirer",
  choiceCorpRunStartSelfMove: "Déplacer {card} vers {server} ({amount} crédit)",
  choiceCorpFortAdvance: "Payer 1 crédit : avancer {card}",
  choiceBadPublicityTradeAmount:
    "Retirer {amount} point(s) de mauvaise publicité",
  actionUpgradeExchange: "Remplacer {card} dans {server}",
  actionUpgradeExchangeDetails:
    "Cherchez dans R&D un remplacement compatible de nom différent pour {card} dans {server}. Payez les frais normaux d’installation et d’activation obligatoire ; mélangez R&D.",
  choicePromptUpgradeExchange:
    "Choisissez jusqu’à 1 remplacement abordable dans R&D ou conservez l’extension actuelle.",
  choicePromptDelayedInstallDestination:
    "{card} : choisir où installer le programme",
  choiceInstallInMemory:
    "Installer en mémoire (effacer des programmes si nécessaire)",
  choiceInstallOnHost: "Installer sur {card}",
  choiceInstallIceAtServer: "Installer dans {server}",
  choiceInstallLocationArchives: "les Archives",
  choiceInstallLocationNewRemote: "un nouveau serveur distant",
  choiceInstallIceAtServerWithX: "Installer dans {server} (X={amount})",
  choiceInstallIceAtServerWithEtr:
    "Installer dans {server} ({amount} routines ETR)",
  choiceInstallIceAtServerAsSubtype: "Installer dans {server} ({subtypes})",
  actionMandatoryDraw: "Piocher la carte obligatoire",
  actionGainCredit: "Prendre un crédit",
  actionDrawCard: "Piocher une carte",
  actionUseCardAbility: "Utiliser la capacité de la carte",
  actionHiddenResourceTarget: "Ressource cachée n°{number}",
  actionBoostCardStrengthForRun:
    "Donner +{amount} de force à {target} pour ce piratage",
  actionRollCardStrengthForRun:
    "Lancer un D6 pour {target} : +{amount} de force sur {threshold}–6 pour ce piratage",
  actionBoostCardStrengthForEncounter:
    "Donner à {target} +{amount} de force garantie pour cette rencontre",
  actionRollCardStrengthForEncounter:
    "Lancer un D6 pour {target} : +{amount} de force sur {threshold}–6 pour cette rencontre",
  actionJackOutWithCost: "Déconnecter ({amount} crédits)",
  actionJackOut: "Déconnecter",
  actionDeclineRez: "Ne pas activer",
  actionContinueToApproach: "Passer à l’approche",
  actionContinueToAccess: "Passer à l’accès",
  actionContinueRun: "Continuer le piratage",
  actionSingleVirusCounterRemoval:
    "Retirer un marqueur virus de {target} ({cost} crédits)",
  actionVirusCounterCorpPool: "la réserve Corpo",
  actionTemporarilyDerezNamedIce: "Dérézzer {count} glaces de même nom",
  choiceFreeRezTempDerezzedIce: "Rezzer {card} gratuitement",
  choiceKeepTemporarilyDerezzedIce: "Laisser dérézzée",
  placeHackCountersOnBreaker: "Poser trois marqueurs Hack sur {target}",
  choiceRunnerInspectionSelectHq:
    "Choisir les cartes du QG que le Runner peut voir",
  choiceRunnerInspectionViewStack:
    "Consulter les premières cartes de la pile sans changer leur ordre",
  choiceRunnerInspectionViewHq: "Consulter les cartes du QG montrées",
  choiceRunnerInspectionViewRd:
    "Regarder les premières cartes de R&D dans l’ordre",
  choiceRunnerInspectionShuffleRd: "Payer 1 crédit pour mélanger R&D ?",
  choiceRunnerInspectionShufflePay: "Payer 1 crédit et mélanger R&D",
  actionRemoveCyberPsychosis:
    "Détruire {target} pour retirer un marqueur Cyber-psychose",
  actionRemoveRunnerRunQuota:
    "Effacer {target} pour retirer 1 marqueur de psychose réseau",
  choiceRunnerInspectionShuffleDecline: "Laisser R&D dans cet ordre",
  choicePromptRemoveHackCounter:
    "Choisir un programme qui perd un marqueur Hack",
  actionAddBreakerStrengthCounter:
    "Placer un marqueur de force +1 sur {target}",
  actionStealthStrengthPass:
    "Dépenser des crédits furtifs pour passer la glace",
  actionStealthStrengthBoost: "Augmenter la force avec des crédits furtifs",
  actionTrashStealthToTrashIce:
    "Effacer {cost} pour effacer {target} ({n}/{total})",
  actionLicenseRunBaseZero: "Pirater {server} : {ice} à une force de base de 0",
  actionLicenseIceCodeGates: "Les verrous",
  actionLicenseIceWalls: "Les murs",
  choicePromptLicenseHardwareInstall:
    "Installer gratuitement un matériel depuis la main ?",
  choiceLicenseHardwareTarget: "Installer {card} gratuitement",
  choiceLicenseHardwareDecline: "Ne pas installer de matériel",
  choicePromptLicenseBreakerTrash:
    "Choisissez les brise-glaces à détruire gratuitement ou renoncez",
  choiceLicenseBreakerTarget: "Détruire gratuitement {targets}",
  choiceLicenseBreakerDecline: "Ne détruire aucun brise-glace",
  actionLicenseTrashRdTop: "Détruire face cachée la première carte de R&D",
  actionLicenseEncounterBreak:
    "Briser toutes les sous-routines et renoncer à la prochaine action",
  choicePromptLicenseArchivesShuffle: "Mélanger toutes les Archives dans R&D ?",
  choiceLicenseShuffleArchives: "Mélanger les Archives dans R&D",
  choiceLicenseKeepArchives: "Conserver les Archives",
  actionLicenseAgendaBlackOps: "Opérations noires",
  actionLicenseAgendaGrayOps: "Opérations grises",
  actionLicenseAgendaResearch: "Recherche",
  actionInstallAgendaLicense: "Installer et choisir {subtype}",
  actionChangeAgendaLicense: "Choisir {subtype}",
  actionProtectedRun:
    "Détruire le matériel et pirater {server} (glaces +{strength})",
  actionRunAndLockIceRez:
    "Pirater {server} ; bloquer l’activation de la glace {position}",
  actionTrashBreakDrainStealth:
    "Effacer ce programme : briser toutes les routines ({count}) et perdre les crédits furtifs",
  actionRemoveMurphyCounter: "Retirer 1 marqueur Murphy de {target}",
  choiceResourceControlDiscard:
    "Choisissez une carte de votre main à défausser.",
  choiceMurphyProgramCounterTarget:
    "Choisissez un programme installé pour y placer un marqueur Murphy.",
  counterMurphyMarker: "Marqueur Murphy",
  actionRemoveRipCounter: "Retirer 1 pion RIP de {target}",
  actionRequiredInstallRun: "Exécution obligatoire sur {server}",
  actionRequiredInstallRunUnavailable:
    "Aucune cible légale pour l’exécution obligatoire",
  actionCorpEncounterPass: "Laisser agir le Runner",
  archivesInstallChooseCard:
    "Choisir un nœud ou une amélioration face visible dans les Archives",
  archivesInstallChooseServer: "Choisir un fort pour {card}",
  archivesInstallBack: "Retour aux cartes",
  archivesInstallCancel: "Annuler la sélection",
  archivesInstallAbility: "{card} : installer depuis les Archives",
  actionCorpEncounterPassHint:
    "Ne plus utiliser de capacités de rencontre pour le moment. Le Runner agit ensuite dans cette rencontre ; les routines non neutralisées restent en place.",
  actionPostPassKeepIce: "{card} : laisser installé",
  actionPostPassReturnIce: "{card} : reprendre en HQ",
  actionPostPassReturnIceGain: "{card} : reprendre en HQ (+{count} {credits})",
  actionPostPassPayCredits: "{card} : payer {count} {credits}",
  actionPostPassPayTax: "Payer les frais de passage ({count} {credits})",
  strengthCounterPuzzleOne: "pion Puzzle",
  strengthCounterAcidOne: "pion Acide",
  strengthCounterLeechOne: "pion Sangsue",
  strengthCounterPuzzle: "pions Puzzle",
  strengthCounterAcid: "pions Acide",
  strengthCounterLeech: "pions Sangsue",
  actionStrengthCounterTarget: "Choisir {target} pour {amount} {counter}",
  actionStrengthCounterAccept: "Placer {amount} {counter} sur {target}",
  actionStrengthCounterPay: "Payer {price} crédits pour protéger {target}",
  actionStrengthCounterForgo:
    "Renoncer à la prochaine action pour protéger {target}",
  tooltipStrengthCounter:
    "{amount} {counter}. Marqueurs de force persistants sur cette glace ou ce brise-glace.",
  actionPostPassEndRun: "Terminer le piratage",
  actionPostPassPreventStrength:
    "{card} : empêcher le bonus de force +{amount} ({count} {credits})",
  actionPostPassAllowStrength: "{card} : autoriser le bonus de force +{amount}",
  actionAccessCard: "Accéder à la carte",
  accessWithServer: "Accès – {server} : {status}",
  accessStealable: "Vous pouvez voler ce projet maintenant.",
  accessSawArchive: "Vous avez vu cette carte dans les Archives. Vous pouvez poursuivre ou terminer l’accès.",
  accessFreeSource: "Effacement gratuit",
  accessCanFreeTrash: "{source} : vous pouvez effacer cette carte gratuitement, même si elle n’a normalement pas de coût d’effacement.",
  accessCanTrash: "Vous pouvez effacer cette carte ou terminer l’accès.",
  accessCanContinue: "L’accès à cette carte est terminé. Vous pouvez passer à la carte suivante.",
  accessRdShown: "Carte révélée depuis la R&D.",
  accessShown: "Vous pouvez fermer cette fenêtre après avoir consulté la carte.",
  accessCannotTrash: "Vous n’avez pas assez de crédits pour effacer cette carte. Vous pouvez terminer l’accès.",
  accessNoCost: "Cette carte n’a pas de coût d’effacement. Vous pouvez terminer l’accès.",
  accessComplete: "Cette carte n’a pas de coût d’effacement. L’accès est terminé.",
  accessActorCorp: "La Corpo",
  accessActorRunner: "Le Runner",
  accessObservedAgenda: "{actor} peut maintenant voler ce projet.",
  accessObservedArchives: "{actor} a vu cette carte dans les Archives.",
  accessObservedTrash: "{actor} décide d’effacer cette carte ou de la laisser en place.",
  accessObservedDone: "{actor} a vu cette carte. L’accès est terminé.",
  accessStealCost: "{source} : voler ce projet coûte {amount} {credits} de plus.",
  accessCannotSteal: "Vous n’avez pas assez de crédits pour voler ce projet.",
  accessPay: "Payer {amount} {credits} à cause de {source}",
  accessStealSource: "Coût du vol",
  accessAnd: "{first} et {last}",
  accessNext: "Carte suivante",
  accessNextServer: "Carte suivante – {server}",
  accessStealServer: "Voler le projet – {server}",
  accessPaySteal: "Payer et voler",
  accessFreeTrashServer: "Effacer gratuitement – {server}",
  accessFreeTrash: "Effacer gratuitement",
  accessTrashServer: "Effacer – {server}",
  accessTrashResource: "Effacer la ressource",
  accessDontSteal: "Ne pas voler",
  accessDontTrash: "Ne pas effacer",
  accessContinue: "Continuer",
  accessDeclineNext: "{choice} – carte suivante",
  accessDeclineEnd: "{choice} – terminer l’accès",
  accessEnd: "Terminer l’accès",
  accessFinish: "Terminer l’accès",
  accessInstallProgram: "Installer {card} comme programme",
  accessDeclineInstall: "Ne pas installer {card}",
  accessProgramStatus: "Vous pouvez installer ce projet comme programme.",
  accessPaidSteal: "{payment} – {action}",
  actionFinishAccess: "Terminer l'accès",
  actionInstallDeckWithBits:
    "Installer le deck avec {amount} bits d’installation de deck",
  actionInstallDeckWithoutBits:
    "Installer le deck sans bits d’installation de deck",
  actionInstallHardwareWithBits:
    "Installer le matériel avec {amount} bits réservés",
  actionInstallHardwareWithoutBits: "Installer le matériel sans réserve",
  tooltipHardwareInstallCredits:
    "{amount} bits réservés à l’installation de matériel.",
  tooltipDeckInstallCredits:
    "{amount} bits réservés à l’installation d’un deck.",
  actionDeclineAgendaVoluntarily: "Renoncer volontairement à marquer le projet",
  actionDeclineAgendaForCredits:
    "Ne pas voler le projet · gagner {credits} crédits",
  actionStealAgenda: "Voler le projet",
  actionAdvanceCard: "Avancer l'installation",
  actionPlaceAdvancementOnOneCard:
    "Placer {amount} pions avancement sur 1 carte",
  actionEndTurnWithRunIncome: "Fin du tour (revenu des piratages : {amount})",
  actionEndTurn: "Terminer le tour",
  actionBeginTurnEnd: "Passer à la fin du tour",
  actionStopInstallSequence: "Terminer la séquence d'installation",
  actionConfirmDecision: "Confirmer la décision",
  actionInstall: "Installer",
  actionInstallProtectServer: "Devant {server}",
  actionInstallIceHeading: "{fort} · La position 1 est la plus proche du fort.",
  actionInstallIcePosition: "Position {position}",
  actionInstallProtectServerPosition:
    "Installer devant {server}, position de GLACE {position}",
  choiceDeclineDraw: "Renoncer à piocher",
  choicePromptPrintedDraw: "Piocher des cartes avec cette routine ?",
  actionInstallInServer: "Installer dans {server}",
  actionInstallReplaceAsset: "Installer dans {server} (remplacer l’actif)",
  actionInstallReplaceNamedAsset:
    "Installer dans {server} (remplacer {card}, ordre d’installation {position})",
  actionInstallOnServer: "Installer : {server}",
  actionSelectInstallServer: "Cibler {server}",
  actionCreateRemote: "Créer un serveur distant",
  actionInstallNormal: "Installer normalement",
  installNoCardCredits: "Sans crédits de carte",
  installOneBit: "1 bit",
  installBits: "{amount} bits",
  actionInstallWithProgramTrash: "Effacer des programmes et installer",
  actionPlay: "Jouer",
  actionPlayGainCredits: "Gagner {amount} {credits}",
  actionPlayMeatDamage: "Infliger {amount} dégâts physiques au Runner",
  actionPlayNetDamage: "Infliger {amount} dégâts réseau au Runner",
  actionPlayCoreDamage: "Infliger {amount} dégâts cérébraux au Runner",
  actionVirusHandDraw: "Piocher {count} {cards}",
  actionVirusHandDrawDetails:
    "Piochez {count} {cards}. Choisissez ensuite 1 carte dans l’ensemble de votre QG et placez-la face cachée tout en dessous de R&D.",
  actionVirusHandPurge: "Purger : {target}",
  actionVirusHandPurgeDetails:
    "Retirez tous les pions Virus de cet emplacement : {target}. Piochez ensuite {count} {cards}. Les autres pions et les programmes Virus restent en place.",
  actionVirusHandCorpTarget: "Corpo",
  actionVirusHandIceTarget: "{card} · {server}, glace {position}",
  actionVirusHandIceTargetShort: "{server} · glace {position}",
  actionAdvance: "Avancer",
  actionAdvanceAmount: "Développer +{amount}",
  actionAdvanceOneCounter: "Développer : +1 marqueur de développement",
  actionAdvanceWithSources:
    "Développer avec {sources} pour placer {amount} marqueurs de développement au total.",
  actionAdvanceSourcePosition: "{source} (position {position})",
  actionScore: "Valider",
  actionRez: "Activer",
  actionRezWithX: "Activer avec X={amount}",
  actionRezWithEtr: "Activer avec {amount} sous-routines de fin de piratage",
  actionRezAsSubtype: "Activer en tant que {subtypes}",
  actionTrash: "Effacer",
  actionThisCard: "cette carte",
  actionPlayWithInstalledTrash:
    "Jouer : effacer {target} (matériel {position})",
  actionTrashForAdvancement:
    "Effacer {target} : placer {amount} pions avancement",
  actionSteal: "Voler",
  actionSearchProgram: "Chercher un programme",
  actionGeneric: "Utiliser l'action",
  actionUseNamedCardAbility: "Utiliser {card}",
  actionInstallCard: "Installer {card}",
  actionPlayCard: "Jouer {card}",
  actionAdvanceNamedCard: "Avancer {card}",
  actionScoreCard: "Valider {card}",
  actionRezCard: "Activer {card}",
  actionCyberpunkBreachTrash:
    "Effacer gratuitement avec un Solo ({remaining} restant)",
  actionAccessTrashReward: "Effacer, puis gagner {reward} crédits",
  actionAccessFreeTrashReward:
    "Effacer gratuitement, puis gagner {reward} crédits",
  actionTrashCard: "Effacer {card}",
  actionLeavePlayPay: "{action} · Payer {amount} {credits}",
  actionLeavePlayLose:
    "{action} · Vous perdez la partie ({amount} {credits} requis)",
  actionStealCard: "Voler {card}",
  actionRemoveTag: "Retirer un tag",
  actionPurgeVirusCounters: "Purger les pions Virus",
  actionForgoAction: "Renoncer à une action",
  actionMoveToSetAside: "Mettre une carte de côté",
  actionMoveToRemoved: "Retirer une carte de la partie",
  actionReturnFromSetAside: "Récupérer la carte mise de côté",
  actionChangeControl: "Changer le contrôle de la carte",
  actionEnterMaintenance: "Surcharger",
  actionTrashSource: "Effacer cette carte",
  actionOverloadCard: "Surcharger : {card}",
  actionMaintainCard: "Maintenance : {card}",
  actionDeclineMaintenance: "Continuer sans surcharge",
  actionRepairCard: "Effectuer la maintenance",
  maintenancePaymentPool: "{amount} crédits de la réserve",
  counterNormalMaintenanceCredits: "crédits de maintenance",
  tooltipNormalMaintenanceCredits:
    "{amount} crédits hébergés. Vous pouvez les dépenser pour les actions normales de maintenance de vos cartes installées, après les réductions. Effacez la source quand elle est vide.",
  maintenancePaymentSource: "{amount} crédits de {card}",
  actionHeapInstall: "Installer {target} depuis le tas",
  actionRepairIceAmount: "Réparer {target} (tension −{amount})",
  actionRepairIce: "Réparer la glace",
  iceRepairChooseTargets:
    "Choisissez les glaces sur le plateau (maximum {max}).",
  iceRepairSelectTarget: "Sélectionner la glace à réparer",
  iceRepairUnselectTarget: "Retirer la glace de la sélection de réparation",
  actionAddIceStrain: "Ajouter {amount} marqueurs de tension",
  actionMeasureIce: "Mesurer la glace ({amount} force)",
  actionPrepareSparePartMemory: "Fixer une pièce de rechange pour +{amount} MU",
  actionPrepareReserveTrade:
    "Préparer une pièce de rechange pour le prochain tour",
  choiceSellReserveTrade:
    "Retirer {card} de la partie et gagner {credits} crédits",
  actionTrashReserveMaterial: "effacer {card} depuis la main",
  choiceKeepReserveTrade: "Garder {card} comme pièce de rechange",
  choiceReturnReserveTrade: "Reprendre {card} en main",
  choicePromptFortTrashDamage: "Payer pour infliger des dégâts Réseau ?",
  choicePayFortTrashDamage: "Payer {credits} crédit pour infliger {amount} dégât Réseau",
  choiceDeclineFortTrashDamage: "Ne pas payer",
  choicePromptReserveTrade: "Décider du sort de la pièce de rechange",
  actionReserveHostedCredits: "Conserver les crédits",
  actionReleaseHostedCredits: "Libérer les crédits",
  actionReserveNamedHostedCredits: "{card} : conserver les crédits",
  actionReleaseNamedHostedCredits: "{card} : libérer les crédits",
  tooltipHostedCreditsReserved:
    "{amount} {credits} en réserve. Libérez-les dans le menu de la carte pour les dépenser.",
  actionHostedCreditsReservationHelp:
    "Les crédits de cette carte sont exclus des paiements automatiques jusqu'à leur libération. Changer ce réglage ne coûte ni action ni crédit.",
  costSourceMaintenance: "Surcharger la source",
  costSourcesMaintenance: "Surcharger {count} sources",
  serverRd: "R&D",
  serverArchives: "Archives",
  serverNewRemote: "nouveau serveur distant",
  serverRemote: "Serveur distant {number}",
  cardActionsMenu: "Actions de la carte",
  cardRunMenu: "Lancer un piratage",
  cardRunTargets: "Choisir la cible du piratage",
  cardActionMenuBack: "Retour",
  actionRunOn: "Pirater {server}",
  actionPlayOn: "Jouer sur {server}",
  actionInstallIn: "Installer dans {target}",
  actionInstallHosted: "Installer hébergé",
  actionTargetServer: "Cibler {server}",
  actionScoreSelectServer: "Valider : choisir {server}",
  actionStrengthIncrease: "Force {amount}",
  actionBreakAndReturnToGrip:
    "Neutraliser la routine {number} et reprendre ce programme en main",
  actionBreakSubroutine: "Neutraliser la routine {number}",
  targetSubroutine: "Routine {number}",
  actionBreakSubroutines: "Neutraliser {count} routines",
  actionBreakNumberedSubroutines: "Neutraliser les routines {numbers}",
  actionTakeCredits: "Prendre {count} {credits}",
  actionRemoveSelectedTags: "Retirer {count} {tags}",
  actionTakeCreditsFromThisCard:
    "{card} : Prendre {count} {credits} sur cette carte",
  actionLoadCredits: "Charger {count} {credits}",
  actionPayCredits: "Payer {count} {credits}",
  actionRemoveCounter: "Retirer {counter}",
  actionRemoveCounterFrom: "Retirer {counter} de {target}",
  actionSetAsideCard: "Mettre {card} de côté",
  actionTakeCardFromHeap: "Ajouter {card} du Tas à la main",
  actionTakeTopHeapCard: "Ajouter la première carte du Tas à la main",
  groupCards: "Piocher des cartes",
  groupCredits: "Crédits",
  groupCardAbility: "Capacité de carte",
  groupRun: "Piratage",
  groupInstall: "Installation",
  groupPlay: "Jouer",
  groupAgendaServer: "Projet/serveur",
  groupAdvance: "Avancement",
  groupRez: "Activation",
  groupEncounter: "Rencontre",
  groupAccess: "Accès",
  groupTrash: "Effacement",
  groupTagsResources: "Tags/ressources",
  groupVirusCounters: "Pions Virus",
  groupTurn: "Tour",
  groupSpecialZones: "Zones spéciales",
  groupMaintenance: "Surcharge / maintenance",
  groupControl: "Contrôle",
  groupInstallSequence: "Séquence d'installation",
  groupDecision: "Décision",
  groupOther: "Autres actions",
  contextSelectedCard: "Carte sélectionnée : {label}",
  contextSelectedServer: "Serveur sélectionné : {label}",
  runJackOutAtIce: "Déconnecter devant {ice}",
  runJackOutBeforeAccess: "Déconnecter avant l'accès",
  runContinueToAccess: "Continuer vers l'accès",
  runContinueToIce: "Continuer vers {ice}",
  runContinueApproach: "Continuer l'approche de {ice}",
  runPassIce: "Dépasser {ice}",
  runActionAgainstIce: "{action} contre {ice}",
  runCurrentAccess: "Actuellement : accès au serveur",
  runBeforeAccess: "Actuellement : avant l'accès au serveur",
  runServerAccess: "Accès au serveur",
  runPreAccess: "Avant l'accès",
  runAccessProgress: "Accès {current} sur {total}",
  tooltipUnknownCounter: "{countLabel} : pion dépendant de la carte.",
  tooltipUnknownStatus: "{source} : état actif du serveur.",
  tooltipRemap:
    "{amount} Remap : Dépensez 1 compteur Remap pour mettre fin au piratage.",
  badgeTerm: "Terme",
  tooltipTerm:
    "Marqueurs Terme : {amount}. Contrat de location-vente en place autant que le coût d’activation de la glace. Au début de son tour, la Corpo perd 2 crédits et retire un marqueur si elle a au moins 2 crédits. Sinon, ajoutez-en un.",
  badgeDeus: "Deus",
  tooltipDeus: "Retirez un pion Deus après chaque rencontre.",
  badgeKludge: "Kludge",
  tooltipKludge:
    "Marqueurs Kludge : {amount}. Montage de secours en place un par crédit payé pour X. Retirez-en un au début de chaque tour de la Corpo. Effacez cette glace au retrait du dernier marqueur.",
  actionSpendLdlCounter: "Dépenser un pion LDL : gagner 1 crédit",
  badgeBug: "Bug",
  tooltipBug:
    "Pions Bug : {amount}. À partir de 2, la Corpo ne peut pas rezzer cette glace. Une purge virale les retire.",
  badgeLdl: "LDL",
  tooltipLdl:
    "Pions LDL : {amount}. Chaque pion dépensé rapporte un crédit libre.",
  choiceRunStartCounterRez:
    "Rezzer Routeur LDL au début du piratage pour {credits} ?",
  choiceRunStartCounterPay: "Payer {credits} et rezzer",
  choiceRunCounterBypassAllocate:
    "Dépenser des marqueurs Virus pour préparer des contournements pendant cette intrusion ?",
  choiceRunCounterBypassApproach: "Contourner la glace dont vous approchez ?",
  choiceRunCounterBypassSpendNone: "Ne pas dépenser de marqueurs",
  choiceRunCounterBypassSpend: "Dépenser {amount} marqueurs Virus",
  choiceRunCounterBypassUse: "Contourner cette glace",
  choiceRunCounterBypassContinue: "Poursuivre normalement",
  choiceRunStartCounterDecline: "Ne pas rezzer",
  actionSpendQualityCounter: "Dépenser un pion Qualité : gagner 1 crédit",
  badgeQuality: "Qualité",
  tooltipQuality:
    "Pions Qualité : {amount}. Dépensez un pion pour un crédit libre. Remplacez-le au début du prochain tour de la Corpo.",
  badgeDrip: "Drip",
  tooltipDrip:
    "Marqueurs Drip : {amount}. Au début du tour du Runner, Perfusion de Lucidrine™ ajoute un marqueur et accorde une action. S’il y en a déjà deux, retirez les deux à la place et le Runner subit 1 dégât cérébral inévitable.",
  badgeBoon: "Aubaine",
  tooltipBoon:
    "Pions Aubaine : {amount}. Aubaine pour la Corpo en reçoit quatre quand la Corpo marque ce projet. Une fois pendant son tour, la Corpo peut en dépenser un pour gagner une action.",
  badgePdca: "PDCA",
  tooltipPdca:
    "Pions PDCA : {amount}. « Prière de n’étrangler personne » reçoit un pion par point de dégât évité grâce à ce projet. Une fois pendant son tour, la Corpo peut dépenser un pion pour gagner une action.",
  badgeRebuild: "Reconstruction",
  tooltipRebuild:
    "Pions Reconstruction : {amount}. Ce projet en reçoit trois lorsque la Corpo le marque. Dépensez une action et un pion pour installer un Node ou une mise à niveau face visible depuis les Archives.",
  badgeTraceCredits: "Crédits de traque",
  tooltipTraceCredits:
    "Crédits de traque : {amount}. Centrale de traque des pirates gagne un crédit après chaque tentative de traque. Chaque crédit dépensé ici augmente de 1 la valeur et la limite de traque.",
  tooltipStrain:
    "Pions Tension : {amount}. Chaque pion réduit de 1 la force de cette carte. La tension seule ne peut pas réduire la force en dessous de 0. Tous les pions Tension restent pris en compte lors des augmentations de force, même ceux au-delà de cette limite. La réparation retire les pions Tension selon le texte de la carte.",
  tooltipStrengthModifier:
    "Force actuelle : {strength}. Variation par rapport à la valeur imprimée : {amount} (déjà incluse).",
  tooltipPrintedStrength: "Force imprimée : {strength}.",
  tooltipStrengthDebt:
    "Tension excédentaire restant à compenser : {amount} points de force. Cette pénalité reste prise en compte lors des augmentations de force.",
  tooltipStrengthAfterEncounter: "Après cette rencontre : force {strength}.",
  badgeEncounterStrength: "{amount} cette rencontre",
  tooltipEncounterStrength:
    "Modificateur temporaire de force : {amount} pour cette rencontre. Déjà inclus dans la force actuelle ; prend fin avec cette rencontre.",
  tooltipPattel:
    "Virus de Pattel : chaque pion Pattel réduit de 1 la force de cette glace. Les pions Pattel comptent comme des pions Virus et sont retirés par une purge de virus.",
  tooltipRunSuccessCreditBank: "{amount} crédits pour une intrusion réussie sur {server}. Les crédits non réclamés expirent à la fin de votre tour.",
  tooltipSocket:
    "{amount} × Socket · {server}\nPendant sa phase d’actions ou dans une fenêtre de capacités payantes en cours de piratage, le Runner peut utiliser Pipeline viral pour échanger 1 pion Socket du QG, 1 de R&D et 1 des Archives contre 1 pion Pipe pour la Corpo. Cela ne coûte aucune action.\n« {purgeAction} » retire tous les pions Virus du Runner. La Corpo passe ses 3 prochaines actions.",
  badgeCam: "Pion Cam",
  actionBankResourceSacrificeRun:
    "{source} : détruire {resource} pour gagner une action de piratage d’un fort secondaire",
  actionSpendResourceSacrificeRun:
    "{source} : utiliser l’action préparée pour pirater {server}",
  actionResourceSacrificeRun:
    "{source} : détruire {resource} et utiliser l’action supplémentaire pour pirater {server}",
  actionBankStrengthMarkerCentralRun:
    "{source} : préparer une action de piratage (pion −1 de force sur {breaker})",
  actionSpendStrengthMarkerCentralRun:
    "{source} : utiliser l’action préparée pour pirater {server}",
  actionStrengthMarkerCentralRun:
    "{source} : pirater {server} (pion −1 de force sur {breaker})",
  choiceAccessedIceInstallation:
    "Choisissez une glace à laquelle vous venez d’accéder et un fort. La Corpo installe et rezze gratuitement cette glace en position extérieure.",
  choiceAccessedIceFort: "{ice} → {fort} (gratuit)",
  tooltipCam:
    "La Corpo a {amount} pion(s) Caméra. Chaque exemplaire actif de ce programme en ajoute un après un piratage réussi des Archives. À partir de trois, les cartes défaussées du HQ vont face visible aux Archives. Une purge retire tous les pions Virus et prive la Corpo de ses trois prochaines actions.",
  tooltipThought:
    "{amount} × Pensée\nÀ partir de 3 pions, le Runner peut regarder la carte du dessus de la R&D au début de chacun de ses tours. Chaque exemplaire installé de Pensée profonde donne 1 pion à la Corpo par piratage réussi de la R&D.\n« {purgeAction} » retire immédiatement tous les pions Virus du Runner. La Corpo passe ses 3 prochaines actions.",
  tooltipTesseractAria:
    "Construction de forts Tesseract : routine supplémentaire sur cette glace",
  tooltipTesseract: "Construction de forts Tesseract : routine supplémentaire",
  tooltipIceTransmutation:
    "Transmutation de glace donne +{amount} en force à cette glace. Chacune de ses propres routines apparaît {multiplier} fois de suite.",
  tooltipSubroutineTotal: "Le nombre total de routines est de {total}.",
  tooltipAdditionalSubroutine:
    "{source} : routine supplémentaire {positions} : {effect}.",
  tooltipAdditionalSubroutines:
    "{source} : {amount} routines supplémentaires ({positions}) : {effect}.",
  scoreIceTransmutationTrigger: "Score",
  scoreIceTransmutationEffect:
    "La glace activée choisie gagne +1 en force et une copie de chacune de ses propres routines.",
  tooltipVariableSubtypeAria:
    "{card} est actuellement activée en tant que {current}",
  tooltipVariableSubtype:
    "{card} est actuellement activée en tant que {current}. Sous-types imprimés : {printed}.",
  statusRunProhibitedByDestinationLock:
    "{source} : le Runner ne peut pirater que le fort qui porte le pion Bocal.",
  badgeJar: "Bocal",
  tooltipJar:
    "Pion Bocal : seul ce fort peut être piraté jusqu’à un piratage réussi ici.",
  statusRunProhibitedUntilTurnEnd:
    "{source} : aucun nouveau piratage de ce fort jusqu’à la fin du tour. Le piratage en cours continue.",
  statusRunProhibited:
    "{source} : les piratages de ce serveur sont interdits, car la Corpo n’a ni installé de carte dans ou devant ce serveur, ni avancé de carte là-bas pendant le tour concerné. Une installation ou un avancement approprié autorise à nouveau les piratages.",
  statusCostIncrease:
    "{source} : la Corpo doit payer {amount} {credits} supplémentaires pour installer une glace devant ce serveur.",
  statusCostReduction:
    "{source} : le coût d’installation d’une glace devant ce serveur est réduit de {amount} {credits} pour la Corpo.",
  statusPaymentRestriction:
    "{source} : le Runner ne peut pas utiliser de bits furtifs comme source de paiement pendant un piratage de ce serveur.",
  statusLabelIceStrengthReduction: "Force des glaces −{amount}",
  statusIceStrengthReductionForTurn:
    "{source} : Les glaces de ce fort perdent {amount} de force jusqu’à la fin du tour.",
  statusRezSupport:
    "{source} : une fois par piratage et par source, la Corpo peut activer une glace inactive de ce serveur pendant un piratage pour la moitié de son coût d’activation, arrondie à l’inférieur.",
  statusLabelRunProhibited: "Piratage interdit",
  statusLabelStealthBlocked: "Bits furtifs bloqués",
  choiceApplyWithoutSelection: "Appliquer sans sélection",
  choiceApplySelection: "Appliquer la sélection",
  choiceInstallProgram: "Installer {program}",
  choiceSelectMemoryTarget:
    "Choisissez les programmes à remplacer dans la station ou sur un démon",
  choiceOneMemoryTarget: "Seules les UM du même emplacement comptent.",
  choiceReplaceOnHost: "Effacer des programmes et installer sur {target}",
  choiceRigMemory: "Libérez des UM dans la station",
  choiceHostMemory: "Remplacement sur {target}",
  choiceMemoryProgress:
    "{selected}/{required} UM sélectionnées. Confirmer la sélection ?",
  choiceNeedMemory:
    "{selected}/{required} UM sélectionnées. Libérez encore {missing} UM.",
  choiceConfirmMemory: "Confirmer la sélection",
  choiceInstallWithoutTrash: "Installer sans effacement",
  choiceDoNotInstall: "Ne pas installer",
  choiceKeepHand: "Garder la main",
  choiceMulligan: "Faire un mulligan",
  choiceSkip: "Passer",
  choiceDone: "Terminé",
  choiceConnectionUpkeepTag: "Recevoir un tag",
  choiceConnectionUpkeepTrash: "Effacer {card}",
  choiceConnectionUpkeepPrompt:
    "Effacez un Contact installé ou recevez un tag. Gagnez ensuite un crédit par paire de Contacts installés.",
  actionStoredAccessTrashBank:
    "Préparer un piratage du HQ ou de la R&D (taille de main permanente −2)",
  actionStoredAccessTrashRedraw:
    "Mélanger la main à la pile et piocher deux cartes",
  actionStoredAccessTrashRun:
    "Utiliser l’action préparée pour un piratage sur {server}",
  actionStoredAccessTrashCurrent:
    "Effacer gratuitement la carte stockée actuellement consultée",
  actionDistinctFortProgramme:
    "Préparer des piratages sur trois forts distincts",
  actionDistinctFortProgrammeForfeit:
    "Abandonner les piratages restants impossibles",
  choicePass: "Passer",
  choicePreventDamagePaid:
    "{card} : payer {credits} {creditUnit} pour prévenir {amount} dégâts",
  choicePreventDamageMaintenance:
    "{card} : Surcharge : payer {credits} {creditUnit} pour prévenir {amount} dégâts",
  choicePreventDamageMaintenanceFree:
    "{card} : Surcharge : prévenir {amount} dégâts",
  choiceAvoidTagTrashEndRun:
    "{card} : détruire pour éviter 1 tag et mettre fin au run",
  choiceAvoidTagTrashDraw:
    "{card} : effacer pour éviter 1 tag, puis piocher {draw} cartes",

  choiceCorpHandArchiveRecovery:
    "Surcharge : payer {credits} {creditUnit} pour reprendre la carte effacée en QG",
  choicePromptTagToll:
    "Avant le premier accès : payer {credits} {creditLabel} ou recevoir {tags} {tagLabel}. Le piratage continue.",
  choiceTagTollPay: "Payer {amount} {credits}",
  choiceTagTollTake: "Recevoir {amount} {tags}",
  choicePromptCorpRootToHq:
    "Surcharger et payer {credits} crédits pour reprendre 1 autre projet ou nœud de ce fort en QG. Ne sélectionner aucune carte pour renoncer gratuitement.",
  choicePromptHandDiscard:
    "Défaussez le nombre requis de cartes de votre choix de votre main.",
  actionDrawDiscardGain:
    "Piocher {draw} {drawCards}, défausser {discard} {discardCards} et gagner {gain} {credits}",
  actionCorpDrawDiscard:
    "Piocher {draw} {drawCards}, puis défausser {discard} {discardCards} du QG",
  actionCorpDiscardIceBonus:
    " ; gagner {gain} {credits} si une glace est défaussée",
  choicePromptCorpRootDepartureDiscard: "Défaussez {amount} cartes du QG",
  choicePromptCorpHandArchiveDiscard:
    "Défausser le nombre requis de cartes du QG",
  choicePromptDiscardPriceHqSelect:
    "Choisissez exactement {count} cartes du QG que seul le Runner verra.",
  choicePromptDiscardPriceHqView:
    "Consultez les cartes du QG montrées, puis confirmez.",
  choicePromptHqOperationReview:
    "Consultez le QG. Vous pouvez effacer jusqu’à {count} opérations pour 1 crédit chacune.",
  choicePromptMatchedRunnerDiscard:
    "Défaussez jusqu’à {count} cartes. Le Corps en défaussera autant.",
  choiceAdvancementRunCredits: "Choisissez les pions Avancement à retirer pour obtenir des crédits pendant ce piratage.",
  choiceAdvancementRunCounter: "{location} · {card} (nº {index}) · pion {ordinal}",
  choicePromptMatchedCorpDiscard: "Défaussez {count} cartes du QG.",
  choicePromptNegotiationAmount: "Choisissez le nombre de crédits à proposer.",
  choicePromptNegotiationTargets: "Choisissez la carte à lier à cette offre.",
  choicePromptDamageControlVirus:
    "Choisissez le marqueur virus que le Corps doit retirer.",
  choicePromptDamageControlIce: "Empêcher le Runner de détruire cette glace ?",
  choicePromptDamageControlPublicity:
    "Retirez jusqu’à quatre points de mauvaise publicité.",
  choicePromptLocalInstallDie: "Choisissez une carte à installer dans ce fort.",
  choicePromptLocalDieAdvance:
    "Placer un marqueur avancement sur la carte qui vient d’être installée ?",
  choicePlaceLocalDieAdvance: "Placer un marqueur avancement",
  choicePromptDamageControlInstall:
    "Choisissez la prochaine installation depuis le QG. Restantes : {remaining}.",
  choicePromptSelectiveVirusRemoval:
    "Choisissez jusqu’à deux pions Virus distincts.",
  choiceSelectiveVirusIceLocation:
    "{location} · position de la glace {position}",
  choiceSelectiveVirusCounter: "{location} · pion Virus {number} {name}",
  actionBankHardwareTrashRun:
    "Effacer {hardware} pour gagner une action de piratage",
  actionSpendHardwareTrashRun:
    "Pirater {server} (action réservée ; neutralisation des routines de dégâts interdite, sauf pour les routines de Trace)",
  actionHardwareCostTarget: "un matériel",
  actionMandatoryRunOnly: "{source} : piratage obligatoire sur {server}",
  actionSelectiveVirusAtTurnStart:
    "Jouer le nettoyage avant la pioche (sans action)",
  choiceDamageControlVirus: "{location} · {counter}",
  choiceDamageControlIcePass: "Laisser le Runner détruire la glace",
  choiceDamageControlIcePay:
    "{card} : payer {amount} crédits pour empêcher la destruction",
  choiceDamageControlPublicity: "Retirer {amount} points de mauvaise publicité",
  choiceLocalInstallDieIce:
    "{card} → {fort}, position {position} de la glace · {cost} crédits",
  choiceDamageControlInstall: "{card} → {fort} · {cost} crédits",
  choicePromptStackRecall:
    "Choisissez secrètement une carte dans la pile du Runner. Sa main n’est pas fouillée.",
  choiceStackRecallTarget:
    "{card} · dans la pile : {stack}, installées connues : {installed}",
  choicePromptScoreBonusResponse:
    "Réagir à l’objectif qui vient d’être marqué ?",
  choiceScoreBonusPass: "Laisser le bonus se résoudre",
  choiceScoreBonusPrevent:
    "{card} : payer {amount} crédits et détruire la carte pour annuler le bonus",
  choicePromptNegotiationResponse: "Acceptez ou refusez l’offre.",
  choiceNegotiationCredits: "Proposer {amount} crédits",
  choiceNegotiationHiddenTarget: "Installation non révélée",
  choiceNegotiationAccept: "Accepter {amount} crédits pour le retrait",
  choiceNegotiationAcceptKnown: "Accepter {amount} crédits pour retirer {card}",
  choicePromptNegotiationAgendaTargets:
    "Liez jusqu’à deux cartes à l’offre de point de projet.",
  choiceNegotiationAgendaAccept:
    "Accepter 1 point de projet (cartes à retirer : {count})",
  choiceNegotiationAgendaAcceptKnown:
    "Accepter 1 point de projet (cartes à retirer : {count} ; connues : {cards})",
  choiceProgramSoftwareMarkPrompt:
    "Marquer le programme qui vient d’être installé ?",
  choiceProgramSoftwareMarkPay: "Payer {amount} crédits pour marquer {card}",
  choiceProgramSoftwareMarkDecline: "Ne pas marquer",
  counterSoftwareMarker: "Marqueur logiciel",
  choicePromptNegotiationExposureTargets:
    "Liez jusqu’à cinq cartes installées à l’offre de révélation.",
  choiceNegotiationExposureAcceptNone: "Accepter sans révélation ni crédits",
  choiceNegotiationExposureIce: "{server} GLACE {position}",
  choiceNegotiationExposureRoot: "{server} racine {position}",
  choiceNegotiationExposureAccept:
    "Révéler {positions} ; le Corps gagne {amount} crédits par révélation",
  choicePromptNegotiationVirusPrice: "Fixez la somme que le Corps paierait.",
  choicePromptNegotiationVirusTargets:
    "Liez jusqu’à trois compteurs virus sur le Corps.",
  choiceNegotiationLocationCorp: "Corps",
  choiceNegotiationVirusPrice: "Demander {amount} crédits au Corps",
  choiceNegotiationVirusTarget: "{location} : compteur {counter} {ordinal}",
  choiceNegotiationVirusAccept:
    "Payer {amount} crédits pour retirer {counters}",
  choiceNegotiationVirusAcceptNone:
    "Payer {amount} crédits sans retirer de compteur",
  choiceNegotiationPublicityAccept:
    "Payer {amount} crédits pour retirer 1 point de mauvaise publicité",
  choicePromptNegotiationScoredAmount:
    "Choisissez combien de points de projet marqués proposer.",
  choiceNegotiationScoredOffer: "Points de projet marqués proposés : {amount}",
  choiceNegotiationScoredAccept:
    "Accepter les points de projet : {amount} ; détruire six cartes de R&D face cachée",
  choicePromptCorpHandArchiveBottom:
    "Mettre une carte non-projet face visible des Archives sous R&D",
  choicePromptCorpHandArchiveHq:
    "Choisissez {count} cartes du QG avec leurs symboles R&D, puis confirmez. Elles sont placées face cachée sous R&D dans l’ordre de sélection : 1 se trouve juste sous la pile existante.{pass}",
  choicePromptCorpHandArchiveHqOne:
    "Choisissez 1 carte du QG avec son symbole R&D.{confirm} Elle est placée face cachée tout en dessous de R&D.{pass}",
  choiceHqBottomConfirmHint: " Confirmez ensuite votre sélection.",
  choiceHqBottomPassHint: " Ne choisissez aucune carte pour passer.",
  choiceHqBottomTitle: "Placer des cartes sous R&D",
  choiceHqBottomSubmit: "Placer sous R&D",
  choiceHqBottomOverloadZero: "Surcharger sans déplacer de carte",
  choiceHqBottomCard: "Placer {card} sous R&D",
  choiceHqBottomSelect: "Sélectionner {card} pour la placer sous R&D",
  choiceHqBottomUnselect:
    "Retirer {card} de la sélection (position {position})",
  choicePromptCorpHandArchiveRecovery:
    "Surcharger la source et payer {credits} {creditUnit} pour reprendre cette carte effacée en QG ?",

  choicePromptCorpMaintenancePairStrainRepair: "Retirez 1 marqueur de tension d’une glace que vous contrôlez, ou renoncez.",
  choicePromptCorpStartSubtypeStrainRepair: "Retirez 1 marqueur d’usure d’une glace correspondante sur ce fort, ou renoncez.",
  choicePromptCorpSuccessfulRunIceStrain:
    "Placez de l’usure sur une glace activée, puis choisissez un effet.",
  choiceCorpSuccessfulRunIceStrainTrace: "{target} : Traque {amount}",
  choiceCorpSuccessfulRunIceStrainCredits:
    "{target} : le Runner perd jusqu’à {amount} crédits",
  choiceDecline: "Refuser",
  choiceBid: "Miser {amount} {credits}",
  choicePromptRunnerDrawTax: "{card} : payer {amount} {credits} ou prendre 1 tag ?",
  choicePromptRunStartExposure:
    "Exposer {count} glaces non activées pour {credits} crédit(s) et mettre la source en maintenance, ou renoncer",
  actionTrashSourceAndGain: "Effacer cette carte : gagner {amount} {credits}",
  choicePromptGenericSelectCards: "Choisir des cartes",
  choicePromptTrashRipMarkedPrograms:
    "Choisissez les programmes installés avec des pions RIP à effacer ({count})",
  choicePromptTrashOwnInstalledCards:
    "Choisissez {count} de vos cartes installées à effacer",
  choicePromptUniqueCleanup:
    "Choisir l’exemplaire Unique à conserver ; détruire les autres",
  choiceUniqueFormat:
    "En {format}, un seul exemplaire peut rester en jeu. Choisissez celui à conserver. Les autres seront effacés.",
  choiceUniqueConfirm: "Conserver l’exemplaire sélectionné",
  choiceUniqueExisting: "Exemplaire existant",
  choiceUniqueNew: "Nouvel exemplaire",
  choiceUniqueKeepCopy: "{card} : conserver l’exemplaire {amount}",
  choiceUniqueKeepNew: "{card} : conserver le nouvel exemplaire {amount}",
  choiceUniqueKeepExisting: "{card} : conserver l’exemplaire existant {amount}",
  choiceTurnStartOrderTitle: "Effets de début de tour",
  choicePromptTurnStartOrder:
    "Plusieurs effets se déclenchent au début de votre tour. Lequel résoudre ensuite ?",
  choiceTriggerNextEffect: "Résoudre l’effet",
  turnStartOrderPreferenceTitle: "Ordre de début de tour",
  turnStartOrderFirst: "Avant",
  turnStartOrderAny: "Peu importe",
  turnStartOrderLast: "Après",
  turnStartOrderAsk: "Demander à chaque fois",
  turnStartOrderPreferenceHelp:
    "Pour cet exemplaire dans cette partie sur cet appareil : Avant → Peu importe → Demander à chaque fois → Après. Les groupes automatiques suivent un ordre fixe. Vous choisissez toujours les cibles, les paiements et les renoncements.",
  turnStartOrderStorageError:
    "Impossible de charger ou d’enregistrer l’ordre. Le choix automatique est suspendu ; vous pouvez choisir les effets manuellement.",
  turnStartOrderReset: "Réinitialiser l’ordre enregistré",
  choicePromptDistinctHardware:
    "Choisissez jusqu’à {amount} cartes de matériel de noms différents.",
  choicePromptFreeMemoryForInstall:
    "Libérer de la MU : les programmes sélectionnés sont effacés, puis l’installation continue.",
  choicePromptOrderedCards:
    "Sélectionnez les cartes une par une dans l’ordre souhaité.",
  choicePromptCorpDrawBottomOne:
    "Après avoir pioché des cartes supplémentaires, choisissez une des cartes présentées. La carte choisie est placée sous R&D (Recherche et Développement) ; toutes les autres cartes présentées rejoignent le QG (votre main).",
  choicePromptScoredAgendaHqShuffleCredits:
    "Choisissez autant de projets du QG que vous le souhaitez et montrez-les au Runner. Gagnez un nombre de crédits égal à {rate} fois la somme de leurs points de projet. Mélangez ensuite les cartes choisies dans R&D.",
  choicePromptTrashInstalledPrograms:
    "Choisissez {count} programmes installés à effacer.",
  choicePromptTrashInstalledHardware:
    "Choisissez 1 matériel installé à détruire.",
  choicePromptTrashInstalledProgram:
    "Choisissez un programme installé du Runner à effacer.",
  choicePromptInstalledBreakerRipCounter:
    "Choisissez un brise-glace installé pour {amount} pions RIP.",
  choicePromptInstalledBreakerCounter:
    "Choisissez un brise-glace installé pour {amount} pions de force −1.",
  counterStrengthPenalty: "pions de force −1",
  tooltipStrengthPenalty:
    "Chaque pion réduit la force de ce brise-glace de 1. Ce n’est pas un pion Virus ; il persiste jusqu’à ce que le brise-glace quitte le jeu.",
  choicePromptGenericBidAmount: "Choisir un montant",
  choicePromptClassicRunnerBidWithoutBaseLink:
    "Aucune carte de liaison de base adaptée n’a été choisie pour cette traque. En Classic, il faut sa capacité de liaison pour dépenser des crédits : vous ne pouvez donc miser que 0 crédit ici.",
  choicePromptGenericSelectOption: "Choisir une option",
  choicePromptGenericConfirm: "Confirmer la décision",
  choicePromptRunnerDrawTaxRez: "Activer {card} juste avant de piocher ?",
  choicePromptAccessAbility: "Résoudre la capacité d'accès",
  choicePromptAccessDamageQuantity: "Choisir les dégâts cérébraux à payer",
  choiceAccessDamageQuantity: "{cost} {credits} pour {amount} dégâts cérébraux",
  choicePromptAardvarkRez: "Activer {card} et effacer {target} ?",
  choicePromptAdvancementMove: "Déplacer des pions Avancement",
  choicePromptAdvancementPlacement: "Placer des pions Avancement",
  choicePromptBlackIceOrBadPublicity:
    "Désactiver la glace noire ou recevoir 2 points de mauvaise publicité ?",
  choicePromptCorpEconomyCreditChoice:
    "Prendre 1 crédit ou placer 2 crédits sur une carte économique ?",
  choicePromptCorpStartRez: "Activer une carte au début du tour ?",
  choicePromptCorpScoredIceInstall:
    "Vous pouvez installer une GLACE depuis le QG.",
  choiceDeclineScoredIceInstall: "Ne pas installer de GLACE",
  choicePromptCorpScoreBuild:
    "Choisir : piocher ou installer une carte non-projet du QG au coût normal, sans action supplémentaire.",
  choicePromptCorpHqUpgradeFirst:
    "Installez une extension du QG au coût normal, sans action supplémentaire. Cela fixe le fort pour cette activation.",
  choicePromptCorpHqUpgradeNext:
    "Vous pouvez installer une autre extension du QG dans le même fort au coût normal. Puis piochez 1 carte.",
  actionTrashSourceAndDraw: "Effacer cette carte : piocher {amount} cartes",
  choiceDrawCards: "Piocher {amount} cartes",
  choiceDrawAmount: "Piocher {amount} {cards}",
  choiceInstallTurnIceReserve:
    "Installer {card} à {server}, GLACE {position} (la plus extérieure), pour {credits} crédits ; rez séparé",
  choicePromptIceReservePrepare:
    "Mettre de côté jusqu’à {amount} glaces des Archives, face visible, comme pièces de rechange inactives ?",
  choicePromptIceReservePrepareHqOrArchives:
    "Mettre de côté jusqu’à {amount} glaces au total du QG et/ou des Archives, face visible, comme pièces de rechange inactives ?",
  choicePromptIceReserveTurn:
    "Installer une pièce de rechange au début de votre tour ? Le rez reste séparé.",
  actionPrepareIceReserve:
    "Mettre {card} des Archives de côté comme pièce de rechange",
  choiceInstallIceReserve:
    "Installer {card} à {server}, GLACE 1 (la plus intérieure), pour {credits} crédits ; activation séparée",
  choicePromptIceReserve:
    "Installer la pièce de rechange en position la plus intérieure avant l’accès ? Le Runner s’en approche ; l’activation reste un paiement séparé.",
  choiceLockSparePart: "Bloquer {card} pour ce run",
  choicePromptSparePartLock: "Quelle pièce bloquer pour ce run ?",
  actionPrepareIceReserveHq: "Stocker {card} du QG comme pièce de rechange",
  choiceDeclineIceReservePrepare: "Ne stocker aucune pièce de rechange",
  choicePromptIceReservePrepareEmpty: "Aucune glace du QG ni des Archives ne peut être stockée.",
  actionMaintainWithReserve:
    "{base} pour {credits} crédits avec 1 marqueur d’avancement de {reserve} sur {server}",
  choiceTerritoryUpkeep: "Payer l’entretien ou effacer le territoire",
  choiceCyberneticHardwareTrash:
    "Choisir jusqu’à {count} cartes de matériel cybernétique à effacer",
  choiceScoredRunStartTagToll:
    "Payer {credits} crédits ou terminer le piratage",
  choiceScoredRunStartTagTollPay: "Payer {credits} crédits",
  choiceScoredRunStartTagTollEnd: "Terminer le piratage",
  choiceTerritoryHardwareSearch:
    "Cherchez du matériel dans la pile, puis révélez-le.",
  choiceTerritoryResourceSearch:
    "Cherchez une ressource dans la pile, puis révélez-la.",
  choiceTerritoryPay: "Payer {cost} crédits",
  choiceTerritoryTrash: "Effacer le territoire",
  choicePromptHardwareSearch:
    "Chercher dans la pile du matériel coûtant au maximum {amount} crédits ?",
  choicePromptHardwareInstall: "Quel matériel installer gratuitement ?",
  choiceSearchHardware: "Fouiller la pile",
  choiceShuffleWithoutInstall: "Mélanger sans installer",
  choiceInstallFreeHardware: "Installer {card} gratuitement",
  choicePromptCorpDraw: "Piocher après la maintenance ?",
  choiceCorpDraw: "Piocher 1 carte",
  choicePromptRemoveWear: "Retirer de l’usure d’une glace de ce fort ?",
  choiceRemoveWear: "Retirer 1 marqueur d’usure de {target}",
  choiceSalvageSparePart: "Récupérer {card}",
  choicePromptCorpStartOverloadAdvance: "Surcharger pour avancer une carte ?",
  choiceCorpStartOverloadAdvance:
    "Renoncer à une action et payer {credits} crédits : placer {amount} pions avancement sur {card} ({server}, position {position})",
  choicePromptRunnerStartInstallOverload:
    "Surcharger pour obtenir une action supplémentaire ?",
  choiceOverloadForAction: "Surcharger pour une action",
  choicePromptSparePartSalvage:
    "Récupérer une pièce de rechange face visible ?",
  choiceReturnSparePart: "Placer {card} face visible dans les Archives",
  choicePromptSparePartReturn:
    "Placer une pièce de rechange face visible de ce fort dans les Archives ?",
  choicePromptTrashedProgramReserve:
    "Récupérer un programme détruit comme pièce de rechange ?",
  choiceDeclineTrashedProgramReserve: "Ne pas récupérer de programme",
  choicePrepareProgramReserve: "Mettre {card} de côté comme pièce de rechange",
  choicePromptProgramReserve:
    "Préparer un programme de votre pile de défausse pour une installation lors d’un prochain tour ?",
  choicePromptDrawAmount: "Combien de cartes voulez-vous piocher ?",
  choiceReplaceRootPosition: " (remplacer la carte à la position {position})",
  choiceInstallIcePosition: " (position GLACE {position}, depuis l’intérieur)",
  choicePromptCorpArchivesRootRez:
    "Activer la carte qui vient d'être installée à son coût normal ?",
  choicePromptCorpIceRezPayment:
    "Payer l'activation de la glace : choisir les réserves et les montants ; payer le reste avec les crédits ordinaires.",
  choicePromptSuccessfulRunCreditReplacement:
    "Renoncer à tous les accès en échange de crédits ?",
  choiceInstallCardAtServerForCredits:
    "Installer {card} sur {server} pour {amount} {credits}",
  choicePromptTagsForCredits:
    "Prendre des tags pour gagner des crédits s’ils sont reçus ? Les accès continuent normalement.",
  choiceTakeTagsForCredits:
    "Prendre {tags} {tagNoun} ; gagner {credits} {creditNoun} après réception",
  choiceAccessNormally: "Effectuer les accès normaux",
  choiceGainCreditsInsteadOfAccess:
    "Renoncer à tous les accès et gagner {amount} {credits}",
  choicePromptCounterPrevention: "Éviter le pion Virus ?",
  choicePromptCrashDraw: "{card} : choisir la carte piochée",
  choicePromptCreditLossSpend:
    "Combien de crédits voulez-vous payer ? La Corpo en perd autant.",
  choicePromptDamagePrevention: "Choisir la prévention des dégâts",
  choicePromptTrashPrevention: "Choisir la prévention de destruction",
  choicePromptTrashPreventionTargets:
    "Choisir les cartes installées menacées à protéger",
  choiceProtectWithOverload:
    "{card} : payer {credits} {creditUnit} et surcharger pour protéger un autre programme menacé",
  choicePromptDamageReplacement: "Choisir le remplacement des dégâts",
  choicePromptDelayedSuccess: "{card} : Utiliser une glace du QG ?",
  choicePromptExposeFort: "Choisir un serveur distant à exposer",
  choicePromptExposePrevention: "Empêcher l'exposition ?",
  choicePromptExtraDraw: "Piocher une carte supplémentaire ?",
  choicePromptEncounterProfileCopy: "Copier le profil d’une glace rezzée",
  choiceEncounterProfileDecline: "Ne pas copier de profil",
  choiceEncounterProfileCopy:
    "{card} : copier son profil de force {strength} pour {cost} crédits",
  choicePromptEncounterCopy: "Choisir la glace à copier pour cette rencontre",
  choiceEncounterCopy: "{card} · force {strength} · {cost} crédits",
  choiceEncounterCopyDecline: "Conserver la force actuelle",
  badgeFranchise: "Franchise",
  tooltipFranchise:
    "Dépenser un marqueur de franchise pour ignorer la pioche obligatoire.",
  choicePromptFranchise:
    "Dépenser un marqueur de franchise pour ignorer la pioche obligatoire ?",
  choiceSkipMandatoryDraw:
    "Dépenser un marqueur · ignorer la pioche obligatoire",
  choiceKeepMandatoryDraw: "Effectuer la pioche obligatoire",
  choicePromptFreeRezIce: "{card} : activer une glace gratuitement",
  choicePromptGypsyReveal: "{card} : révéler R&D",
  choicePromptHiddenResourceAfterMeatDamage:
    "Utiliser une ressource cachée après les dégâts physiques ?",
  choicePromptIncubatorTransform: "{card} : choisir un pion Virus à doubler",
  choicePromptInvestmentFirmRedirect:
    "Combien des {amount} crédits rediriger vers {card} ?",
  choicePromptJackOutAfterRez: "Se déconnecter après l'activation ?",
  choicePromptPaidSourceReturn: "Renvoyer la source dans la main ?",
  choicePromptRunnerDepartureOrder: "Quel effet de sortie de jeu résoudre ensuite ?",
  choicePromptCorpMarkerOrder: "Quel pion résoudre ensuite au début du piratage ?",
  choiceCorpMarkerNet: "{card} · {amount} dégâts réseau · reste {count}",
  choiceCorpMarkerCore: "{card} · {amount} dégâts cérébraux · reste {count}",
  choicePromptPdcaDamageReplacement: "Utiliser {card} ?",
  choicePromptPlayfulAiSplit:
    "{card} : choisir comment répartir le résultat du dé",
  choicePromptRdCut: "Placer des cartes sous R&D avant l'accès",
  choicePromptResourceTrashForCredits:
    "Effacer une autre carte installée pour prendre 2 crédits ?",
  choicePromptReviewCard: "Examiner la carte",
  choicePromptReviewInstalledCorpCards: "Examiner les cartes Corpo installées",
  choicePromptRezOrTrashIce: "Activer ou effacer la glace sélectionnée ?",
  choicePromptRunBitSpend: "Annoncer la dépense de bits de piratage",
  choicePromptSatelliteMonitors: "Résoudre la série de dés de {card} ?",
  choicePromptSecurityPurgeTargets:
    "{card} : choisir les serveurs cibles des glaces révélées",
  choicePromptSetupMulligan: "Choisir quoi faire de la main de départ",
  choicePromptShuffleGrip:
    "{card} : Mélanger la main du Runner dans la pile et repiocher ?",
  choicePromptStartRunRedirect: "Rediriger le piratage ?",
  choicePromptTraceBaseLink:
    "Utiliser une carte de lien de base pour la traque ?",
  choicePromptTraceStartBoost:
    "Surcharger pour augmenter la force de base de cette traque avant les paiements ?",
  choiceKeepTraceSource: "Laisser active ; ne pas renforcer cette traque",
  choiceTraceBoost:
    "Surcharger {card} : +{amount} à la force de base de cette traque",
  choicePromptTraceStartReaction: "Réagir avant les deux mises de traque ?",
  choiceNormalMaintenanceDraw: "Piocher {amount} cartes",
  choiceNormalMaintenanceDecline: "Renoncer à la pioche",
  choicePromptRunTagReceiptRemoval:
    "Mettre cette ressource à la défausse et retirer 1 tag reçu ?",
  choiceRunTagReceiptRemoval: "Défausser et retirer 1 tag",
  choicePromptNormalMaintenanceIceWear:
    "Défausser cette ressource pour placer 2 marqueurs d’usure sur une glace activée ?",
  choiceNormalMaintenanceIceWear: "Placer 2 marqueurs d’usure sur {card}",
  actionLoadHostedReserve:
    "Placer {amount} crédits de la banque sur cette carte",
  choicePromptHostedWithdrawal:
    "Choisissez combien de crédits hébergés prendre dans votre réserve de crédits.",
  choiceHostedWithdrawal: "Prendre {amount} crédits dans votre réserve",
  choiceOptionalTraceStart: "Lancer une traque {amount}",
  choiceOptionalTraceDecline: "Renoncer à la traque",
  choicePromptOptionalTrace:
    "Vous pouvez lancer la traque. Les mises seront choisies ensuite.",
  choicePromptNormalAdvance:
    "Payer pour ajouter des marqueurs de développement sur la carte qui vient d’être développée ?",
  choiceNormalAdvancePay:
    "{card} · {server}, position {position} : marqueurs de développement supplémentaires : {amount} · payer {cost} {credits}",
  choiceNormalAdvanceDecline:
    "{card} · {server}, position {position} : renoncer aux marqueurs supplémentaires",
  choicePromptGripHardwareReveal:
    "Choisissez si vous souhaitez révéler un matériel de votre main.",
  choiceGripHardwareReveal: "Révéler {card}",
  choicePromptFreeMaintenance:
    "Choisissez si vous souhaitez réparer gratuitement une carte installée.",
  choiceFreeMaintenance: "Réparer {card} gratuitement",
  choicePromptOnPlayTags: "Choisissez combien de tags retirer gratuitement.",
  choiceRemoveTags: "Tags à retirer : {amount}",
  choiceKeepTags: "Ne retirer aucun tag",
  actionHardwareSalvage: "Défausser {discard} pour {reward} crédits",
  actionRepairCoreDamage: "Payer {cost} crédits pour retirer 1 dégât cérébral",
  actionRunnerDiscardPriceHq:
    "Défausser {discard} (coût imprimé : {price}) pour consulter le QG en privé",
  actionRunnerDiscardForBlackIce:
    "Défausser {discard} ({price}) pour effacer {target} (coût d’activation : {threshold})",
  actionRunnerDiscardForRoot:
    "Défausser {discard} ({price}) contre {target} (coût d’effacement {threshold})",
  actionPaidReturnRunnerResource:
    "Payer {amount} crédits pour renvoyer {target}",
  actionInspectRunnerGrip: "Regarder la main du Runner",
  actionTrashPublicUniqueResource: "Effacer la ressource installée {target}",
  actionRemoveRunnerHeapCard:
    "Retirer {target} de la partie depuis la défausse du Runner",
  amountPromptTrashRd:
    "Combien de cartes du dessus de R&D voulez-vous effacer face cachée ?",
  amountPromptIncome: "Gagnez {amount} {credits} par carte.",
  amountPromptDamage:
    "Combien de dégâts neuro irréductibles voulez-vous subir ?",
  amountPromptDamageIncome: "Gagnez {amount} {credits} par point de dégâts.",
  amountPromptPump:
    "Gagnez X en force et renoncez à vos X prochaines actions. Choisissez X.",
  amountPromptTags: "Combien de tags voulez-vous retirer ?",
  amountPromptWithdraw: "Combien de crédits voulez-vous retirer ?",
  amountPromptDeposit: "Combien de crédits voulez-vous déposer ?",
  amountPromptTurns:
    "Pendant combien de tours voulez-vous 1 action supplémentaire par tour ? Renoncez aux X prochains crédits gagnés.",
  amountPromptPartition:
    "Combien de pions Partition voulez-vous placer ? Chacun augmente le coût d’effacement de 1 crédit.",
  amountPromptHardware:
    "Combien de matériels hors implants cybernétiques voulez-vous effacer ?",
  amountPromptKludge:
    "Activer cette glace gratuitement et y placer combien de marqueurs Kludge ?",
  amountPromptRepair: "Combien de marqueurs de tension voulez-vous retirer ?",
  amountPromptRezStrength: "Avec quelle force voulez-vous activer la glace ?",
  amountPromptRezTrace:
    "Avec quelle force et quelle limite de traque voulez-vous activer la glace ?",
  amountPromptRezCounters:
    "Avec combien de pions Deus voulez-vous rezzer cette glace ?",
  amountPromptRezEnd:
    "Avec combien de routines « Mettre fin au piratage » voulez-vous activer la glace ?",
  actionTrashRdForIncome:
    "Effacer {count} {cards} de R&D face cachée (+{credits} crédits)",
  actionInstallIceInnermostWithOperation:
    "Installer {card} (carte {position} du QG) au plus près de {server}",
  choicePromptHardwareInstallBundle:
    "Installer du matériel de votre main sans action supplémentaire ou terminer.",
  choiceHardwareInstallBundleDiscount: "utiliser la remise unique",
  choicePromptRunnerRequiredGripInstall:
    "Installez un programme ou un matériel de votre main.",
  choicePromptRunnerInstallThenRunTarget:
    "Choisissez QG ou R&D comme cible du piratage.",
  choicePromptRunnerDrawInstall:
    "L’installation ne coûte aucune action supplémentaire. Vous payez le coût d’installation normal.",
  choicePromptNormalMaintenanceDraw:
    "Piocher {amount} cartes après la première maintenance normale de votre tour ?",
  choicePromptRunnerInstallationDraw:
    "Piocher {amount} cartes après la première réinstallation admissible de votre tour ?",
  choicePromptFirstDamageDraw:
    "Piocher {amount} cartes après les premiers dégâts subis ce tour-ci ?",
  choiceEncounterAugmentationAdd:
    "Ajouter la routine pour {amount} marqueur de tension",
  choiceEncounterAugmentationDecline: "Ne rien changer",
  choiceEncounterAugmentationAddHint:
    "Placez {amount} marqueur de tension sur cette glace (−1 en force par marqueur, force minimale 0). Pour cette rencontre uniquement, ajoutez avant ses autres routines : « Effacez 1 programme du Runner installé face visible de votre choix. » Choisissez le programme à la résolution de cette routine.",
  choiceEncounterAugmentationDeclineHint:
    "N’ajoutez ni routine ni marqueur de tension. Conservez les routines existantes.",
  choicePromptEncounterAugmentation:
    "Pour cette rencontre, ajouter avant les autres une routine qui efface un programme du Runner ?",
  runMatchingBreakerHint: "Brise-glace adapté : {cards}",
  runMatchingBreakersHint: "Brise-glace adaptés : {cards}",
  runNoBreakerActionHint:
    "Aucune action de brise-glace possible pour le moment.",
  choiceEncounterStrengthAdd:
    "Gagner +{strength} en force pour cette rencontre ; recevoir {amount} marqueur de tension à sa fin",
  choiceEncounterStrengthDecline: "Renoncer au bonus de force et à la tension",
  choicePromptEncounterStrength:
    "Donner +{strength} en force à cette glace pour cette rencontre et {amount} marqueur de tension à sa fin ?",
  choicePrintedNormalMode: "Mode normal",
  choicePrintedMaintenanceMode: "Mode Surcharge",
  choicePrintedRunnerLosesCredits: "Le Runner perd {amount} {credits}.",
  choicePrintedRunnerLosesActions:
    "Retirez au Runner jusqu’à {amount} {actions} de son tour en cours.",
  choicePrintedEndRunUnlessRunnerPays:
    "Terminez le piratage à moins que le Runner ne paie {amount} {credits}.",
  choicePrintedTraceTagsAndCreditLoss:
    "Traque {trace}. En cas de réussite, le Runner reçoit {tags} {tagNoun} et perd {amount} {credits}.",
  choicePrintedOverloadCost:
    "Coût : placez 1 pion Surcharge sur cet ICE (plus aucune routine active).",
  choicePrintedEndRun: "Terminer le piratage",
  choicePromptInstalledIceTrashProtection:
    "Réagir à la tentative de destruction de la glace ?",
  choiceInstalledIceTrashAllow: "Laisser détruire",
  choiceInstalledIceTrashRez:
    "Activer {source} ({location}, {credits}) : {target}",
  choiceInstalledIceTrashPrevent:
    "Empêcher la destruction de {target} avec {source} ({location}, {credits})",
  actionRecoverIceFromArchives: "Récupérer une glace des Archives",
  actionRunnerTitleRecall: "Rappeler {target} ({count})",
  actionRecoverUpgradeFromArchives: "Récupérer une extension des Archives",
  choiceTemporaryEncounterIce: "Glace rencontrée · {card}",
  choicePromptScoredAgendaHostOperations:
    "Héberger jusqu’à {amount} opérations du QG ou des Archives",
  choiceScoredAgendaHostOperation: "{card} ({location}, position {position})",
  choiceHostedCountertrace:
    "Jouer {card} depuis {host} (position {position}, {credits} crédits), traque {trace}",
  choicePromptPaidBreakCountertrace:
    "Réagir à l’activation payée du brise-glace ?",
  choicePaidBreakCountertracePlay:
    "Jouer {card} (position {position} du HQ, {credits} crédits), Trace {trace}",
  choicePromptPrintedSubroutineMode: "Sous-routine {number} · Choisir un mode",
  actionRootSupportInstall:
    "Effacer pour installer et rezzer un Sysop depuis le HQ",
  actionRootSupportMove:
    "Dérezzer et déplacer {card} (position {position}) de {from} vers {to}",
  choicePromptCriticalPath: "Choisir une carte de R&D et mélanger le reste.",
  choiceCriticalPathTake: "Ajouter {card} au HQ",
  actionCriticalPathClick:
    "Fouiller R&D : 1 action + 2 crédits ; aussi 1 point d’Agenda, une défausse aléatoire du HQ et une limite de main réduite de 1",
  actionCriticalPathCredits:
    "Fouiller R&D : 6 crédits ; aussi 1 point d’Agenda, une défausse aléatoire du HQ et une limite de main réduite de 1",
  choicePromptMulticompile:
    "Planifier jusqu’à cinq copies du HQ de même nom à installer et à rezzer.",
  choiceMulticompileCommit:
    "Confirmer l’installation et le rez ({count})",
  choiceMulticompileAdd:
    "{card} (HQ {position}) → {server} : {amount} {credits}",
  choicePromptRootSupportInstall:
    "Effacer cette carte pour installer et rezzer un Sysop depuis le HQ ?",
  choicePromptRootSupportRez: "Rezzer le Sysop déplacé ?",
  choiceRootSupportInstall:
    "{card} (HQ {position}) → {server} : installer et rezzer pour {amount} {credits}",
  choiceRootSupportRez: "Rezzer pour {amount} {credits}",
  choicePromptCorpPaidRunSubroutine: "Payer pour résoudre cette routine ?",
  choicePromptRunnerBadPublicity:
    "Réagir avant que la Corpo ne reçoive de la mauvaise publicité ?",
  choiceRunnerBadPublicityRez:
    "Rezzer {card} dans {server} pour {amount} {credits}",
  choiceRunnerBadPublicityPrevent:
    "Payer {amount} {credits} et effacer {sysop} pour prévenir la mauvaise publicité",
  choicePromptRunnerRandomFortOrJackOut:
    "Se déconnecter ou poursuivre sur un autre fort tiré au sort ?",
  choiceRandomOtherFort: "Poursuivre sur un autre fort tiré au sort",
  choicePromptPrintedSubroutinePayment:
    "Payer le coût choisi ou terminer le piratage",
  choiceContinueTrace: "Conserver la source ; poursuivre la traque normalement",
  choiceTraceLinkOverload:
    "{card} : surcharger pour +{amount} liaison pour cette traque",
  choiceFailTraceWithCard:
    "{card} : effacer pour terminer la traque par un échec",
  choicePromptTraceCorpPayment:
    "Choisir les sources de paiement pour l'enchère de traque",
  choicePromptTraceLinkPayment:
    "Combien de crédits de {card} voulez-vous dépenser pour augmenter votre liaison ?",
  choicePromptTracePostBidLink:
    "Utiliser une capacité de lien après l'enchère ?",
  choicePromptTraceSuccessCancel: "Annuler l'effet de la traque réussie ?",
  choicePromptCorpIceRedistributionSelect: "Choisissez jusqu’à quatre de vos GLACES installées, dans l’ordre souhaité.",
  choicePromptCorpIceRedistributionPlace: "Choisissez le fort et la position de {card}. La position 1 est la plus proche du fort. À partir de la position choisie, les GLACES se décalent d’un cran vers l’extérieur.",
  iceRedistributionWaiting: "GLACES à placer",
  choicePromptCorpIceRedistributionRez: "Vous pouvez activer l’une des GLACES déplacées avec une remise.",
  choiceCorpIceRedistributionPlace: "{server} : position {position}",
  choicePromptCorpArchivesIceHostRez: "Choisissez jusqu’à quatre GLACES des Archives pour les héberger face visible.",
  choicePromptCorpHostedIceTrashProgram: "Retirez une GLACE hébergée de la partie pour effacer un programme du Runner, ou refusez.",
  choiceCorpHostedIceTrashProgram: "Retirer {hosted} pour effacer {target}",
  choicePromptCorpStartIceConvoy: "Déplacer cette GLACE vers un autre fort, seule ou avec la GLACE juste derrière ?",
  choiceCorpIceConvoySolo: "{server} : déplacer cette GLACE seule (+{amount} usure)",
  choiceCorpIceConvoyPair: "{server} : déplacer les deux GLACES (+{amount} usure)",
  choicePromptFirstOutermostRewind:
    "Reprenez le piratage devant la GLACE la plus extérieure ou déconnectez-vous.",
  choicePromptVacuumLink:
    "{card} : continuer le piratage depuis la glace désignée ou se déconnecter ?",
  choicePayOneCredit: "Payer 1 crédit",
  choiceTakeOneTag: "Prendre 1 tag",
  choiceRezCardForCredits: "Rezzer {card} pour {amount} {credits}",
  choiceAccessRemoveMarker: "Retirer 1 marqueur d’avancement",
  choiceAccessRemoveMarkers: "Retirer {count} marqueurs d’avancement",
  choicePayCredits: "Payer {amount} {credits}",
  choiceUseAbility: "Utiliser la capacité",
  choiceUseAbilityAndTrashSource: "Utiliser la capacité et effacer la source",
  choiceUseAbilityAndTapSource: "Utiliser la capacité et engager la source",
  choiceDrawAdditionalCard: "Piocher une carte supplémentaire",
  choiceDoNotReplace: "Ne pas remplacer",
  choiceReplaceDamage: "Remplacer {amount} dégâts",
  choiceDoNotRedirectCredits: "Ne pas rediriger de crédits",
  choiceRedirectCredits:
    "Rediriger {amount} et placer {total} crédits sur chaque exemplaire de {card}",
  choiceDerezCard: "Désactiver {card}",
  choiceTakeBadPublicity: "Recevoir {amount} points de mauvaise publicité",
  choiceUseHiddenResource:
    "{card} : la Corpo défausse {amount} {cards} de son QG",
  choiceTakeOneCredit: "Prendre 1 crédit",
  choicePlaceCreditsOnEconomyCard:
    "Placer 2 crédits sur la carte économique {number}",
  choicePreventExposeWithCard: "{card} : empêcher l'exposition",
  choiceRezCard: "Activer {card}",
  choiceRunStartOverload:
    "Surcharger {server} ICE {position} · {card} : les {count} autres glaces gagnent +{amount} en force pour ce piratage",
  choiceFinishRunStart: "Terminer la fenêtre de début du piratage",
  choicePromptRunStartEffects: "Choisir un effet au début du piratage.",
  choiceRunStartIceSwap:
    "{source} (racine {sourcePosition}) : Échanger {first} ↔ {second} ({amount} crédits)",
  choiceDoNotRedirectRun: "Ne pas rediriger le piratage",
  choiceRedirectRunWithCard: "{card} : rediriger le piratage",
  choiceReorderIceWithCard: "{card} : réorganiser les glaces",
  choiceTakeCreditsSetAsideDice:
    "Prendre {creditsTaken} {credits} ; mettre de côté {dice} {diceLabel}",
  choiceTrashCard: "Effacer {card}",
  choiceLeaveInHeap: "Laisser dans le Tas",
  choicePayOneReturnToGrip: "Payer 1 crédit et reprendre dans la main",
  choiceReceiveVirusCounter: "Recevoir le pion Virus",
  choicePayOneWithCard: "{card} : payer 1 crédit",
  choiceDoNotRez: "Ne pas activer",
  choiceResolveDiceSeries: "Résoudre la série de dés",
  choiceContinueFromDesignatedIce:
    "Continuer le piratage depuis la glace désignée",
  choiceJackOutWithCost: "Se déconnecter ({amount} {credits})",
  choiceContinueBeforeOutermostIce: "Reprendre le piratage devant la GLACE la plus extérieure",
  choiceJackOut: "Se déconnecter",
  choiceShuffleRunnerGrip: "Mélanger la main du Runner et repiocher",
  choiceSelectIce: "Choisir {card}",
  choiceCutCards: "Placer {amount} {cards} sous R&D",
  choiceUseBaseLinkCard: "{card} : utiliser un lien de base de {amount}",
  choiceUsePostBidLinkCard: "{card} : +{amount} lien",
  choiceCancelTraceWithCard: "{card} : annuler l'effet de la traque",
  choiceDoNotCancelTrace: "Ne pas annuler l'effet de la traque",
  choiceDoNotUseBaseLink: "Ne pas utiliser de carte de lien de base",
  choiceDoNotUsePostBidLink:
    "Ne pas utiliser de capacité de lien après l'enchère",
  choiceNoAdvancementCounters: "Ne pas déplacer de pions Avancement",
  choiceMoveAdvancementCounters:
    "Déplacer {amount} pions Avancement de {source} vers {target}",
  choicePlaceAdvancementCounters:
    "Placer {amount} pions Avancement sur {target}",
  choicePlaceAdvancementCountersSplit:
    "Placer {firstAmount} sur {firstTarget} et {secondAmount} sur {secondTarget}",
  choicePreventDamageWithCard: "{card} : prévenir {amount} dégâts",
  choicePreventTagsWithCard: "{card} : éviter {amount} {tags}",
  choicePreventTrashWithCard:
    "{card} : empêcher {amount} effet(s) d’effacement",
  choiceIncreaseDamageWithCard: "{card} : augmenter les dégâts de {amount}",
  choiceDoNotPrevent: "Ne pas prévenir",
  choicePromptTagShield:
    "La Corpo peut contourner {card}. Chaque tag non évité est payé séparément.",
  choiceTagShieldPass: "Éviter tous les tags (0 crédit)",
  choiceTagShieldPay:
    "Payer {credits} {creditUnit} : laisser passer {amount} {tags}",
  choiceConnectionNetDamagePrevention:
    "Engager {source} et détruire {target} (ressource {position}) : prévenir {amount} dégâts réseau",
  actionSwitchHostedDeck: "Changer de deck hébergé",
  actionInstallDeckInHost: "Installer un deck dans {host}",
  choicePromptDeckHostSwitch:
    "{card} : installez un deck de votre main ou retournez un deck en réserve face visible.",
  choiceRestoreHostedDeck: "Retourner {target} face visible (gratuit)",
  choiceInstallHostedDeck: "Installer {target} ({credits} {creditUnit})",
  choiceInstallHostedDeckWithPoints:
    "Installer {target} ({credits} {creditUnit} et {points} point de projet)",
  choiceAllowMeatDamage:
    "Payer {creditsAmount} {credits} : laisser passer {damageAmount} dégâts physiques",
  choiceUseCard: "Utiliser {card}",
  choiceRunBitAmount: "Dépenser {amount} bits de piratage",
  choiceReplaceNoDamage: "Ne remplacer aucun dégât",
  choiceUsePdcaCounters: "Remplacer {amount} dégâts par des pions PDCA",
  choicePutCardOnTop: "Placer {card} au-dessus de la Pile",
  choiceRevealFirstRdCard: "Révéler la première carte de R&D",
  choiceRevealNextRdCard: "Révéler la carte suivante de R&D",
  choiceAgendaToHqAndShuffle: "Ajouter l'agenda au QG et mélanger R&D",
  choiceShuffleAndFinish: "Mélanger R&D et terminer l'effet",
  choiceFinishEffect: "Terminer l'effet",
  choiceDoubleVirusCounterOnCard: "{card} ({amount})",
  choiceDoubleServerCounter: "{counter} sur {server} ({amount})",
  choiceSharedCounter: "{counter} ({amount})",
  choiceEnforceSpendCapWithCard: "{card} : imposer la déclaration de dépense",
  choiceRezAndEnforceSpendCapWithCard:
    "Activer {card} et imposer la déclaration de dépense",
  choiceReceiveTag: "Prendre le tag",
  choiceAllowTrash: "Autoriser l’effacement",
  choiceDoNotIncrease: "Ne pas augmenter les dégâts",
  choiceAllowPrevention: "Laisser agir la prévention",
  choiceCancelPrevention: "Payer 1 point d'agenda et annuler la prévention",
  choiceSelectProtectedCards: "{card} : choisir les cartes à protéger",
  choicePlayCard: "Jouer {card}",
  choiceTriggerCard: "Déclencher {card}",
  choiceReplaceDamageWithTags: "Remplacer les dégâts par {amount} {tags}",
  choiceRezCardWithX: "Activer {card} avec X={amount}",
  choiceRezCardWithEtr:
    "Activer {card} avec {amount} routines de fin de piratage",
  choiceRezCardAsSubtype: "Activer {card} en tant que {subtypes}",
  choiceSelectFieldCard: "Choisir une carte sur le terrain",
  choiceSelectFieldCards: "Choisir des cartes sur le terrain",
  choiceClearSelection: "Effacer la sélection",
  runCurrentEncounter: "Actuellement : rencontre avec {ice}",
  runCurrentApproach: "Actuellement : approche de {ice}",
  runCurrentBeforeIce: "Actuellement : devant {ice}",
  nounCreditOne: "crédit",
  nounCreditOther: "crédits",
  nounAgendaPointOne: "point de projet",
  nounAgendaPointOther: "points de projet",
  nounActionOne: "action",
  nounActionOther: "actions",
  nounCardOne: "carte",
  nounCardOther: "cartes",
  nounTagOne: "tag",
  nounTagOther: "tags",
};

export const ACTION_PRESENTATION_SCOPE = {
  actionLabels: [
    "actionGroupLabel",
    "actionButtonLabel",
    "contextualCardActionLabel",
    "runAwareActionButtonLabel",
    "runWindowActionButtonLabel",
  ],
  tooltips: [
    "counterDisplayTooltipText",
    "serverStatusTooltip",
    "iceModifierBadgesForServer",
    "printedSubroutineModeOptionPresentation",
  ],
  adjacentPresentation: [
    "actionContextTitle",
    "runPositionStatusLabel",
    "runWindowStatusLabel",
    "breachProgressLabel",
    "fieldCardChoiceInfo",
    "runnerProgramInstallTrashChoiceInfo",
  ],
} as const;

const ACTION_PRESENTATION_CATALOG: Record<
  AppLocale,
  Record<ActionPresentationMessageKey, string>
> = {
  de: DE_ACTION_PRESENTATION_MESSAGES,
  en: EN_ACTION_PRESENTATION_MESSAGES,
  fr: FR_ACTION_PRESENTATION_MESSAGES,
};

export function normalizeActionPresentationLocale(value: unknown): AppLocale {
  return isAppLocale(value) ? value : DEFAULT_ACTION_PRESENTATION_LOCALE;
}

export function actionPresentationText(
  locale: unknown,
  key: ActionPresentationMessageKey,
  values: Readonly<Record<string, string | number>> = {},
): string {
  const normalizedLocale = normalizeActionPresentationLocale(locale);
  const template =
    ACTION_PRESENTATION_CATALOG[normalizedLocale][key] ??
    EN_ACTION_PRESENTATION_MESSAGES[key];
  return template.replace(/\{([A-Za-z][A-Za-z0-9]*)\}/g, (_, name: string) => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(
        `Missing action-presentation value "${name}" for message "${key}".`,
      );
    }
    return String(value);
  });
}

export function actionPresentationNoun(
  locale: unknown,
  noun: "credit" | "action" | "card" | "tag" | "agendaPoint",
  count: number,
): string {
  const suffix = count === 1 ? "One" : "Other";
  const key = `noun${noun[0]!.toUpperCase()}${noun.slice(1)}${suffix}` as
    | "nounCreditOne"
    | "nounCreditOther"
    | "nounAgendaPointOne"
    | "nounAgendaPointOther"
    | "nounActionOne"
    | "nounActionOther"
    | "nounCardOne"
    | "nounCardOther"
    | "nounTagOne"
    | "nounTagOther";
  return actionPresentationText(locale, key);
}
