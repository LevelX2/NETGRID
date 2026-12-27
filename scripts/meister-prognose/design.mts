import assert from "node:assert/strict";
import { hash, prepare, maxActions } from "../corp-paired-decks.mts";

// Only public development decks of DOT-001. Check their multiset, side and
// identity, independently of catalogue name or current deck metadata.
const lists = {
  train: {
    corp: [
      [
        "asdi-corporate-war",
        "standard_corp_trq10_a3_2",
        "cef0da7ad408985a088f88c1eea27af197fad016952a18756ea66c463304800a",
      ],
      [
        "classic-control-grid",
        "standard_classic_corp_superserum_control_grid_2026_07_01",
        "0fea56364843a43234261281535f654863119b3d122c454e1998e636d917b4e7",
      ],
      [
        "ivory-bastion",
        "standard_corp_ivory_bastion",
        "c926090999cbc26072b4e68692b68ab38a786ef5b02bc72c677736716fb2b2e3",
      ],
      [
        "rent-war-engine",
        "standard_corp_rent_to_own_war_engine",
        "2c1247b5575a619891c3dc895a76c3f83035ac54171275f22c1acd215b5e929e",
      ],
      [
        "speed-rush",
        "standard_corp_original_speed_v10",
        "2cae172a56c27bd1ccf79ede6a7fce5df40ae6302ec4e3cc06b3bef18441e026",
      ],
      [
        "universal-advance",
        "standard_corp_universal_fast_advance",
        "afb28f037670403b86127459214e6eb5547c67d0719fe08461058e65cf8ca6ea",
      ],
    ],
    runner: [
      [
        "blink-pressure",
        "standard_runner_blink_pressure_rig",
        "56c41bd0bfe185e3353262ee2cfc8bd3068b555f98a972c8351945087b8243e0",
      ],
      [
        "classic-prep",
        "standard_classic_runner_prep_economy_pressure_2026_07_01",
        "9dbf667cdecf1b9734880875b9c5bc0627d70bb7b6ab38e7648287f5a03327a2",
      ],
      [
        "ice-destruction",
        "standard_runner_ice_destruction_runner",
        "59f33eebf9a605785d785892344bb2b290eddcda227452f6e228a8395ed27600",
      ],
      [
        "market-engine",
        "standard_runner_deep_market_engine",
        "901c31415596530c0b574b20d88a44f92f6781485e456f8abc9fc03c75b76c10",
      ],
      [
        "rd-express",
        "standard_runner_rd_express",
        "811bb70715f6231dbf5d3881eac78f67dd60b548581451fae0c93b4e7dd6ed8a",
      ],
      [
        "trq-drone",
        "standard_runner_trq15_a3_3",
        "be7810dde045626a906ce3a64ae5b3a8683053d3b190dde1a24ec10ec2bfc9e3",
      ],
    ],
  },
  validation: {
    corp: [
      [
        "chrome-overadvance",
        "standard_corp_chrome_rush_bureau",
        "4a94f0f4b8bcdfa30df57c6f044475607e4e33d8d76788661038feca08f0f4ff",
      ],
      [
        "proteus-hidden-node",
        "standard_proteus_corp_hidden_node_control_2026_05_25",
        "027942c1278de7b8b9920fc59af5b56f28ff63ea37635fb8ad7fc2d22c49d48b",
      ],
      [
        "tycho-ice-stack",
        "standard_corp_tycho_ice_stack",
        "51ad91fb73f5a0d9bf9af48cc556dd03b8d99c8993f7fd4f342b98c15fb4068d",
      ],
    ],
    runner: [
      [
        "breaker-toolbox",
        "standard_proteus_runner_breaker_lab_2026_05_25",
        "a417d3821ef70380f37f99a5781f4d03e7bf7584f95e6185ce984ce724e24ac5",
      ],
      [
        "mystery-box",
        "standard_runner_trq25_p2r_1",
        "d803fd6af1ce7dba8acd4780a17df87d9c008c027ac77c233c90b3255009f7fe",
      ],
    ],
  },
  final: {
    corp: [
      [
        "classic-deflection",
        "standard_classic_corp_remote_lab_deflection_2026_07_01",
        "245b6182a71d76d77977cb6488f1c43a4bfeaa6916366b08c413a8ad2cf06fa8",
      ],
      [
        "shadoe-tags",
        "standard_corp_shadoe_tag_bag",
        "5bbedd1bb1aca5947f3072c4dd1dd83e5f3afcf5fc982ba8b82c72f6c26a348d",
      ],
      [
        "variable-proteus-ice",
        "standard_proteus_corp_variable_ice_gauntlet_2026_05_25",
        "97d899fc48926f4d6dcd05d18b4b1cb93eb8f4292c816563cd7dfc777074edc3",
      ],
    ],
    runner: [
      [
        "hq-bit-denial",
        "standard_runner_bit_denial_lock",
        "ef470c4f4963d702d34bcc1109a8e849e685821b0673e6b9f0dbb9d83318f740",
      ],
      [
        "stealth-interface",
        "standard_runner_stealth_interface_starter",
        "eab4cb6876b60af35f4b3584ea9d2492562dfc5e53108845e05aa82d6dae741d",
      ],
    ],
  },
} as const;

export type Split = keyof typeof lists;
type Side = "corp" | "runner";
export const base = "644be6a61cfdc8fc1fdc27315fd1c509f0441c99";
const domain = "meister-position-dec-2026-v1";
export const settings = {
  maxActions,
  agendaPointsToWin: 7,
  rulesFormatId: "unlimited",
  corpDifficulty: "hard",
  runnerDifficulty: "hard",
  replayPolicy: "always",
} as const;
const partitions = ["train", "validation", "final"] as const;

export function catalog() {
  const decks = new Map<string, ReturnType<typeof prepare>>();
  const fingerprints = new Set<string>();
  for (const p of partitions)
    for (const side of ["corp", "runner"] as const) {
      for (const [family, id, expected] of lists[p][side]) {
        const current = prepare(id);
        assert.equal(current.side, side);
        assert.equal(
          current.contentHash,
          expected,
          `development deck changed: ${id}`,
        );
        assert(
          !decks.has(family) && !fingerprints.has(expected),
          "family overlap",
        );
        decks.set(family, current);
        fingerprints.add(expected);
      }
    }
  return decks;
}

function start(p: Split, index: number, mode: Split | "check" | "known" = p) {
  const { corp, runner } = lists[p];
  const c = index % corp.length;
  const r = (c + Math.floor(index / corp.length)) % runner.length;
  const id = [domain, mode, String(index + 1).padStart(3, "0")].join("-");
  return {
    id,
    split: mode,
    corp: corp[c]![0],
    runner: runner[r]![0],
    seed: hash(["engine", id]),
    simulationRngSeed: hash(["simulation", id]),
  };
}
export type Start = ReturnType<typeof start>;

export function design() {
  const decks = catalog();
  const deckInfo = Object.fromEntries(
    [...decks].map(([family, d]) => [
      family,
      {
        side: d.side,
        deck: d.snapshot.sourceDeckId,
        version: d.version,
        hash: d.snapshot.deckHash,
        content: d.contentHash,
      },
    ]),
  );
  const starts = [
    ...partitions.flatMap((p) =>
      Array.from({ length: p === "train" ? 500 : 200 }, (_, i) => start(p, i)),
    ),
    ...Array.from({ length: 100 }, (_, i) => start("train", i, "known")),
  ];
  const checks = [start("train", 0, "check"), start("train", 2, "check")];
  const all = [...starts, ...checks];
  assert.equal(
    new Set(all.flatMap((s) => [s.seed, s.simulationRngSeed])).size,
    2 * all.length,
  );
  return { domain, base, settings, deckInfo, starts, checks };
}

export function bind(start: Start, decks: ReturnType<typeof catalog>) {
  function one(side: Side) {
    const d = decks.get(start[side]);
    assert(d && d.side === side, "unbound deck");
    return d.snapshot;
  }
  return { corp: one("corp"), runner: one("runner") };
}
