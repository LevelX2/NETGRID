import type { GameState } from "../../packages/shared/src/index";
import {
  createGameAfterSetup,
  getLegalActions,
} from "../../packages/engine/src/index";
import {
  MECHANIC_SMOKE_DECKS,
  apply,
  applyChoice,
  installRunnerHardwareForTest,
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
  putCorpRootInRemote,
  scoreCorpAgendaForTest,
  setCardCounterForTest,
  toRunnerTurn,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { setGripCount } from "../../packages/engine/src/test-fixtures/first-damage-reward-fixture";
import { removeFromAllZones } from "../../packages/engine/src/game/state/zone-mutation";

// Independent CardSpec expectations: definition, damage, type.
export const markers = {
  cerberus: [439, 2, "net"],
  mastiff: [467, 1, "core"],
  baskerville: [9, 2, "net"],
  yank: [1004, 1, "core"],
  tangle: [1005, 3, "net"],
} as const;
export type Marker = keyof typeof markers;
export const kinds = Object.keys(markers) as Marker[];
export interface Setup {
  kind?: Marker;
  hand?: number;
  count?: number;
  copies?: number;
  hardware?: number;
  install?: number[];
  ice?: boolean;
  tax?: boolean;
  agendas?: number[];
  hold?: boolean;
  acquire?: boolean;
}
export function markerFixture({
  kind = "cerberus",
  hand = markers[kind][1] * 2 - 1,
  count = 2,
  copies = 1,
  hardware,
  install = [],
  ice = true,
  tax = false,
  agendas = [],
  hold = false,
  acquire = false,
}: Setup = {}) {
  const { runner, corp } = MECHANIC_SMOKE_DECKS.damagePrevention;
  const source = markers[kind][0];
  const cards = [...Array<number>(copies).fill(732), ...install];
  const extras = [...new Set([732, ...install])].filter(
    (id) =>
      id === 732 ||
      cards.filter((x) => x === id).length >
        (runner.cards.find((c) => c.id === id)?.quantity ?? 0),
  );
  const guard = kind === "yank" || kind === "tangle" ? 439 : source;
  const additions = [
    acquire ? source : guard,
    ...(tax ? [525] : []),
    ...agendas,
  ];
  let s = toRunnerTurn(
    createGameAfterSetup({
      seed: acquire ? "lion2-a-yank" : `spotcheck-${kind}-preventable-sources`,
      agendaPointsToWin: 99,
      runnerDeck: {
        ...runner,
        cards: [
          ...runner.cards.filter((c) => !extras.includes(c.id)),
          ...extras.map((id) => ({
            id,
            quantity: Math.max(1, cards.filter((c) => c === id).length),
          })),
        ],
      },
      corpDeck: {
        ...corp,
        id: `spotcheck_${kind}_preventable_sources_corp`,
        cards: [
          ...corp.cards.filter((c) => !additions.includes(c.id)),
          ...[...new Set(additions)].map((id) => ({
            id,
            quantity:
              acquire && id === source
                ? 2
                : additions.filter((c) => c === id).length,
          })),
        ],
      },
    }),
  );
  s.runner.credits = 40;
  for (const id of cards) {
    const card = moveRunnerCardCopyToGrip(s, id);
    s = apply(
      s,
      "runner",
      (a) => a.type === "install_card" && a.source === card,
    );
  }
  if (hardware) installRunnerHardwareForTest(s, hardware);
  if (tax)
    Object.assign(s.cardInstances[putCorpRootInRemote(s, 525)]!, {
      faceup: true,
      rezzed: true,
    });
  for (const id of agendas) scoreCorpAgendaForTest(s, id);
  setGripCount(s, hand);
  if (acquire) {
    for (const [id, c] of Object.entries(s.cardInstances)) {
      if (c.definitionId !== source) continue;
      removeFromAllZones(s, id);
      s.corp.rd.unshift(id);
      c.zone = { side: "corp", zone: "rd" };
      c.faceup = false;
    }
  } else {
    if (count) setCardCounterForTest(s, s.runner.identity, kind, count);
    if (ice) putCorpIceOnServer(s, "rd", guard);
  }
  if (hold) s.reinforcedWindowHold = { runner: true };
  return s;
}
export const start = (s: GameState, fort = "rd") =>
  apply(
    s,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === fort,
  );
export function answer(s: GameState, option: string) {
  const choice = s.pendingChoice;
  const selected = choice?.options.find((o) =>
    option === "use"
      ? o.id !== "pass"
      : option === "order"
        ? String(o.value).startsWith("card_implementation:")
        : o.id === option,
  );
  if (!choice || !selected)
    throw Error(JSON.stringify([option, choice?.source, choice?.options]));
  return applyChoice(s, choice.side, selected.id);
}
export function steps(s: GameState, ...options: string[]) {
  return options.reduce(answer, s);
}
export const offers = (s: GameState) =>
  getLegalActions(s, s.activeSide).map((a) => a.type);
export const packets = (s: GameState) =>
  s.eventLog
    .at(-1)!
    .publicPayload.resolvedEffects?.filter(
      (e) => e.reason === "runner_counter_run_start_damage",
    ) ?? [];

export function concealedPair(hold: boolean) {
  const a = markerFixture({ hold });
  if (hold) a.reinforcedWindowHold = { runner: true, corp: false };
  for (const d of [397, 373]) {
    const index = a.runner.stack.findIndex(
      (id) => a.cardInstances[id]!.definitionId === d,
    );
    if (index < 0) throw Error("missing_hidden_card_" + d);
    a.runner.stack.unshift(a.runner.stack.splice(index, 1)[0]!);
  }
  const b = structuredClone(a);
  [b.runner.stack[0], b.runner.stack[1]] = [
    b.runner.stack[1]!,
    b.runner.stack[0]!,
  ];
  return [a, b] as const;
}
