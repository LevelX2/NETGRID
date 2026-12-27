import { describe, expect, it } from "vitest";
import {
  getPublicCardView,
  getPublicPrintingView,
} from "../../packages/cards/src/server/index";
import { createRuntimeCardsById } from "../../packages/catalog/src/index";
import {
  classicFormatProfile,
  createDeckSnapshot,
  validateEditableDeck,
  validateDeckSnapshot,
  type EditableDeck,
} from "../../packages/decks/src/index";
import {
  createGameAfterSetup,
  validateGameState,
} from "../../packages/engine/src/index";
import {
  SELECTABLE_CARD_SETS,
  matchCardPoolFromSelection,
  matchCardPoolSetIds,
} from "../../packages/shared/src/index";
import {
  resolveParticipantDeckPair,
  resolveParticipantDeckSetup,
} from "../../apps/server/src/deck-setup";
import {
  InMemoryMatchStorage,
  MultiplayerService,
} from "../../apps/server/src/multiplayer";

const cardsById = createRuntimeCardsById();
const profile = classicFormatProfile("unlimited");
const cardPool = matchCardPoolFromSelection({
  "originalset-v1": true,
  "repeat-intrusion-patterns": true,
});
const ripCards = [
  { cardId: 1315, printingId: "repeat_intrusion_patterns_rip-r067", collectorNumber: "RIP-R067", type: "resource", side: "runner" },
  { cardId: 1314, printingId: "repeat_intrusion_patterns_rip-r060", collectorNumber: "RIP-R060", type: "resource", side: "runner" },
  { cardId: 1313, printingId: "repeat_intrusion_patterns_rip-r016", collectorNumber: "RIP-R016", type: "program", side: "runner" },
  { cardId: 1312, printingId: "repeat_intrusion_patterns_rip-c022", collectorNumber: "RIP-C022", type: "ice", side: "corp" },
  { cardId: 1311, printingId: "repeat_intrusion_patterns_rip-c012", collectorNumber: "RIP-C012", type: "ice", side: "corp" },
  { cardId: 1310, printingId: "repeat_intrusion_patterns_rip-c075", collectorNumber: "RIP-C075", type: "upgrade", side: "corp" },
  { cardId: 1309, printingId: "repeat_intrusion_patterns_rip-c076", collectorNumber: "RIP-C076", type: "upgrade", side: "corp" },
  { cardId: 1308, printingId: "repeat_intrusion_patterns_rip-c048", collectorNumber: "RIP-C048", type: "operation", side: "corp" },
  { cardId: 1307, printingId: "repeat_intrusion_patterns_rip-r042", collectorNumber: "RIP-R042", type: "hardware", side: "runner" },
  { cardId: 1306, printingId: "repeat_intrusion_patterns_rip-r040", collectorNumber: "RIP-R040", type: "hardware", side: "runner" },
  { cardId: 1305, printingId: "repeat_intrusion_patterns_rip-c074", collectorNumber: "RIP-C074", type: "upgrade", side: "corp" },
  { cardId: 1304, printingId: "repeat_intrusion_patterns_rip-c068", collectorNumber: "RIP-C068", type: "asset", side: "corp" },
  { cardId: 1303, printingId: "repeat_intrusion_patterns_rip-c065", collectorNumber: "RIP-C065", type: "asset", side: "corp" },
  { cardId: 1302, printingId: "repeat_intrusion_patterns_rip-c061", collectorNumber: "RIP-C061", type: "asset", side: "corp" },
  { cardId: 1301, printingId: "repeat_intrusion_patterns_rip-r014", collectorNumber: "RIP-R014", type: "program", side: "runner" },
  {
    cardId: 1300,
    printingId: "repeat_intrusion_patterns_rip-r068",
    collectorNumber: "RIP-R068",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1299,
    printingId: "repeat_intrusion_patterns_rip-r062",
    collectorNumber: "RIP-R062",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1298,
    printingId: "repeat_intrusion_patterns_rip-r055",
    collectorNumber: "RIP-R055",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1297,
    printingId: "repeat_intrusion_patterns_rip-r065",
    collectorNumber: "RIP-R065",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1296,
    printingId: "repeat_intrusion_patterns_rip-r063",
    collectorNumber: "RIP-R063",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1295,
    printingId: "repeat_intrusion_patterns_rip-c057",
    collectorNumber: "RIP-C057",
    type: "asset",
    side: "corp",
  },
  {
    cardId: 1294,
    printingId: "repeat_intrusion_patterns_rip-c052",
    collectorNumber: "RIP-C052",
    type: "operation",
    side: "corp",
  },
  {
    cardId: 1293,
    printingId: "repeat_intrusion_patterns_rip-r058",
    collectorNumber: "RIP-R058",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1292,
    printingId: "repeat_intrusion_patterns_rip-r075",
    collectorNumber: "RIP-R075",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1291,
    printingId: "repeat_intrusion_patterns_rip-r029",
    collectorNumber: "RIP-R029",
    type: "event",
    side: "runner",
  },
  {
    cardId: 1290,
    printingId: "repeat_intrusion_patterns_rip-r031",
    collectorNumber: "RIP-R031",
    type: "event",
    side: "runner",
  },
  {
    cardId: 1289,
    printingId: "repeat_intrusion_patterns_rip-r026",
    collectorNumber: "RIP-R026",
    type: "event",
    side: "runner",
  },
  {
    cardId: 1288,
    printingId: "repeat_intrusion_patterns_rip-c051",
    collectorNumber: "RIP-C051",
    type: "operation",
    side: "corp",
  },
  {
    cardId: 1287,
    printingId: "repeat_intrusion_patterns_rip-c046",
    collectorNumber: "RIP-C046",
    type: "operation",
    side: "corp",
  },
  {
    cardId: 1286,
    printingId: "repeat_intrusion_patterns_rip-c047",
    collectorNumber: "RIP-C047",
    type: "operation",
    side: "corp",
  },
  {
    cardId: 1162,
    printingId: "repeat_intrusion_patterns_rip-c062",
    collectorNumber: "RIP-C062",
    type: "asset",
    side: "corp",
  },
  {
    cardId: 1158,
    printingId: "repeat_intrusion_patterns_rip-c058",
    collectorNumber: "RIP-C058",
    type: "asset",
    side: "corp",
  },
  {
    cardId: 1150,
    printingId: "repeat_intrusion_patterns_rip-c050",
    collectorNumber: "RIP-C050",
    type: "operation",
    side: "corp",
  },
  {
    cardId: 1145,
    printingId: "repeat_intrusion_patterns_rip-c045",
    collectorNumber: "RIP-C045",
    type: "operation",
    side: "corp",
  },
  {
    cardId: 1106,
    printingId: "repeat_intrusion_patterns_rip-c006",
    collectorNumber: "RIP-C006",
    type: "agenda",
    side: "corp",
  },
  {
    cardId: 1171,
    printingId: "repeat_intrusion_patterns_rip-c071",
    collectorNumber: "RIP-C071",
    type: "upgrade",
    side: "corp",
  },
  {
    cardId: 1172,
    printingId: "repeat_intrusion_patterns_rip-c072",
    collectorNumber: "RIP-C072",
    type: "upgrade",
    side: "corp",
  },
  {
    cardId: 1142,
    printingId: "repeat_intrusion_patterns_rip-c042",
    collectorNumber: "RIP-C042",
    type: "ice",
    side: "corp",
  },
  {
    cardId: 1110,
    printingId: "repeat_intrusion_patterns_rip-c010",
    collectorNumber: "RIP-C010",
    type: "agenda",
    side: "corp",
  },
  {
    cardId: 1113,
    printingId: "repeat_intrusion_patterns_rip-c013",
    collectorNumber: "RIP-C013",
    type: "ice",
    side: "corp",
  },
  {
    cardId: 1127,
    printingId: "repeat_intrusion_patterns_rip-c027",
    collectorNumber: "RIP-C027",
    type: "ice",
    side: "corp",
  },
  {
    cardId: 1196,
    printingId: "repeat_intrusion_patterns_rip-r019",
    collectorNumber: "RIP-R019",
    type: "event",
    side: "runner",
  },
  {
    cardId: 1198,
    printingId: "repeat_intrusion_patterns_rip-r021",
    collectorNumber: "RIP-R021",
    type: "event",
    side: "runner",
  },
  {
    cardId: 1199,
    printingId: "repeat_intrusion_patterns_rip-r022",
    collectorNumber: "RIP-R022",
    type: "event",
    side: "runner",
  },
  {
    cardId: 1258,
    printingId: "repeat_intrusion_patterns_rip-r054",
    collectorNumber: "RIP-R054",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1167,
    printingId: "repeat_intrusion_patterns_rip-c067",
    collectorNumber: "RIP-C067",
    type: "asset",
    side: "corp",
  },
  {
    cardId: 1166,
    printingId: "repeat_intrusion_patterns_rip-c066",
    collectorNumber: "RIP-C066",
    type: "asset",
    side: "corp",
  },
  {
    cardId: 1163,
    printingId: "repeat_intrusion_patterns_rip-c063",
    collectorNumber: "RIP-C063",
    type: "asset",
    side: "corp",
  },
  {
    cardId: 1160,
    printingId: "repeat_intrusion_patterns_rip-c060",
    collectorNumber: "RIP-C060",
    type: "asset",
    side: "corp",
  },
  {
    cardId: 1173,
    printingId: "repeat_intrusion_patterns_rip-c073",
    collectorNumber: "RIP-C073",
    type: "upgrade",
    side: "corp",
  },
  {
    cardId: 1178,
    printingId: "repeat_intrusion_patterns_rip-r001",
    collectorNumber: "RIP-R001",
    type: "program",
    side: "runner",
  },
  {
    cardId: 1180,
    printingId: "repeat_intrusion_patterns_rip-r003",
    collectorNumber: "RIP-R003",
    type: "program",
    side: "runner",
  },
  {
    cardId: 1181,
    printingId: "repeat_intrusion_patterns_rip-r004",
    collectorNumber: "RIP-R004",
    type: "program",
    side: "runner",
  },
  {
    cardId: 1184,
    printingId: "repeat_intrusion_patterns_rip-r007",
    collectorNumber: "RIP-R007",
    type: "program",
    side: "runner",
  },
  {
    cardId: 1185,
    printingId: "repeat_intrusion_patterns_rip-r008",
    collectorNumber: "RIP-R008",
    type: "program",
    side: "runner",
  },
  {
    cardId: 1186,
    printingId: "repeat_intrusion_patterns_rip-r009",
    collectorNumber: "RIP-R009",
    type: "program",
    side: "runner",
  },
  {
    cardId: 1187,
    printingId: "repeat_intrusion_patterns_rip-r010",
    collectorNumber: "RIP-R010",
    type: "program",
    side: "runner",
  },
  {
    cardId: 1189,
    printingId: "repeat_intrusion_patterns_rip-r012",
    collectorNumber: "RIP-R012",
    type: "program",
    side: "runner",
  },
  {
    cardId: 1190,
    printingId: "repeat_intrusion_patterns_rip-r013",
    collectorNumber: "RIP-R013",
    type: "program",
    side: "runner",
  },
  {
    cardId: 1192,
    printingId: "repeat_intrusion_patterns_rip-r015",
    collectorNumber: "RIP-R015",
    type: "program",
    side: "runner",
  },
  {
    cardId: 1194,
    printingId: "repeat_intrusion_patterns_rip-r017",
    collectorNumber: "RIP-R017",
    type: "program",
    side: "runner",
  },
  {
    cardId: 1195,
    printingId: "repeat_intrusion_patterns_rip-r018",
    collectorNumber: "RIP-R018",
    type: "event",
    side: "runner",
  },
  {
    cardId: 1200,
    printingId: "repeat_intrusion_patterns_rip-r023",
    collectorNumber: "RIP-R023",
    type: "event",
    side: "runner",
  },
  {
    cardId: 1201,
    printingId: "repeat_intrusion_patterns_rip-r024",
    collectorNumber: "RIP-R024",
    type: "event",
    side: "runner",
  },
  {
    cardId: 1202,
    printingId: "repeat_intrusion_patterns_rip-r025",
    collectorNumber: "RIP-R025",
    type: "event",
    side: "runner",
  },
  {
    cardId: 1204,
    printingId: "repeat_intrusion_patterns_rip-r027",
    collectorNumber: "RIP-R027",
    type: "event",
    side: "runner",
  },
  {
    cardId: 1205,
    printingId: "repeat_intrusion_patterns_rip-r028",
    collectorNumber: "RIP-R028",
    type: "event",
    side: "runner",
  },
  {
    cardId: 1207,
    printingId: "repeat_intrusion_patterns_rip-r030",
    collectorNumber: "RIP-R030",
    type: "event",
    side: "runner",
  },
  {
    cardId: 1209,
    printingId: "repeat_intrusion_patterns_rip-r032",
    collectorNumber: "RIP-R032",
    type: "event",
    side: "runner",
  },
  {
    cardId: 1212,
    printingId: "repeat_intrusion_patterns_rip-r035",
    collectorNumber: "RIP-R035",
    type: "event",
    side: "runner",
  },
  {
    cardId: 1213,
    printingId: "repeat_intrusion_patterns_rip-r036",
    collectorNumber: "RIP-R036",
    type: "event",
    side: "runner",
  },
  {
    cardId: 1214,
    printingId: "repeat_intrusion_patterns_rip-r037",
    collectorNumber: "RIP-R037",
    type: "hardware",
    side: "runner",
  },
  {
    cardId: 1259,
    printingId: "repeat_intrusion_patterns_rip-r045",
    collectorNumber: "RIP-R045",
    type: "hardware",
    side: "runner",
  },
  {
    cardId: 1260,
    printingId: "repeat_intrusion_patterns_rip-r046",
    collectorNumber: "RIP-R046",
    type: "hardware",
    side: "runner",
  },
  {
    cardId: 1261,
    printingId: "repeat_intrusion_patterns_rip-r049",
    collectorNumber: "RIP-R049",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1262,
    printingId: "repeat_intrusion_patterns_rip-r051",
    collectorNumber: "RIP-R051",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1263,
    printingId: "repeat_intrusion_patterns_rip-r052",
    collectorNumber: "RIP-R052",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1264,
    printingId: "repeat_intrusion_patterns_rip-r056",
    collectorNumber: "RIP-R056",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1265,
    printingId: "repeat_intrusion_patterns_rip-r074",
    collectorNumber: "RIP-R074",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1266,
    printingId: "repeat_intrusion_patterns_rip-r047",
    collectorNumber: "RIP-R047",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1267,
    printingId: "repeat_intrusion_patterns_rip-r050",
    collectorNumber: "RIP-R050",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1268,
    printingId: "repeat_intrusion_patterns_rip-r057",
    collectorNumber: "RIP-R057",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1269,
    printingId: "repeat_intrusion_patterns_rip-r066",
    collectorNumber: "RIP-R066",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1270,
    printingId: "repeat_intrusion_patterns_rip-r069",
    collectorNumber: "RIP-R069",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1271,
    printingId: "repeat_intrusion_patterns_rip-r070",
    collectorNumber: "RIP-R070",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1272,
    printingId: "repeat_intrusion_patterns_rip-r071",
    collectorNumber: "RIP-R071",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1273,
    printingId: "repeat_intrusion_patterns_rip-r072",
    collectorNumber: "RIP-R072",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1274,
    printingId: "repeat_intrusion_patterns_rip-r073",
    collectorNumber: "RIP-R073",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1275,
    printingId: "repeat_intrusion_patterns_rip-r077",
    collectorNumber: "RIP-R077",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1179,
    printingId: "repeat_intrusion_patterns_rip-r002",
    collectorNumber: "RIP-R002",
    type: "program",
    side: "runner",
  },
  {
    cardId: 1130,
    printingId: "repeat_intrusion_patterns_rip-c030",
    collectorNumber: "RIP-C030",
    type: "ice",
    side: "corp",
  },
  {
    cardId: 1131,
    printingId: "repeat_intrusion_patterns_rip-c031",
    collectorNumber: "RIP-C031",
    type: "ice",
    side: "corp",
  },
  {
    cardId: 1132,
    printingId: "repeat_intrusion_patterns_rip-c032",
    collectorNumber: "RIP-C032",
    type: "ice",
    side: "corp",
  },
  {
    cardId: 1135,
    printingId: "repeat_intrusion_patterns_rip-c035",
    collectorNumber: "RIP-C035",
    type: "ice",
    side: "corp",
  },
  {
    cardId: 1137,
    printingId: "repeat_intrusion_patterns_rip-c037",
    collectorNumber: "RIP-C037",
    type: "ice",
    side: "corp",
  },
  {
    cardId: 1281,
    printingId: "repeat_intrusion_patterns_rip-r048",
    collectorNumber: "RIP-R048",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1282,
    printingId: "repeat_intrusion_patterns_rip-r053",
    collectorNumber: "RIP-R053",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1283,
    printingId: "repeat_intrusion_patterns_rip-r059",
    collectorNumber: "RIP-R059",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1284,
    printingId: "repeat_intrusion_patterns_rip-r064",
    collectorNumber: "RIP-R064",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1285,
    printingId: "repeat_intrusion_patterns_rip-r076",
    collectorNumber: "RIP-R076",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1280,
    printingId: "repeat_intrusion_patterns_rip-r061",
    collectorNumber: "RIP-R061",
    type: "resource",
    side: "runner",
  },
  {
    cardId: 1279,
    printingId: "repeat_intrusion_patterns_rip-r044",
    collectorNumber: "RIP-R044",
    type: "hardware",
    side: "runner",
  },
  {
    cardId: 1278,
    printingId: "repeat_intrusion_patterns_rip-r041",
    collectorNumber: "RIP-R041",
    type: "hardware",
    side: "runner",
  },
  {
    cardId: 1277,
    printingId: "repeat_intrusion_patterns_rip-r039",
    collectorNumber: "RIP-R039",
    type: "hardware",
    side: "runner",
  },
  {
    cardId: 1197,
    printingId: "repeat_intrusion_patterns_rip-r020",
    collectorNumber: "RIP-R020",
    type: "event",
    side: "runner",
  },
  {
    cardId: 1276,
    printingId: "repeat_intrusion_patterns_rip-r043",
    collectorNumber: "RIP-R043",
    type: "hardware",
    side: "runner",
  },
  {
    cardId: 1210,
    printingId: "repeat_intrusion_patterns_rip-r033",
    collectorNumber: "RIP-R033",
    type: "event",
    side: "runner",
  },
  {
    cardId: 1211,
    printingId: "repeat_intrusion_patterns_rip-r034",
    collectorNumber: "RIP-R034",
    type: "event",
    side: "runner",
  },
  {
    cardId: 1116,
    printingId: "repeat_intrusion_patterns_rip-c016",
    collectorNumber: "RIP-C016",
    type: "ice",
    side: "corp",
  },
  {
    cardId: 1134,
    printingId: "repeat_intrusion_patterns_rip-c034",
    collectorNumber: "RIP-C034",
    type: "ice",
    side: "corp",
  },
  {
    cardId: 1118,
    printingId: "repeat_intrusion_patterns_rip-c018",
    collectorNumber: "RIP-C018",
    type: "ice",
    side: "corp",
  },
  {
    cardId: 1128,
    printingId: "repeat_intrusion_patterns_rip-c028",
    collectorNumber: "RIP-C028",
    type: "ice",
    side: "corp",
  },
  {
    cardId: 1129,
    printingId: "repeat_intrusion_patterns_rip-c029",
    collectorNumber: "RIP-C029",
    type: "ice",
    side: "corp",
  },
  {
    cardId: 1114,
    printingId: "repeat_intrusion_patterns_rip-c014",
    collectorNumber: "RIP-C014",
    type: "ice",
    side: "corp",
  },
  {
    cardId: 1120,
    printingId: "repeat_intrusion_patterns_rip-c020",
    collectorNumber: "RIP-C020",
    type: "ice",
    side: "corp",
  },
  {
    cardId: 1121,
    printingId: "repeat_intrusion_patterns_rip-c021",
    collectorNumber: "RIP-C021",
    type: "ice",
    side: "corp",
  },
  {
    cardId: 1124,
    printingId: "repeat_intrusion_patterns_rip-c024",
    collectorNumber: "RIP-C024",
    type: "ice",
    side: "corp",
  },
  {
    cardId: 1123,
    printingId: "repeat_intrusion_patterns_rip-c023",
    collectorNumber: "RIP-C023",
    type: "ice",
    side: "corp",
  },
  {
    cardId: 1125,
    printingId: "repeat_intrusion_patterns_rip-c025",
    collectorNumber: "RIP-C025",
    type: "ice",
    side: "corp",
  },
  {
    cardId: 1136,
    printingId: "repeat_intrusion_patterns_rip-c036",
    collectorNumber: "RIP-C036",
    type: "ice",
    side: "corp",
  },
  {
    cardId: 1140,
    printingId: "repeat_intrusion_patterns_rip-c040",
    collectorNumber: "RIP-C040",
    type: "ice",
    side: "corp",
  },
  {
    cardId: 1138,
    printingId: "repeat_intrusion_patterns_rip-c038",
    collectorNumber: "RIP-C038",
    type: "ice",
    side: "corp",
  },
  {
    cardId: 1143,
    printingId: "repeat_intrusion_patterns_rip-c043",
    collectorNumber: "RIP-C043",
    type: "ice",
    side: "corp",
  },
  {
    cardId: 1149,
    printingId: "repeat_intrusion_patterns_rip-c049",
    collectorNumber: "RIP-C049",
    type: "operation",
    side: "corp",
  },
  {
    cardId: 1154,
    printingId: "repeat_intrusion_patterns_rip-c054",
    collectorNumber: "RIP-C054",
    type: "operation",
    side: "corp",
  },
  {
    cardId: 1155,
    printingId: "repeat_intrusion_patterns_rip-c055",
    collectorNumber: "RIP-C055",
    type: "operation",
    side: "corp",
  },
  {
    cardId: 1156,
    printingId: "repeat_intrusion_patterns_rip-c056",
    collectorNumber: "RIP-C056",
    type: "operation",
    side: "corp",
  },
  {
    cardId: 1159,
    printingId: "repeat_intrusion_patterns_rip-c059",
    collectorNumber: "RIP-C059",
    type: "asset",
    side: "corp",
  },
  {
    cardId: 1141,
    printingId: "repeat_intrusion_patterns_rip-c041",
    collectorNumber: "RIP-C041",
    type: "ice",
    side: "corp",
  },
  {
    cardId: 1107,
    printingId: "repeat_intrusion_patterns_rip-c007",
    collectorNumber: "RIP-C007",
    type: "agenda",
    side: "corp",
  },
  {
    cardId: 1101,
    printingId: "repeat_intrusion_patterns_rip-c001",
    collectorNumber: "RIP-C001",
    type: "agenda",
    side: "corp",
  },
  {
    cardId: 1103,
    printingId: "repeat_intrusion_patterns_rip-c003",
    collectorNumber: "RIP-C003",
    type: "agenda",
    side: "corp",
  },
  {
    cardId: 1104,
    printingId: "repeat_intrusion_patterns_rip-c004",
    collectorNumber: "RIP-C004",
    type: "agenda",
    side: "corp",
  },
  {
    cardId: 1105,
    printingId: "repeat_intrusion_patterns_rip-c005",
    collectorNumber: "RIP-C005",
    type: "agenda",
    side: "corp",
  },
  {
    cardId: 1111,
    printingId: "repeat_intrusion_patterns_rip-c011",
    collectorNumber: "RIP-C011",
    type: "agenda",
    side: "corp",
  },
  {
    cardId: 1177,
    printingId: "repeat_intrusion_patterns_rip-c077",
    collectorNumber: "RIP-C077",
    type: "upgrade",
    side: "corp",
  },
  {
    cardId: 1109,
    printingId: "repeat_intrusion_patterns_rip-c009",
    collectorNumber: "RIP-C009",
    type: "agenda",
    side: "corp",
  },
  {
    cardId: 1169,
    printingId: "repeat_intrusion_patterns_rip-c069",
    collectorNumber: "RIP-C069",
    type: "asset",
    side: "corp",
  },
  {
    cardId: 1170,
    printingId: "repeat_intrusion_patterns_rip-c070",
    collectorNumber: "RIP-C070",
    type: "upgrade",
    side: "corp",
  },
  {
    cardId: 1115,
    printingId: "repeat_intrusion_patterns_rip-c015",
    collectorNumber: "RIP-C015",
    type: "ice",
    side: "corp",
  },
  {
    cardId: 1117,
    printingId: "repeat_intrusion_patterns_rip-c017",
    collectorNumber: "RIP-C017",
    type: "ice",
    side: "corp",
  },
  {
    cardId: 1144,
    printingId: "repeat_intrusion_patterns_rip-c044",
    collectorNumber: "RIP-C044",
    type: "ice",
    side: "corp",
  },
] as const;
const corpCards = [
  { cardId: 1101, quantity: 1 },
  { cardId: 1103, quantity: 1 },
  { cardId: 1104, quantity: 1 },
  { cardId: 1105, quantity: 1 },
  { cardId: 1106, quantity: 1 },
  { cardId: 1107, quantity: 2 },
  { cardId: 1109, quantity: 1 },
  { cardId: 1110, quantity: 1 },
  { cardId: 1111, quantity: 1 },
  { cardId: 1113, quantity: 1 },
  { cardId: 1114, quantity: 1 },
  { cardId: 1116, quantity: 1 },
  { cardId: 1118, quantity: 1 },
  { cardId: 1120, quantity: 1 },
  { cardId: 1121, quantity: 1 },
  { cardId: 1123, quantity: 1 },
  { cardId: 1124, quantity: 1 },
  { cardId: 1125, quantity: 1 },
  { cardId: 1127, quantity: 1 },
  { cardId: 1128, quantity: 1 },
  { cardId: 1129, quantity: 1 },
  { cardId: 1130, quantity: 1 },
  { cardId: 1131, quantity: 1 },
  { cardId: 1132, quantity: 1 },
  { cardId: 1134, quantity: 1 },
  { cardId: 1135, quantity: 1 },
  { cardId: 1136, quantity: 1 },
  { cardId: 1137, quantity: 1 },
  { cardId: 1138, quantity: 1 },
  { cardId: 1140, quantity: 1 },
  { cardId: 1141, quantity: 1 },
  { cardId: 1142, quantity: 1 },

  { cardId: 1145, quantity: 1 },
  { cardId: 1149, quantity: 1 },
  { cardId: 1150, quantity: 1 },
  { cardId: 1160, quantity: 1 },
  { cardId: 1162, quantity: 1 },
  { cardId: 1163, quantity: 1 },
  { cardId: 1166, quantity: 1 },
  { cardId: 1167, quantity: 1 },
  // Keep the 55-card deck in the same agenda-point band. Replaced entries
  // remain covered by catalog, pool, and wrong-side cases above.
  { cardId: 1286, quantity: 1 },
  { cardId: 1287, quantity: 1 },
  { cardId: 1288, quantity: 1 },
  { cardId: 1294, quantity: 1 },
  { cardId: 1295, quantity: 1 },
  { cardId: 1302, quantity: 1 },
  { cardId: 1303, quantity: 1 },
  { cardId: 1304, quantity: 1 },
  { cardId: 1305, quantity: 1 },
  { cardId: 1308, quantity: 1 },
  { cardId: 1309, quantity: 1 },
  { cardId: 1310, quantity: 1 },
  { cardId: 1311, quantity: 1 },
  { cardId: 1312, quantity: 1 },
];
const runnerCards = [
  { cardId: 1178, quantity: 1 },
  { cardId: 1179, quantity: 1 },
  { cardId: 1180, quantity: 1 },
  { cardId: 1181, quantity: 1 },
  { cardId: 1184, quantity: 1 },
  { cardId: 1185, quantity: 1 },
  { cardId: 1186, quantity: 1 },
  { cardId: 1187, quantity: 1 },
  { cardId: 1189, quantity: 1 },
  { cardId: 1192, quantity: 1 },
  { cardId: 1194, quantity: 1 },
  { cardId: 1195, quantity: 1 },
  { cardId: 1196, quantity: 1 },
  { cardId: 1197, quantity: 1 },
  { cardId: 1198, quantity: 7 },
  { cardId: 1199, quantity: 10 },
  { cardId: 1200, quantity: 1 },
  { cardId: 1201, quantity: 1 },
  { cardId: 1202, quantity: 1 },
  { cardId: 1204, quantity: 1 },
  { cardId: 1205, quantity: 1 },
  { cardId: 1207, quantity: 1 },
  { cardId: 1209, quantity: 1 },
  { cardId: 1210, quantity: 1 },
  { cardId: 1211, quantity: 1 },
  { cardId: 1212, quantity: 1 },
  { cardId: 1213, quantity: 1 },
  { cardId: 1214, quantity: 1 },
  { cardId: 1258, quantity: 9 },
  { cardId: 1259, quantity: 1 },
  { cardId: 1260, quantity: 1 },
  { cardId: 1261, quantity: 1 },
  { cardId: 1262, quantity: 1 },
  { cardId: 1263, quantity: 1 },
  { cardId: 1264, quantity: 1 },
  { cardId: 1265, quantity: 1 },
  { cardId: 1266, quantity: 1 },
  { cardId: 1267, quantity: 1 },
  { cardId: 1268, quantity: 1 },
  { cardId: 1269, quantity: 1 },
  { cardId: 1270, quantity: 1 },
  { cardId: 1271, quantity: 1 },
  { cardId: 1272, quantity: 1 },
  { cardId: 1273, quantity: 1 },
  { cardId: 1274, quantity: 1 },
  { cardId: 1275, quantity: 1 },
  { cardId: 1276, quantity: 1 },
  { cardId: 1277, quantity: 1 },
  { cardId: 1278, quantity: 1 },
  { cardId: 1281, quantity: 1 },
  { cardId: 1283, quantity: 1 },
  { cardId: 1284, quantity: 1 },
  { cardId: 1285, quantity: 1 },
  { cardId: 1289, quantity: 1 },
  { cardId: 1290, quantity: 1 },
  { cardId: 1291, quantity: 1 },
  { cardId: 1292, quantity: 1 },
  { cardId: 1293, quantity: 1 },
  { cardId: 1296, quantity: 1 },
  { cardId: 1297, quantity: 1 },
  { cardId: 1298, quantity: 1 },
  { cardId: 1299, quantity: 1 },
  { cardId: 1300, quantity: 1 },
  { cardId: 1306, quantity: 1 },
  { cardId: 1307, quantity: 1 },
  { cardId: 1313, quantity: 1 },
  { cardId: 1314, quantity: 1 },
  { cardId: 1315, quantity: 1 },
];
const sides = ["corp", "runner"] as const;

/** Deliberate Unlimited fixtures: 55 Corp cards with 22 agenda points, 91 Runner cards. */
function draft(side: "corp" | "runner"): EditableDeck {
  return {
    deckId: `rip-integration-${side}`,
    deckVersion: "1",
    name: `RIP integration ${side}`,
    side,
    identityCardId: side === "corp" ? 3 : 587,
    cardPoolSnapshotId: profile.cardPoolSnapshotId,
    formatProfileId: profile.profileId,
    cards: (side === "corp" ? corpCards : runnerCards).map((entry) => ({
      ...entry,
    })),
    createdAt: "2026-12-14",
    updatedAt: "2026-12-14",
  };
}

function snapshots() {
  const context = {
    cardsById,
    profile,
    matchCardPool: cardPool,
    requireAiSupported: true,
  };
  return {
    runnerDeckSnapshot: createDeckSnapshot(draft("runner"), context),
    corpDeckSnapshot: createDeckSnapshot(draft("corp"), context),
  };
}

describe("RIP expansion import: catalog, deck and server integration", () => {
  it("keeps Gladiator distinct from Gladiator 2.0", () => {
    expect(cardsById[1120]?.title).toBe("Gladiator");
    expect(cardsById[1121]?.title).toBe("Gladiator 2.0");
  });

  it("includes RIP through the normal selectable match pool", () => {
    expect(
      SELECTABLE_CARD_SETS.some(
        (set) => set.setId === "repeat-intrusion-patterns",
      ),
    ).toBe(true);
    expect(matchCardPoolSetIds(cardPool)).toEqual([
      "originalset-v1",
      "repeat-intrusion-patterns",
    ]);
  });

  it.each(ripCards)(
    "publishes $cardId with its canonical printing and human/AI support",
    ({ cardId, printingId, collectorNumber, type, side }) => {
      const card = cardsById[cardId]!;
      expect(card).toMatchObject({
        catalogCardId: cardId,
        engineCardId: cardId,
        printingId,
        setId: "repeat-intrusion-patterns",
        side,
        type,
        statuses: {
          human_playable: true,
          ai_supported: true,
          playable: true,
          deck_legal: true,
        },
      });
      const printing = {
        printingId,
        collectorNumber,
        setId: "repeat-intrusion-patterns",
      };
      expect(getPublicPrintingView(printingId)).toMatchObject(printing);
      expect(getPublicCardView(cardId)?.printings).toContainEqual(
        expect.objectContaining(printing),
      );
      expect(card.localizations?.de?.rulesText).toBeTruthy();
    },
  );

  it.each(sides)(
    "validates an immutable supported %s deck and starts its normal Engine game",
    (side) => {
      const pair = snapshots();
      const snapshot =
        side === "corp" ? pair.corpDeckSnapshot : pair.runnerDeckSnapshot;
      const entries = side === "corp" ? corpCards : runnerCards;
      expect(snapshot.validation).toMatchObject({
        ok: true,
        totalCards: side === "corp" ? 55 : 91,
      });
      expect(pair.corpDeckSnapshot.validation.agendaPoints).toBe(22);
      expect(snapshot.immutable).toBe(true);
      expect(
        validateDeckSnapshot(snapshot, {
          cardsById,
          profile,
          matchCardPool: cardPool,
          requireAiSupported: true,
        }).ok,
      ).toBe(true);
      const resolved = resolveParticipantDeckPair(pair, {
        cardPool,
        rulesFormatId: "unlimited",
      });
      expect(
        (side === "corp" ? resolved.corpDeck : resolved.runnerDeck).cards,
      ).toEqual(
        entries.map(({ cardId, quantity }) => ({ id: cardId, quantity })),
      );
      const state = createGameAfterSetup({
        seed: "rip-normal-deck-start",
        corpDeck: resolved.corpDeck,
        runnerDeck: resolved.runnerDeck,
      });
      expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
      for (const { cardId, quantity } of entries) {
        expect(
          Object.values(state.cardInstances).filter(
            (card) => card.definitionId === cardId,
          ),
        ).toHaveLength(quantity);
      }
    },
  );

  it.each(sides)(
    "accepts the selected %s snapshot at the Server AI support gate",
    (side) => {
      const pair = snapshots();
      const setup = resolveParticipantDeckSetup(
        { participantADecks: pair, participantBDecks: pair },
        {
          seed: "rip-selected-ai-deck",
          aiPlayer: "player_b",
          aiRequiredSides: { player_b: [side] },
          aiDeckPolicy: "selected",
          cardPool,
          rulesFormatId: "unlimited",
        },
      );
      expect(
        (side === "corp"
          ? setup.player_b.corpSnapshot
          : setup.player_b.runnerSnapshot
        ).cards,
      ).toEqual(side === "corp" ? corpCards : runnerCards);
    },
  );

  it.each(sides)(
    "creates a normal Server match hosted by %s using both selected snapshots",
    async (side) => {
      const pair = snapshots();
      const storage = new InMemoryMatchStorage();
      const service = new MultiplayerService(storage, {
        tokenSalt: "rip-import-integration",
      });
      const created = await service.createMatch({
        hostSide: side,
        mode: "human_vs_human",
        settings: { cardPool, rulesFormatId: "unlimited" },
        participantADecks: pair,
        participantBDecks: pair,
      });
      const stored = await storage.load(created.matchId);
      expect(stored?.match.settings.cardPool).toBe(cardPool);
      expect(validateGameState(stored!.gameState)).toEqual({
        ok: true,
        errors: [],
      });
      for (const { cardId, quantity } of [...corpCards, ...runnerCards]) {
        expect(
          Object.values(stored!.gameState.cardInstances).filter(
            (card) => card.definitionId === cardId,
          ),
        ).toHaveLength(quantity);
      }
    },
  );

  it.each(sides)(
    "rejects the new %s entries and the Server snapshot when RIP is disabled",
    (side) => {
      const withoutRip = matchCardPoolFromSelection({
        "originalset-v1": true,
        "repeat-intrusion-patterns": false,
      });
      const entries = side === "corp" ? corpCards : runnerCards;
      const validation = validateEditableDeck(draft(side), {
        cardsById,
        profile,
        matchCardPool: withoutRip,
      });
      expect(validation.ok).toBe(false);
      expect(
        validation.issues
          .filter((issue) => issue.code === "card_outside_pool")
          .sort(
            (left, right) => Number(left.params.cardId) - Number(right.params.cardId),
          ),
      ).toEqual(
        entries
          .map(({ cardId }) => ({
            code: "card_outside_pool",
            params: { cardId },
            severity: "error",
          }))
          .sort((left, right) => left.params.cardId - right.params.cardId),
      );
      expect(() =>
        resolveParticipantDeckPair(snapshots(), {
          cardPool: withoutRip,
          rulesFormatId: "unlimited",
        }),
      ).toThrow("deck_snapshot_card_pool_mismatch");
    },
  );

  it.each(ripCards)(
    "rejects $side card $cardId in an opposing deck at deck and Server boundaries",
    ({ cardId, side }) => {
      const wrongSide = side === "corp" ? "runner" : "corp";
      const wrongDeck = draft(wrongSide);
      wrongDeck.cards.find((entry) => entry.quantity > 1)!.quantity -= 1;
      wrongDeck.cards.push({ cardId, quantity: 1 });
      const invalid = createDeckSnapshot(wrongDeck, {
        cardsById,
        profile,
        matchCardPool: cardPool,
      });
      expect(invalid.validation.ok).toBe(false);
      expect(invalid.validation.issues).toContainEqual({
        code: "wrong_side_card",
        params: { cardId },
        severity: "error",
      });
      const pair = snapshots();
      const slot =
        wrongSide === "corp" ? "corpDeckSnapshot" : "runnerDeckSnapshot";
      expect(() =>
        resolveParticipantDeckPair(
          { ...pair, [slot]: invalid },
          { cardPool, rulesFormatId: "unlimited" },
        ),
      ).toThrow("deck_snapshot_not_validated");
      // A caller's cached success flag cannot bypass current Server validation.
      const forged = {
        ...invalid,
        validation: pair[slot].validation,
      };
      expect(() =>
        resolveParticipantDeckPair(
          { ...pair, [slot]: forged },
          { cardPool, rulesFormatId: "unlimited" },
        ),
      ).toThrow("deck_snapshot_invalid");
    },
  );

  it.each(sides)(
    "rejects assigning the valid %s snapshot to the opposing slot",
    (side) => {
      const pair = snapshots();
      const slot = side === "corp" ? "runnerDeckSnapshot" : "corpDeckSnapshot";
      const snapshot =
        side === "corp" ? pair.corpDeckSnapshot : pair.runnerDeckSnapshot;
      expect(() =>
        resolveParticipantDeckPair(
          { ...pair, [slot]: snapshot },
          { cardPool, rulesFormatId: "unlimited" },
        ),
      ).toThrow("deck_snapshot_wrong_side");
    },
  );
});
