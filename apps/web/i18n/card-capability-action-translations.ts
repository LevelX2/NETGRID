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
  1214: "Einen Run auf das Archiv durchführen, um einen Dienstmarker zu platzieren",
  1218: "Alle gelagerten Credits nehmen",
  1219: "Am Zugende für 2 Credits zwei Runs in Folge durchführen",
  1220: "Runs auf drei verschiedene Forts durchführen",
  1221: "Trashen, um sämtlichen Fleischschaden zu verhindern",
  1223: "Diese Karte trashen, um Fleischschaden zu verhindern",
  1224: "Ressource trashen und zusätzliche Aktion für ein Neben-Datenfort erhalten",
  1225: "Alle HQ-Karten privat ansehen",
  1226: "Bei einem Tag am Zugende diese Karte trashen (nicht verhinderbar)",
  1227: "HQ-/F&E-Run vorbereiten oder Hand neu ziehen",
  1228: "Hardware für eine Run-Aktion trashen",
  1237: "1 HQ-Karte abwerfen, 2 Credits erhalten, dann 1 Karte ziehen",
  1241: "Wirf 1 ICE aus HQ ab, um 3 Credits zu erhalten",
  1243: "Offene Runner-Ressource trashen oder die Runnerhand ansehen",
  1250: "Zu Zugbeginn aus der Hand installieren",
  1253: "Jormungand: Allen Verschleiß reparieren",
  1263: "Getrashtes Programm ablegen",
  1146: "Zum Passieren würfeln oder Stärke erhöhen",
  1147: "Subroutine verhindern",
  1148: "Roberto trashen",
  1141: "Programm mit Softwaremarker trashen",
  1143: "In diesem Fort installieren und würfeln",
  1134: "Drei Karten installieren",
  1135: "Runner einen Virus-Counter wählen lassen",
  1182: "Dem getaggten Runner 1 Tag geben",
  1181: "Eine verborgene Ressource exponieren",
  1187: "Drei Aktionen in Folge zum Installieren von Programmen erhalten",
  1185: "Für den Basis-Link würfeln",
  1176: "An ein Fort mit einer gerezzten Wall verschieben",
  1156: "Eine installierte Ressource trashen und das ICE passieren",
  1168: "Passiertes ICE zu Code Gate ändern",
  1172: "Ein Schlüsselwort eines gerezzten ICE wählen",
  1162: "Hardware-Zusatzaktion kaufen",
  1123: "Run mit −1 Stärke für jedes ICE, dem du begegnest",
  1124: "Run mit Grundstärke 0 für den gewählten ICE-Typ",
  1125: "Alle Tags entfernen",
  1126: "Einen Tag entfernen",
  1121: "Ablage mischen",
  1122: "Stack mischen und oberste Karte ansehen",
  1120: "Geschützten Run starten",
  1115: "Nicht stehlbare Agenda trashen",
  1103: "Hardware im Stack suchen",
  1105: "Ziehe drei Karten",
  1102: "Ressource im Stack suchen",
  4: "Run beenden",
  8: "Als Agenda werten",
  36: "ICE-Stärke verdoppeln",
  37: "ICE-Stärke verdoppeln",
  63: "Trashen",
  65: "HQ ansehen",
  69: "Oberste drei F&E-Karten ansehen",
  71: "Credits einlagern",
  72: "Credits entnehmen",
  102: "Run beenden",
  103: "2 Netzwerkschaden verursachen",
  104: "X für den Rez wählen",
  115: "Run-Ende-Subroutine hinzufügen",
  129: "Run-Ende-Subroutine hinzufügen",
  164: "2 Run-Credits nehmen",
  165: "Entwicklungsmarker für 3 Installations- oder Rez-Credits ausgeben",
  167: "Während des Trace rezzen",
  168: "Entwicklungsmarker für 5 temporäre Credits ausgeben",
  170: "Subroutine kopieren",
  171: "Subroutine kopieren",
  173: "Karte ziehen",
  176: "Entwicklungsmarker in Run-Credits umwandeln",
  180: "Gerezztes ICE trashen und 4 Credits erhalten",
  185: "Sentry-Subroutine brechen",
  186: "+1 Stärke",
  187: "ICE auswählen",
  205: "Subroutine des gewählten ICE-Typs brechen",
  206: "ICE-Typ ändern",
  207: "+1 Stärke",
  208: "ICE-Typ wählen",
  218: "Socket-Counter in einen Pipe-Counter umwandeln",
  249: "Programm aus dem Stack installieren",
  250: "Wirkung eines erfolgreichen Traces aufheben",
  251: "Basis-Link 2 nutzen",
  252: "+1 Link",
  255: "4 Credits erhalten",
  259: "Basis-Link 5 nutzen",
  260: "+1 Link",
  263: "Auf zwei weitere HQ-Karten zugreifen",
  264: "11 Credits erhalten",
  267: "Auf zwei weitere F&E-Karten zugreifen",
  268: "Basis-Link 4 nutzen",
  269: "+1 Link",
  270: "AP-ICE passieren",
  271: "3 Credits auflegen",
  272: "6 Credits erhalten",
  273: "2 Credits erhalten",
  275: "+3 Link",
  278: "Basis-Link 1 nutzen",
  279: "+1 Link",
  280: "Basis-Link 3 nutzen",
  281: "+1 Link",
  333: "Installierte Korp-Karte exponieren",
  334: "Die obersten fünf Stack-Karten zeigen",
  336: "2 Credits nehmen",
  341: "Run auf F&E",
  352: "Installierte Korp-Karte exponieren",
  353: "Programm aus dem Stack installieren",
  357: "Run auf das Archiv",
  358: "+2 Link",
  421: "Zwei Karten ziehen",
  423: "Oberstes gesichertes Programm auf die Hand nehmen",
  428: "Run auf das Archiv",
  430: "Basis-Link 9 nutzen",
  431: "Basis-Link 4 nutzen",
  432: "+1 Link",
  433: "Basis-Link 1 nutzen",
  434: "+1 Link",
  435: "Oberste fünf Karten nach Programmen durchsuchen",
  436: "Basis-Link 2 nutzen",
  437: "+1 Link",
  438: "Basis-Link 2 nutzen",
  439: "+1 Link",
  440: "3 Credits hinterlegen",
  441: "Alle hinterlegten Credits nehmen",
  445: "Bis zu drei Tags entfernen",
  450: "Oberste Karte der Ablage auf die Hand nehmen",
  454: "Trashen",
  455: "Oberste vier Karten nach Preps und Ressourcen durchsuchen",
  456: "Einen Tag entfernen",
  461: "Installierte Karte aufdecken",
  462: "Oberste fünf Karten nach Hardware durchsuchen",
  464: "Stack nach einem Programm durchsuchen",
  465: "Bis zu 2 gehostete Credits nehmen",
  466: "1 Credit erhalten und eine Karte ziehen",
  468: "+1 Link",
  469: "Basis-Link 4 nutzen",
  470: "+1 Link",
  472: "Oberste F&E-Karte ansehen",
  473: "Trauma-Counter hinzufügen",
  481: "Konzernbonus: Bonusmarker für 1 Aktion ausgeben",
  483: "Konzernputsch: bis zu 3 Credits nehmen",
  487: "HQ-Karten in einem neuen Datenfort installieren",
  488: "Stärkung der Belegschaft: 2 Karten ziehen",
  493: "Meeresarkologie: 3 Credits erhalten",
  494: "Netwatch-Einsatzzentrale: Trace 2 starten",
  495: "Solo-Einsatzteam: 1 Fleischschaden verursachen",
  496: "Politischer Putsch: bis zu 3 Credits nehmen",
  497: "Politischer Umsturz: 3 Credits erhalten",
  499: "Private Cybernet-Polizei: Trace 5 starten",
  503: "Einsatzgruppe Kali: 2 Fleischschaden verursachen",
  635: "Bis zu 2 Credits nehmen",
  636: "Trace 5 starten",
  637: "Zwei Entwicklungsmarker legen",
  641: "3 Credits auf die Karte legen",
  642: "Alle Credits nehmen",
  644: "Zwei Karten ziehen",
  645: "Zwei Karten ziehen",
  649: "Credits erhalten und trashen",
  655: "Entwicklungsmarker für eine Aktion ausgeben",
  657: "Bis zu 3 Credits nehmen",
  660: "1 Fleischschaden verursachen",
  661: "6 Credits nehmen",
  662: "3 Credits auf die Karte legen",
  665: "Entwicklungsmarker für 1 Credit ausgeben",
  666: "Entwicklungsmarker verschieben",
  731: "Lastregler: +4 Stärke für diese Begegnung",
  742: "Ziehe 2 Karten",
  751: "Aufspürversuch endgültig erfolglos beenden",
  753: "Offenen Datenknoten oder offenes Upgrade aus dem Archiv installieren",
  758: "Programm vor der Begegnung installieren",
  759: "Erhalte 2 Credits",
  760: "Erhalte 4 Credits und beginne einen Run",
  765: "Installiertes Programm gegen Handprogramm austauschen",
  771: "Programm ohne ICE-Brecher suchen",
  772: "Offenes Programm aus der Ablage installieren",
  778: "Bruchlinie: −2 ICE-Stärke für diese Begegnung",
  781: "Ungerezztes ICE exposen",
  782: "Bis zu zwei ICE beim Runstart exposen",
  783: "Run mit ICE-Stärkereduktion",
  784: "Run auf HQ oder F&E für Zugriff oder Credits",
  785: "Run auf HQ oder F&E mit einem Zusatzzugriff",
  786: "Ziehe 2, dann wirf 1 ab",
  788: "Lege eine offene Nichtagenda aus dem Archiv unter F&E",
  792: "Überlastung von zwei anderen Karten entfernen",
  798: "Helix R-4: Erhalte 3 Credits",
  801: "Oberste F&E-Karten ordnen, dann 1 ziehen",
  803: "Run auf F&E und vor Zugriffen die obersten 3 Karten ordnen",
  804: "Narkose: Das gerade passierte ICE derezzen",
  806: "Lastregler: allen Verschleiß eines örtlichen ICE entfernen",
  807: "Gerezztes ICE von einem anderen Fort verschieben",
  811: "Installierte Runner-Ressource trashen",
  813: "Ziehe 3 Karten",
  817: "Run auf HQ oder F&E mit bedingten Zusatzzugriffen",
  824: "Auf alle Zugriffe verzichten und HQ ansehen",
  827: "Überlastung: Run auf HQ oder F&E mit zwei Zusatzzugriffen",
  833: "ICE reparieren",
  835: "Upgrades installieren, dann 1 Karte ziehen",
  836: "ICE reparieren",
  837: "Zwei gerezzte ICE vertauschen",
  846: "2 Verschleißmarker auf das gerade passierte ICE legen",
  847: "Programm austauschen",
  851: "Überlastung: 2 Entwicklungsmarker legen",
  868: "1 Entwicklungsmarker für 2 Karten ausgeben",
  871: "Link um 1 erhöhen",
  872: "Basis-Link 2 verwenden",
  873: "Diese Karte trashen, um 2 Karten zu ziehen",
  877: "Erhalte 2 Credits",
  878: "Überlastung für +3 Basisstärke beim Aufspürversuch",
  882: "Creditreserve auffüllen",
  884: "Eine Karte trashen und einen Entwicklungsmarker legen",
  885: "Ziehe 3 Karten",
  899: "Ziehe 3 Karten",
  920: "Credits nehmen",
  933: "ICE vermessen",
  941: "2 Karten ziehen, 1 Karte abwerfen und 1 Credit erhalten",
  942: "3 Karten ziehen, 2 abwerfen; bei abgeworfenem ICE 1 Credit erhalten",
  960: "Basislink 1 nutzen",
  961: "+1 Link",
  1042: "Einen Virus-Counter entfernen",
  1044: "Lege einen +1-Stärkemarker",
  1045: "Entferne einen RIP-Marker",
  1078: "Mit Tarnung passieren oder verstärken",
  1079: "+1 Stärke",
  1080: "Programm trashen und alle Subroutinen brechen",
  1081: "+1 Stärke",
  1082: "Tarnkarte opfern und aktuelles ICE trashen",
  1088: "Dasselbe Programm kostenlos neu installieren, danach einen Tag erhalten",
} as const satisfies CardCapabilityActionTranslationCatalog;

const EN_CARD_CAPABILITY_ACTION_TRANSLATIONS = {
  1214: "Run on Archives to place a service counter",
  1218: "Take all stored credits",
  1219: "Pay 2 credits for two consecutive runs at the end of your turn",
  1220: "Run on three different forts",
  1221: "Trash to prevent all meat damage",
  1223: "Trash Jayne to prevent meat damage",
  1224: "Trash a resource to gain a run action for a subsidiary data fort",
  1225: "Look privately at all cards in HQ",
  1226: "Trash Lars permanently while tagged",
  1227: "Prepare an HQ or R&D run, or redraw your hand",
  1228: "Trash hardware to gain a run action",
  1237: "Discard 1 from HQ, gain 2 credits, then draw 1 card",
  1241: "Discard 1 piece of ice from HQ to gain 3 credits",
  1243: "Trash an open Runner resource or look at their grip",
  1250: "Install from hand at the start of your turn",
  1253: "Jormungand: Repair all wear",
  1263: "Store a trashed program",
  1146: "Roll to pass the ice, or boost strength",
  1147: "Prevent a subroutine",
  1148: "Trash Roberto",
  1141: "Trash a program with a software counter",
  1143: "Install in this fort and roll",
  1134: "Install three cards",
  1135: "Have the Runner choose a virus counter",
  1182: "Give the tagged Runner 1 tag",
  1181: "Expose a hidden resource",
  1187: "Gain three consecutive program installation actions",
  1185: "Roll a die for Base Link",
  1176: "Move Gargoyle to a fort with a rezzed Wall",
  1156: "Trash a resource to pass the ICE",
  1168: "Convert the passed ICE to Code Gate",
  1172: "Choose a keyword on rezzed ICE",
  1162: "Buy hardware install action",
  1123: "Run with encountered ICE at −1 strength",
  1124: "Run with chosen ICE type at base strength 0",
  1125: "Remove all tags",
  1126: "Remove one tag",
  1121: "Shuffle trash",
  1122: "Shuffle stack and look at the top card",
  1120: "Make a protected run",
  1115: "Trash the unscorable agenda",
  1103: "Search your stack for hardware",
  1105: "Draw three cards",
  1102: "Search your stack for a resource",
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
  218: "Convert Socket counters into a Pipe counter",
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
  772: "Install a face-up program from the heap",
  811: "Trash an installed Runner resource",
  778: "Faultline: −2 ice strength for this encounter",
  781: "Expose an unrezzed piece of ice",
  782: "Expose up to two ice at run start",
  783: "Run with an encounter strength reduction",
  784: "Run on HQ or R&D for access or credits",
  785: "Run on HQ or R&D for one extra access",
  786: "Draw 2, then discard 1",
  788: "Put a face-up non-agenda from Archives under R&D",
  792: "Remove overload from two other cards",
  798: "Helix R-4: Gain 3 credits",
  813: "Draw 3 cards",
  851: "Overload: place 2 advancement counters",
  801: "Arrange the top R&D cards, then draw 1",
  803: "Run on R&D and arrange its top 3 cards before accessing",
  804: "Narcosis: Derez the just-passed ice",
  806: "Load Regulator: remove all wear from one local ice",
  807: "Move rezzed ice from another fort",
  817: "Run on HQ or R&D with conditional extra access",
  824: "Forgo all accesses and look at HQ",
  827: "Overload: Run on HQ or R&D for two extra accesses",
  833: "Repair ice",
  835: "Install upgrades, then draw 1",
  836: "Repair ice",
  837: "Swap two rezzed ice",
  846: "Put 2 wear counters on the just-passed ice",
  847: "Swap a program",
  871: "Increase link by 1",
  872: "Use base link 2",
  877: "Gain 2 credits",
  878: "Overload for +3 trace base strength",
  920: "Take credits",
  933: "Measure ice",
  941: "Draw 2 cards, discard 1 card and gain 1 credit",
  942: "Draw 3 cards, discard 2; gain 1 credit if any discarded card is ICE",
  960: "Use base link 1",
  961: "+1 link",
  1042: "Remove one virus counter",
  1044: "Place one +1 strength counter",
  1045: "Remove one RIP counter",
  1078: "Use stealth to pass or boost",
  1079: "+1 strength",
  1080: "Trash this program and break all subroutines",
  1081: "+1 strength",
  1082: "Trash a stealth card to trash the encountered ICE",
  1088: "Reinstall the same program for free, then take a tag",
  8: "Score as an agenda",
  63: "Trash",
  65: "Look at HQ",
  69: "Look at the top three cards of R&D",
  115: "Add an end-the-run subroutine",
  129: "Add an end-the-run subroutine",
  164: "Gain 2 run credits",
  165: "Spend an advancement counter for 3 install or rez credits",
  170: "Discard a random card to copy a subroutine",
  171: "Trash the top two R&D cards to copy a subroutine",
  173: "Pay 1 credit to draw a card",
  176: "Remove advancement counters for run credits",
  180: "Trash rezzed ICE and gain 4 credits",
  249: "Install a program from the stack",
  250: "Cancel a successful trace’s effect",
  255: "Gain 4 credits",
  263: "Access two additional cards from HQ",
  264: "Gain 11 credits",
  267: "Access two additional cards from R&D",
  270: "Pass AP ICE",
  271: "Store 3 credits",
  275: "+3 link",
  333: "Expose an installed Corp card",
  334: "Show the top five cards of the stack",
  336: "Gain 2 credits",
  341: "Run R&D",
  352: "Expose an installed Corp card",
  353: "Install a program from the stack",
  357: "Run Archives",
  358: "+2 link",
  421: "Draw two cards",
  423: "Return the top stored program to your hand",
  428: "Run Archives",
  430: "Use base link 9",
  435: "Inspect the top five cards for programs",
  445: "Remove up to three tags",
  450: "Return the top heap card to your hand",
  454: "Trash",
  455: "Inspect the top four cards for preps and resources",
  456: "Remove a tag",
  464: "Search the stack for a program",
  465: "Take up to 2 stored credits",
  466: "Gain 1 credit and draw a card",
  468: "+1 link",
  472: "Look at the top card of R&D",
  473: "Add a Trauma counter",
  481: "Spend a Boon counter to gain an action",
  483: "Take up to 3 hosted credits",
  487: "Install HQ cards in a new data fort",
  488: "Draw two cards",
  493: "Gain 3 credits",
  494: "Start trace 2",
  495: "Do 1 meat damage",
  496: "Take up to 3 hosted credits",
  497: "Gain 3 credits",
  499: "Start trace 5",
  503: "Do 2 meat damage",
  635: "Take up to 2 hosted credits",
  636: "Start trace 5",
  637: "Place two advancement counters",
  644: "Draw two cards",
  645: "Draw two cards",
  649: "Gain credits and trash this card",
  655: "Spend an advancement counter to gain an action",
  657: "Take up to 3 hosted credits",
  660: "Do 1 meat damage",
  661: "Gain 6 credits",
  662: "Place 3 credits on this card",
  868: "Spend 1 advancement counter to draw 2 cards",
  873: "Trash to draw 2 cards",
  882: "Load credit reserve",
  884: "Sacrifice a card: place 1 advancement counter",
  885: "Draw 3 cards",
  899: "Draw 3 cards",
} as const satisfies CardCapabilityActionTranslationCatalog;

const FR_CARD_CAPABILITY_ACTION_TRANSLATIONS = {
  1214: "Pirater les Archives pour y placer un pion Service",
  1218: "Prendre tous les crédits hébergés",
  1219: "Payer 2 crédits pour deux piratages consécutifs en fin de tour",
  1220: "Effectuer des piratages sur trois forts distincts",
  1221: "Effacer pour prévenir tous les dégâts physiques",
  1223: "Effacer cette carte pour prévenir les dégâts physiques",
  1224: "Effacer une ressource pour gagner une action de piratage d’un fort de données secondaire",
  1225: "Regarder en privé toutes les cartes du HQ",
  1226: "Effacer cette carte si vous êtes tagué en fin de tour (effacement inévitable)",
  1227: "Préparer un piratage du HQ ou de la R&D, ou repiocher",
  1228: "Effacer du matériel pour gagner une action de piratage",
  1146: "Lancer le dé pour franchir la glace ou augmenter la force",
  1147: "Empêcher une routine de produire son effet",
  1148: "Effacer cette ressource",
  1141: "Effacer un programme portant un pion Logiciel",
  1143: "Installer dans ce fort et lancer le dé",
  1134: "Installer trois cartes",
  1135: "Laisser le Runner choisir un pion Virus",
  1182: "Donner 1 tag au Runner tagué",
  1181: "Exposer une ressource cachée",
  1187: "Gagner trois actions consécutives pour installer des programmes",
  1185: "Lancer un dé pour le Lien de base",
  1176: "Déplacer cette glace vers un fort doté d’un Mur rezzé",
  1156: "Effacer une ressource installée pour franchir la glace",
  1168: "Convertir la glace franchie en Porte de code",
  1172: "Choisir un mot-clé sur une glace rezzée",
  1162: "Acheter une action pour installer du matériel",
  1123: "Pirater avec −1 en force pour les glaces rencontrées",
  1124: "Pirater avec une force de base de 0 pour le type de glace choisi",
  1125: "Retirer tous les tags",
  1126: "Retirer un tag",
  1121: "Mélanger le tas",
  1122: "Mélanger la pile et regarder la carte du dessus",
  1120: "Lancer un piratage protégé",
  1115: "Effacer l’Agenda impossible à voler",
  1103: "Chercher du matériel dans la pile",
  1105: "Piocher trois cartes",
  1102: "Chercher une ressource dans la pile",
  4: "Reconfiguration des forts : Mettre fin au piratage",
  36: "Sterdroid : doubler la force de la glace",
  37: "Sterdroid : doubler la force de la glace",
  71: "Réserves protégées : déposer des crédits",
  72: "Réserves protégées : retirer des crédits",
  104: "Choisir X pour le rezzage",
  103: "Infliger 2 dégâts réseau",
  102: "Mettre fin au piratage",
  167: "Rezzer les Analyseurs de trafic LDL pendant la Trace",
  168: "Analyseurs de trafic LDL : dépenser 1 pion d’avancement pour 5 crédits temporaires",
  187: "Choisir une glace",
  185: "Neutraliser une routine de sentinelle",
  186: "+1 force",
  208: "Choisir un sous-type de brise-glace",
  206: "Changer le sous-type de brise-glace",
  205: "Neutraliser une routine du sous-type choisi",
  207: "+1 force",
  218: "Convertir les pions Socket en un pion Pipe",
  251: "Porte dérobée des rivaux : utiliser le Link de base 2",
  252: "Porte dérobée des rivaux : +1 Link",
  259: "Le Deck : utiliser le Link de base 5",
  260: "Le Deck : +1 Link",
  268: "Sensei des Runners : utiliser le Link de base 4",
  269: "Sensei des Runners : +1 Link",
  273: "Compte bancaire suisse : prendre 2 crédits",
  272: "Compte bancaire suisse : prendre 6 crédits",
  278: "Carte du réseau de Baedeker : utiliser le Link de base 1",
  279: "Carte du réseau de Baedeker : +1 Link",
  280: "Bakdoor™ : utiliser le Link de base 3",
  281: "Bakdoor™ : +1 Link",
  431: "Accès à Arasaka : utiliser le Link de base 4",
  432: "Accès à Arasaka : +1 Link",
  433: "Accès aux Kiribati : utiliser le Link de base 1",
  434: "Accès aux Kiribati : +1 Link",
  436: "Accès dérobé à Hilliard : utiliser le Link de base 2",
  437: "Accès dérobé à Hilliard : +1 Link",
  438: "Accès dérobé à Orbital Air : utiliser le Link de base 2",
  439: "Accès dérobé à Orbital Air : +1 Link",
  440: "Courtier : placer 3 crédits sur cette carte",
  441: "Courtier : prendre tous les crédits de cette carte",
  462: "Un rōnin en vadrouille : chercher un matériel au sommet de la pile",
  461: "Un rōnin en vadrouille : exposer une carte Corpo installée",
  469: "Liaison sous-marine : utiliser le Link de base 4",
  470: "Liaison sous-marine : +1 Link",
  641: "Service d’amélioration de la vérité : placer 3 crédits sur cette carte",
  642: "Service d’amélioration de la vérité : prendre tous les crédits hébergés",
  665: "Opérations Vapeur : dépenser 1 pion Avancement pour 1 crédit",
  666: "Opérations Vapeur : déplacer un pion Avancement",
  731: "Régulateur de charge : +4 de force pour cette rencontre",
  742: "Piocher 2 cartes",
  751: "Terminer définitivement cette Trace sans succès",
  753: "Installer un nœud ou une extension face visible depuis les Archives",
  758: "Installer un programme avant la rencontre",
  759: "Gagner 2 crédits",
  760: "Gagner 4 crédits et lancer un piratage",
  765: "Échanger un programme installé contre un programme en main",
  771: "Chercher un programme qui n’est pas un brise-glace",
  772: "Installer un programme face visible depuis le Tas",
  811: "Effacer une ressource installée du Runner",
  778: "Ligne de faille : −2 de force pour la glace pendant cette rencontre",
  781: "Exposer une glace non activée",
  782: "Exposer jusqu’à deux glaces au début du piratage",
  783: "Lancer un piratage avec réduction de force pendant une rencontre",
  784: "Pirater HQ ou la R&D pour accéder aux cartes ou gagner des crédits",
  785: "Pirater HQ ou la R&D pour accéder à une carte supplémentaire",
  786: "Piocher 2 cartes, puis en défausser 1",
  788: "Placer une carte face visible hors agenda des Archives sous la R&D",
  792: "Retirer la surcharge de deux autres cartes",
  798: "Helix R-4 : Gagner 3 crédits",
  813: "Piocher 3 cartes",
  851: "Surcharger : placer 2 pions avancement",
  1237: "Défausser 1 carte du QG, gagner 2 crédits, puis piocher 1 carte",
  1241: "Défausser 1 glace du QG pour gagner 3 crédits",
  1243: "Effacer une ressource face visible du Runner ou regarder sa main",
  1250: "Installer depuis la main au début du tour",
  1253: "Jormungand : réparer toute l’usure",
  1263: "Mettre de côté un programme effacé",
  801: "Réordonner les premières cartes de la R&D, puis en piocher 1",
  803: "Pirater la R&D et réordonner ses 3 premières cartes avant d’y accéder",
  804: "Narcose : Désactiver la glace qui vient d’être franchie",
  806: "Régulateur de charge : retirer tous les marqueurs de tension d’une glace locale",
  807: "Déplacer une glace activée depuis un autre serveur",
  817: "Pirater HQ ou la R&D avec accès supplémentaire sous condition",
  824: "Renoncer à tous les accès et regarder HQ",
  827: "Surcharger : pirater HQ ou la R&D pour deux accès supplémentaires",
  833: "Réparer une glace",
  835: "Installer des extensions, puis piocher 1 carte",
  836: "Réparer une glace",
  837: "Échanger deux glaces activées",
  846: "Placer 2 marqueurs de tension sur la glace qui vient d’être franchie",
  847: "Échanger un programme",
  868: "Dépenser 1 pion Avancement pour piocher 2 cartes",
  871: "Augmenter le Lien de 1",
  872: "Utiliser un Lien de base de 2",
  873: "Effacer cette carte pour piocher 2 cartes",
  877: "Gagner 2 crédits",
  878: "Surcharger pour +3 à la force de base de la Trace",
  882: "Alimenter la réserve de crédits",
  884: "Effacer une carte et placer un pion Avancement",
  920: "Prendre des crédits",
  933: "Mesurer la glace",
  941: "Piocher 2 cartes, défausser 1 carte et gagner 1 crédit",
  942: "Piocher 3 cartes, en défausser 2 et gagner 1 crédit si une glace est défaussée",
  960: "Utiliser le Link de base 1",
  961: "+1 Link",
  1042: "Retirer un pion Virus",
  1044: "Placer un pion +1 en force",
  1045: "Retirer un pion RIP",
  1078: "Utiliser la Furtivité pour franchir la glace ou augmenter la force",
  1079: "+1 force",
  1080: "Effacer ce programme et neutraliser toutes les routines",
  1081: "+1 force",
  1082: "Effacer une carte furtive pour effacer la glace rencontrée",
  1088: "Réinstaller gratuitement le même programme, puis recevoir un tag",
  8: "Marquer comme Agenda",
  63: "Effacer",
  65: "Regarder les cartes du HQ",
  69: "Regarder les trois cartes du dessus de la R&D",
  115: "Ajouter une routine de fin de piratage",
  129: "Ajouter une routine de fin de piratage",
  164: "Gagner 2 crédits pour ce piratage",
  165: "Dépenser un pion d’avancement pour 3 crédits d’installation ou de rez",
  170: "Défausser une carte au hasard pour dupliquer une routine",
  171: "Effacer les deux cartes du dessus de la R&D pour dupliquer une routine",
  173: "Payer 1 crédit pour piocher une carte",
  176: "Retirer des pions d’avancement pour gagner des crédits de piratage",
  180: "Effacer une glace rezzée et gagner 4 crédits",
  249: "Installer un programme depuis la pile",
  250: "Annuler l’effet d’une Trace réussie",
  255: "Gagner 4 crédits",
  263: "Accéder à deux cartes supplémentaires du HQ",
  264: "Gagner 11 crédits",
  267: "Accéder à deux cartes supplémentaires de la R&D",
  270: "Franchir une glace AP",
  271: "Mettre en réserve 3 crédits",
  275: "+3 Link",
  333: "Exposer une carte installée de la Corpo",
  334: "Montrer les cinq premières cartes de la pile",
  336: "Gagner 2 crédits",
  341: "Pirater R&D",
  352: "Exposer une carte installée de la Corpo",
  353: "Installer un programme depuis la pile",
  357: "Pirater les Archives",
  358: "+2 au Link",
  421: "Piocher deux cartes",
  423: "Reprendre en main le programme stocké au sommet",
  428: "Pirater les Archives",
  430: "Utiliser un Link de base de 9",
  435: "Examiner les cinq cartes du dessus pour trouver des programmes",
  445: "Retirer jusqu’à trois tags",
  450: "Reprendre en main la carte du dessus du tas",
  454: "Effacer",
  455: "Examiner les quatre cartes du dessus pour trouver des préparations et des ressources",
  456: "Retirer un tag",
  464: "Chercher un programme dans la pile",
  465: "Prendre jusqu’à 2 crédits stockés",
  466: "Gagner 1 crédit et piocher une carte",
  468: "+1 Link",
  472: "Regarder la carte du dessus de la R&D",
  473: "Ajouter un pion Trauma",
  481: "Dépenser un pion Aubaine pour gagner une action",
  483: "Prendre jusqu’à 3 crédits hébergés",
  487: "Installer des cartes du HQ dans un nouveau fort de données",
  488: "Piocher deux cartes",
  493: "Gagner 3 crédits",
  494: "Lancer une Trace 2",
  495: "Infliger 1 dégât physique",
  496: "Prendre jusqu’à 3 crédits hébergés",
  497: "Gagner 3 crédits",
  499: "Lancer une Trace 5",
  503: "Infliger 2 dégâts physiques",
  635: "Prendre jusqu’à 2 crédits hébergés",
  636: "Lancer une Trace 5",
  637: "Placer deux pions d’avancement",
  644: "Piocher deux cartes",
  645: "Piocher deux cartes",
  649: "Gagner des crédits et effacer cette carte",
  655: "Dépenser un pion Avancement pour gagner une action",
  657: "Prendre jusqu’à 3 crédits sur cette carte",
  660: "Infliger 1 point de dégâts physiques",
  661: "Gagner 6 crédits",
  662: "Placer 3 crédits sur cette carte",
  885: "Piocher 3 cartes",
  899: "Piocher 3 cartes",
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
  const payloadId =
    action.payload?.cardImplementationAbilityId ??
    action.payload?.agendaTrashProgramCapabilityId;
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
  de: { 218: "Pipe-Counter erzeugen", 753: "Aus dem Archiv installieren" },
  en: { 218: "Create a Pipe counter", 753: "Install from Archives" },
  fr: { 218: "Créer un pion Pipe", 753: "Installer depuis les Archives" },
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
  context: "action" | "card" = "action",
): string | null {
  const runnerAbility = action.payload?.runnerAbility;
  if (action.type === "trigger_ability") {
    if (runnerAbility === "hidden_prevent_encountered_subroutine") {
      const index = action.payload?.insideInformationSubroutineIndex;
      if (typeof index !== "number" || !Number.isSafeInteger(index) || index < 0)
        throw Error("card_action_invalid_prevented_subroutine_index");
      return actionPresentationText(locale, "actionPreventIceSubroutine", {
        number: index + 1,
      });
    }
    if (runnerAbility === "paid_strength_bound_die_pass")
      return actionPresentationText(locale, "actionRifleRollToPass");
    if (runnerAbility === "paid_strength_bound_die_boost")
      return actionPresentationText(locale, "actionRifleBoostStrength");
  }
  if (
    action.type === "activated_card_ability" &&
    (action.payload?.cardImplementationSourceCounterType === "quality" ||
      action.payload?.cardImplementationSourceCounterType === "ldl")
  ) {
    if (
      action.payload.cardImplementationSourceCounterCost !== 1 ||
      action.payload.gainCreditsAmount !== 1
    )
      throw Error("quality_cashout_action_presentation_invalid");
    return actionPresentationText(
      locale,
      action.payload.cardImplementationSourceCounterType === "ldl"
        ? "actionSpendLdlCounter"
        : "actionSpendQualityCounter",
    );
  }
  if (
    action.payload?.cardImplementationEffectKind ===
    "prepare_next_turn_reserve_trade"
  )
    return actionPresentationText(locale, "actionPrepareReserveTrade");
  if (action.payload?.preparedIceEncounterAmount !== undefined) {
    const amount = action.payload.preparedIceEncounterAmount;
    if (
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount === 0
    )
      throw Error("ice_measurement_action_amount_invalid");
    return actionPresentationText(locale, "actionMeasureIce", {
      amount: amount > 0 ? "+" + amount : "−" + Math.abs(amount),
    });
  }
  if (
    action.payload?.cardImplementationEffectKind ===
    "reserve_heap_card_for_memory"
  ) {
    const amount = action.payload.sparePartMemoryBonus;
    if (
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount <= 0
    )
      throw Error("spare_part_memory_presentation_amount_missing");
    return actionPresentationText(locale, "actionPrepareSparePartMemory", {
      amount,
    });
  }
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
        credits: actionPresentationNoun(locale, "credit", amount),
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
    action.payload?.cardImplementationEffectKind === "gain_credits"
  ) {
    const amount = action.payload.gainCreditsAmount;
    if (
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount < 0
    )
      throw new Error("card_action_credit_gain_amount_missing");
    return actionPresentationText(locale, "actionPlayGainCredits", {
      amount,
      credits: actionPresentationNoun(locale, "credit", amount),
    });
  }
  if (
    action.type === "activated_card_ability" &&
    action.payload?.cardImplementationEffectKind === "draw_cards"
  ) {
    const count = action.payload.drawCardsRequestedAmount;
    if (typeof count !== "number" || !Number.isSafeInteger(count) || count < 1)
      throw new Error("card_action_draw_amount_missing");
    const prefix = action.costs.some(
      (cost) => cost.maintenanceSourceCardId === action.source,
    )
      ? actionPresentationText(locale, "actionEnterMaintenance") + ": "
      : "";
    return (
      prefix +
      (action.payload.cardImplementationTrashSourceCost === true
        ? actionPresentationText(locale, "actionTrashSourceAndDraw", {
            amount: count,
          })
        : actionPresentationText(locale, "actionVirusHandDraw", {
            count,
            cards: actionPresentationNoun(locale, "card", count),
          }))
    );
  }
  if (
    action.type === "activated_card_ability" &&
    action.payload?.cardImplementationEffectKind === "corp_draw_then_discard"
  ) {
    const draw = action.payload.drawCardsRequestedAmount;
    const discard = action.payload.discardCardsRequestedAmount;
    const bonus = action.payload.iceDiscardCreditBonus;
    if (
      typeof draw !== "number" ||
      !Number.isSafeInteger(draw) ||
      draw < 1 ||
      typeof discard !== "number" ||
      !Number.isSafeInteger(discard) ||
      discard < 1 ||
      (bonus !== undefined &&
        (typeof bonus !== "number" ||
          !Number.isSafeInteger(bonus) ||
          bonus < 0))
    )
      throw Error("card_action_corp_draw_discard_amount_invalid");
    return (
      actionPresentationText(locale, "actionCorpDrawDiscard", {
        draw,
        discard,
        drawCards: actionPresentationNoun(locale, "card", draw),
        discardCards: actionPresentationNoun(locale, "card", discard),
      }) +
      (typeof bonus === "number"
        ? actionPresentationText(locale, "actionCorpDiscardIceBonus", {
            gain: bonus,
            credits: actionPresentationNoun(locale, "credit", bonus),
          })
        : "")
    );
  }
  if (
    action.type === "activated_card_ability" &&
    action.payload?.cardImplementationEffectKind === "draw_discard_gain"
  ) {
    const draw = action.payload.drawCardsRequestedAmount;
    const discard = action.payload.discardCardsRequestedAmount;
    const gain = action.payload.gainCreditsAmount;
    if (
      typeof draw !== "number" ||
      !Number.isSafeInteger(draw) ||
      draw < 1 ||
      typeof discard !== "number" ||
      !Number.isSafeInteger(discard) ||
      discard < 1 ||
      typeof gain !== "number" ||
      !Number.isSafeInteger(gain) ||
      gain < 0
    )
      throw Error("card_action_draw_discard_gain_amount_missing");
    return actionPresentationText(locale, "actionDrawDiscardGain", {
      draw,
      discard,
      gain,
      drawCards: actionPresentationNoun(locale, "card", draw),
      discardCards: actionPresentationNoun(locale, "card", discard),
      credits: actionPresentationNoun(locale, "credit", gain),
    });
  }
  if (
    action.type === "activated_card_ability" &&
    action.payload?.effectKind === "gain_credits" &&
    action.payload.cardImplementationTrashSourceCost === true &&
    action.payload.cardImplementationTakesHostedCredits !== true
  ) {
    const count = action.payload.gainCreditsAmount;
    if (typeof count !== "number" || !Number.isSafeInteger(count) || count < 0)
      throw Error("card_action_credit_gain_amount_missing");
    return actionPresentationText(locale, "actionTrashSourceAndGain", {
      amount: count,
      credits: actionPresentationNoun(locale, "credit", count),
    });
  }
  if (
    action.type === "activated_card_ability" &&
    action.payload?.cardImplementationTagMode === "up_to_amount"
  ) {
    const count = action.payload.removeTagAmount;
    if (
      typeof count !== "number" ||
      !Number.isSafeInteger(count) ||
      count < 0 ||
      count !== action.payload.cardImplementationTagAmount
    )
      throw Error("card_action_invalid_selected_tag_amount");
    const removal = actionPresentationText(locale, "actionRemoveSelectedTags", {
      count,
      tags: actionPresentationNoun(locale, "tag", count),
    });
    return action.payload.cardImplementationTrashSourceCost === true
      ? `${actionPresentationText(locale, "actionTrashSource")} · ${removal}`
      : removal;
  }
  const capabilityId = cardCapabilityIdForAction(action);
  if (
    action.type === "activated_card_ability" &&
    action.payload?.hostedCreditTakeMode === "chosen_up_to_amount"
  ) {
    const count = action.payload.hostedCreditTakeAmount;
    if (typeof count !== "number" || !Number.isSafeInteger(count) || count < 0)
      throw Error("card_action_invalid_selected_hosted_credit_amount");
    return actionPresentationText(locale, "actionTakeCredits", {
      count,
      credits: actionPresentationNoun(locale, "credit", count),
    });
  }
  if (
    action.type === "activated_card_ability" &&
    capabilityId === BBS_PAYOUT_CAPABILITY_ID
  ) {
    const count = action.payload?.hostedCreditTakeAmount;
    if (typeof count !== "number" || !Number.isSafeInteger(count) || count < 1)
      throw new Error(
        `card_action_invalid_hosted_credit_take_amount:${capabilityId}`,
      );
    return sourcePrefixedCapabilityLabel(
      actionPresentationText(locale, "actionTakeCreditsFromThisCard", {
        card: locale === "fr" ? "Campagne de chuchotements BBS" : "BBS Whispering Campaign",
        count,
        credits: actionPresentationNoun(locale, "credit", count),
      }),
      locale,
      context,
    );
  }
  const label = capabilityId
    ? (COMPACT_CARD_CAPABILITY_LABELS[locale][capabilityId] ??
      localizedCardCapabilityLabel(capabilityId, locale))
    : null;
  return sourcePrefixedCapabilityLabel(label, locale, context);
}

/** Apply only where the producer includes a source name, never to generic
 * effect/cost labels such as "Trash this card: gain …". */
function sourcePrefixedCapabilityLabel(
  label: string | null,
  locale: AppLocale,
  context: "action" | "card",
): string | null {
  if (!label || context === "action") return label;
  const prefixed = /^([^:]+):\s*(.+)$/.exec(label.trim());
  const prefix = prefixed?.[1]?.trim();
  // Authored overload modes are costs, including the German noun and French
  // spacing before the colon; only source-name prefixes are removed.
  if (
    prefix === actionPresentationText(locale, "actionEnterMaintenance") ||
    (locale === "de" && prefix === "Überlastung")
  )
    return label;
  return prefixed?.[2] ?? label;
}

export function localizedCardCapabilityLabel(
  capabilityId: CanonicalCapabilityId,
  locale: AppLocale,
): string | null {
  return (
    CARD_CAPABILITY_ACTION_TRANSLATION_CATALOGS[locale][capabilityId] ?? null
  );
}
