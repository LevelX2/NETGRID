import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { addRunnerHandCard } from "../electronic-interference/fixture";
import { DEMO_DECKS } from "../../../packages/shared/src";
import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src";
import {
  apply,
  installRunnerProgramCopyForTest,
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export const trodesDefinitionId = 1279;
export const apIceDefinitionId = 11;
export const codeGateDefinitionId = 456;

export function trodesFixture() {
  let s = createGameAfterSetup({
    seed: "rip-skin-inductance-trodes",
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: trodesDefinitionId, quantity: 1 },
      ],
    },
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: apIceDefinitionId, quantity: 1 },
        { id: codeGateDefinitionId, quantity: 1 },
      ],
    },
  });
  s = apply(s, "corp", (a) => a.type === "mandatory_draw");
  s = toRunnerTurnFromCorpMain(s);
  s.runner.credits = 8;
  s.corp.credits = 10;
  s.runner.clicks = 4;
  const source = moveRunnerCardCopyToGrip(s, trodesDefinitionId);
  const codeGate = putCorpIceOnServer(s, "rd", codeGateDefinitionId);
  const ap = putCorpIceOnServer(s, "rd", apIceDefinitionId);
  s.cardInstances[ap]!.faceup = true;
  s.cardInstances[ap]!.rezzed = true;
  return {
    source,
    codeGate,
    ap,
    initial: s,
    installed: apply(
      s,
      "runner",
      (a) => a.type === "install_card" && a.source === source,
    ),
  };
}

export function protectedRunOffer(
  state: ReturnType<typeof trodesFixture>["initial"],
  source: string,
) {
  return getLegalActions(state, "runner").find(
    (a) =>
      a.type === "activated_card_ability" &&
      a.source === source &&
      a.payload?.serverId === "rd",
  );
}

export function trodesScoringFixture(apFort: boolean) {
  const f = trodesFixture();
  const s = f.installed;
  s.agendaPointsToWin = 2;
  s.runner.clicks = 1;
  s.runner.credits = 3;
  for (const cardId of s.runner.grip.slice()) {
    removeFromAllZones(s, cardId);
    s.runner.heap.push(cardId);
    Object.assign(s.cardInstances[cardId]!, {
      zone: { side: "runner", zone: "heap" },
      faceup: true,
    });
  }
  addRunnerHandCard(s, "trodes-buffer-one", 222);
  addRunnerHandCard(s, "trodes-buffer-two", 223);

  const target = "r3";
  s.corp.servers.push({
    id: target,
    kind: "remote",
    label: "Remote 3",
    ice: [],
    root: [],
  });
  const agenda = addCorpCardToHqForTest(s, 588, "trodes-visible-agenda");
  removeFromAllZones(s, agenda);
  s.corp.servers.find(({ id }) => id === target)!.root.push(agenda);
  Object.assign(s.cardInstances[agenda]!, {
    faceup: true,
    rezzed: false,
    zone: { side: "corp", zone: "serverRoot", serverId: target },
  });
  const iceDefinitionId = apFort ? 1218 : 491;
  addCorpCardToHqForTest(s, iceDefinitionId, "trodes-visible-ice");
  const ice = putCorpIceOnServer(s, target, iceDefinitionId);
  Object.assign(s.cardInstances[ice]!, {
    faceup: true,
    rezzed: true,
    ...(apFort ? {} : { strengthModifier: 1 }),
  });
  if (!apFort) {
    addRunnerHandCard(s, "trodes-worm", 286);
    installRunnerProgramCopyForTest(s, 286);
  }
  return { ...f, state: s, agenda, target, ice, iceDefinitionId };
}

export function trodesDamageAccessFixture() {
  const f = trodesFixture();
  const s = f.installed;
  removeFromAllZones(s, f.codeGate);
  s.corp.hq.push(f.codeGate);
  Object.assign(s.cardInstances[f.codeGate]!, {
    zone: { side: "corp", zone: "hq" },
    rezzed: false,
    faceup: false,
  });
  const fetal = addCorpCardToHqForTest(s, 62, "trodes-fetal-agenda");
  removeFromAllZones(s, fetal);
  s.corp.rd.unshift(fetal);
  Object.assign(s.cardInstances[fetal]!, {
    zone: { side: "corp", zone: "rd" },
    rezzed: false,
    faceup: false,
  });
  return { ...f, state: s, fetal };
}
