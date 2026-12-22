import type {
  CorpTurnForecast,
  CorpTurnOption,
  CorpTurnStep,
} from "@netgrid/engine";
import type { LegalAction, VisibleCard } from "@netgrid/shared";
import type { AiDecisionInputWithDeckCapabilities } from "../runtime/ai-decision-input-types";
import { projectCorpPosition } from "../simulation/corp-position-features";
import { beginCorpObservation } from "./corp-decision-observation";
import type { PlanCheck } from "./corp-position-search";
import type {
  CorpStrategicContext,
  CorpStrategySources,
  describeStrategyLine,
} from "./corp-strategic-offers";

type Entry = ReturnType<typeof describeStrategyLine>;
type Board = Extract<CorpTurnStep, { known: true }>["view"];
type Site = Board["servers"][number]["id"];
type FixtureKind =
  | "late_better"
  | "agenda_after_ice"
  | "score_before_install"
  | "wrong_binding"
  | "open_window"
  | "depth_limit"
  | "budget_24"
  | "budget_over_24";
const version = 50;
const sites = ["hq", "rd", "archives", "r1", "r2"] as const;
const card = (
  id: string,
  type: NonNullable<VisibleCard["type"]>,
  definitionId: number,
  title = id,
): VisibleCard => ({
  instanceId: id,
  known: true,
  type,
  definitionId,
  title,
  side: "corp",
});
const agenda = (id: string) => ({
  ...card(id, "agenda", 656),
  advancementRequirement: 4,
  advancementCounters: 0,
  agendaPoints: 2,
});
const ice = (id: string) => card(id, "ice", 622, "Boreas");
const blankSites = (): Board["servers"] =>
  sites.map((id) => ({ id, label: id, ice: [], root: [] }));
function board(
  clicks: number,
  credits: number,
  options: {
    at?: number;
    hand?: VisibleCard[];
    sites?: Board["servers"];
    scored?: VisibleCard[];
    archives?: VisibleCard[];
    points?: number;
  } = {},
): Board {
  const at = version + (options.at ?? 0);
  return {
    rulesFormatId: "revised_constructed",
    rulesFormatRevision: "classic-2026-12-06",
    side: "corp",
    activeSide: "corp",
    phase: "corp_action_phase",
    timingPoint: "corp_action.main",
    stateVersion: at,
    turnSerial: 8,
    winner: null,
    agendaPointsToWin: 7,
    own: {
      identity: card("corp", "identity", 3),
      credits,
      clicks,
      agendaPoints: options.points ?? 0,
      gripOrHq: options.hand ?? [],
      stackOrRdCount: 0,
      heapOrArchives: options.archives ?? [],
      scoreArea: options.scored ?? [],
      maxHandSize: 5,
      tags: 0,
      corpFutureFlexibleClicks: [3, 3],
    },
    opponent: {
      identity: { ...card("runner", "identity", 1), side: "runner" },
      clicks: 4,
      credits: 5,
      agendaPoints: 0,
      tags: 0,
      handCount: 5,
      maxHandSize: 5,
      deckCount: 30,
      discardCount: 0,
      scoreArea: [],
      rig: [],
    },
    servers: quoteSites(
      replaceSite(options.sites ?? blankSites(), "archives", {
        root: options.archives ?? [],
      }),
      at,
    ),
    corpCentralAccessQuotes: (["hq", "rd"] as const).map((serverId) => ({
      serverId,
      stateVersion: at,
      complete: true,
      effectiveAccessCount: 1,
      isMultiaccess: false,
      sourceDefinitionIds: [],
      serverBoundEffects: [],
    })),
  };
}
function quoteSites(s: Board["servers"], state: number): Board["servers"] {
  return s.map((site) => ({
    ...site,
    root: site.root.map((a) =>
      a.type !== "agenda" || site.id === "archives"
        ? a
        : {
            ...a,
            scoreContinuationQuote: {
              context: "installed_agenda",
              serverId: site.id,
              agendaCardId: a.instanceId,
              expiresAtStateVersion: state,
              complete: false,
              reason: "not_completable_next_corp_turn",
            },
          },
    ),
  }));
}
function runnerWindow(
  view: Board,
  open = false,
): Extract<CorpTurnStep, { known: true }>["runnerWindow"] {
  if (open) return { complete: false, reason: "pending_resolution" };
  const stateVersion = view.stateVersion + 1;
  return {
    complete: true,
    additionalActions: 1,
    projectedView: {
      ...view,
      stateVersion,
      activeSide: "runner",
      phase: "runner_action_phase",
      timingPoint: "runner_action.main",
      servers: quoteSites(view.servers, stateVersion),
      own: { ...view.own, clicks: 0 },
      corpCentralAccessQuotes:
        view.corpCentralAccessQuotes?.map((q) => ({ ...q, stateVersion })) ??
        [],
    },
  };
}
function step(
  view: Board,
  continuations: readonly CorpTurnOption[] = [],
  extras: {
    activation?: CorpTurnOption["activation"];
    open?: true;
  } = {},
): CorpTurnStep {
  return {
    known: true,
    view,
    continuations,
    terminal: false,
    runnerWindow: runnerWindow(view, extras.open),
    ...(extras.activation ? { activation: extras.activation } : {}),
  };
}
function action(
  id: string,
  type: LegalAction["type"],
  source: string,
  site: Site | "new_remote" | null,
  clicks: number,
  credits: number,
  placement?: "ice" | "root",
): LegalAction {
  return {
    actionId: id,
    type,
    source,
    side: "corp",
    timingPoint: "corp_action.main",
    expiresAtStateVersion: version,
    label: id,
    visibility: "private_to_actor",
    costs: [{ clicks, credits }],
    targetRequirements: [],
    ...(site
      ? { payload: { serverId: site, ...(placement ? { placement } : {}) } }
      : {}),
  };
}
function move(
  id: string,
  type: LegalAction["type"],
  source: string,
  server: Site | "new_remote" | null,
  clicks: number,
  credits: number,
  project: () => CorpTurnStep,
): CorpTurnOption {
  return {
    type,
    source,
    server,
    clicks,
    credits,
    project,
    matches: (a) =>
      a.actionId === id &&
      a.side === "corp" &&
      a.timingPoint === "corp_action.main" &&
      a.type === type &&
      a.source === source &&
      (a.payload?.serverId ?? null) === server,
  };
}
// Other offer DTO fields are deliberately irrelevant to positionOutlooks.
// It still consumes the real current LegalAction, offer and recipient keys.
function entry(
  a: LegalAction,
  opts: {
    role?: Entry["option"]["role"];
    provider?: Entry["option"]["provider"];
    recipient?: NonNullable<Entry["recipient"]>;
  } = {},
): Entry {
  return {
    binding: {
      action: a.actionId,
      candidate: "candidate:" + a.actionId,
      need: opts.recipient ? "protect:" + opts.recipient.agenda : null,
    },
    recipient: opts.recipient,
    option: {
      role: opts.role ?? "economy",
      provider: opts.provider ?? "economy",
      immediate: {
        clicks: a.costs[0]?.clicks ?? 0,
        credits: a.costs[0]?.credits ?? 0,
      },
      ...(opts.recipient && opts.provider === "defense"
        ? {
            score: { points: 2, afterDefense: null },
            defense: { kind: "score_protection_install" },
          }
        : {}),
    },
  } as Entry;
}
function replaceSite(
  b: Board["servers"],
  id: Site,
  patch: Partial<Board["servers"][number]>,
) {
  return b.map((server) =>
    server.id === id ? { ...server, ...patch } : server,
  );
}

// Fresh forecasts per run avoid sharing the experiment's private memo table.
export function corpSearchOrderFixture(kind: FixtureKind | "funded_payout") {
  let start: Board;
  const roots: {
    action: LegalAction;
    entry: Entry;
    projection: () => CorpTurnStep;
  }[] = [];
  const checked: { head: string; pathDepth: number; provider: string }[] = [];
  const projected: string[] = [];
  const add = (a: LegalAction, p: () => CorpTurnStep, e = entry(a)) =>
    roots.push({
      action: a,
      entry: e,
      projection: () => {
        projected.push(a.actionId);
        return p();
      },
    });
  const follow = (
    id: string,
    type: LegalAction["type"],
    source: string,
    site: Site | "new_remote" | null,
    clicks: number,
    credits: number,
    p: () => CorpTurnStep,
  ) =>
    move(id, type, source, site, clicks, credits, () => {
      projected.push(id);
      return p();
    });

  if (
    kind === "agenda_after_ice" ||
    kind === "wrong_binding" ||
    kind === "score_before_install"
  ) {
    const copies = [agenda("agenda-a"), agenda("agenda-b")];
    const ready = { ...agenda("ready"), advancementCounters: 4 };
    const defenses = [ice("ice-a"), ice("ice-b")];
    const hand = [...copies, ...defenses];
    const initialSites =
      kind === "agenda_after_ice"
        ? blankSites().filter((site) => site.id !== "r1")
        : kind === "score_before_install"
          ? replaceSite(blankSites(), "r2", { root: [ready] })
          : blankSites();
    start = board(2, 5, { hand, sites: initialSites });
    for (const [i, id] of (["r1", "r2"] as const).entries()) {
      if (kind !== "agenda_after_ice" && i === 1) break;
      const a = copies[i]!,
        b = copies[1 - i]!,
        shield = defenses[i]!;
      const requested =
        kind === "agenda_after_ice" && i === 0 ? "new_remote" : id;
      const sites = requested === "new_remote" ? blankSites() : initialSites;
      const postSites = replaceSite(sites, id, { ice: [shield] });
      const remaining = hand.filter((c) => c !== shield);
      const followBoard = (agendaCard: VisibleCard) =>
        board(0, 5, {
          at: 2,
          hand: remaining.filter((c) => c !== agendaCard),
          sites: replaceSite(postSites, id, { root: [agendaCard] }),
        });
      const head = action(
        "protect:" + id,
        "install_card",
        shield.instanceId,
        requested,
        1,
        0,
        "ice",
      );
      add(
        head,
        () =>
          step(board(1, 5, { at: 1, hand: remaining, sites: postSites }), [
            ...(kind === "score_before_install"
              ? [
                  follow(
                    "score-ready",
                    "score_agenda",
                    ready.instanceId,
                    "r2",
                    0,
                    0,
                    () =>
                      step(
                        board(1, 5, {
                          at: 2,
                          hand: remaining,
                          sites: replaceSite(postSites, "r2", { root: [] }),
                          scored: [ready],
                          points: ready.agendaPoints,
                        }),
                      ),
                  ),
                ]
              : []),
            follow(
              "install:" + b.instanceId + ":" + id,
              "install_card",
              b.instanceId,
              id,
              1,
              0,
              () => step(followBoard(b)),
            ),
            follow(
              "install:" + a.instanceId + ":" + id,
              "install_card",
              a.instanceId,
              id,
              1,
              0,
              () => step(followBoard(a)),
            ),
            ...(kind === "agenda_after_ice"
              ? [
                  follow(
                    "gain-instead-of-install:" + id,
                    "gain_credit",
                    "credits",
                    null,
                    1,
                    0,
                    () =>
                      step(
                        board(0, 6, {
                          at: 2,
                          hand: remaining,
                          sites: postSites,
                        }),
                      ),
                  ),
                ]
              : []),
          ]),
        entry(head, {
          role: "score",
          provider: "defense",
          recipient: { agenda: a.instanceId, site: requested },
        }),
      );
    }
  } else if (kind === "late_better") {
    const a = { ...agenda("agenda-a"), advancementCounters: 3 };
    const installed = replaceSite(blankSites(), "r1", { root: [a] });
    const op = card("late-money", "operation", 493, "Accounts Receivable");
    const rivals = ["income-side-a", "income-side-b"].map((id) =>
      card(id, "operation", 493, "Accounts Receivable"),
    );
    const hand = [op, ...rivals];
    start = board(3, 5, { hand, sites: installed });
    const a2 = { ...a, advancementCounters: 4 };
    const ready = replaceSite(installed, "r1", { root: [a2] });
    const advance = follow(
      "advance:agenda-a",
      "advance_card",
      a.instanceId,
      "r1",
      1,
      1,
      () =>
        step(board(1, 5, { at: 2, hand, sites: ready }), [
          follow(
            "score:agenda-a",
            "score_agenda",
            a.instanceId,
            "r1",
            0,
            0,
            () =>
              step(
                board(1, 5, {
                  at: 3,
                  scored: [a2],
                  points: a.agendaPoints,
                  hand,
                }),
                [
                  follow(
                    "spend-last-click",
                    "gain_credit",
                    "credits",
                    null,
                    1,
                    0,
                    () =>
                      step(
                        board(0, 6, {
                          at: 4,
                          scored: [a2],
                          points: a.agendaPoints,
                          hand,
                        }),
                      ),
                  ),
                ],
              ),
          ),
        ]),
    );
    const cashFirst = (
      at: number,
      cash: number,
      left: number,
      consumed: VisibleCard,
      branchy = false,
    ): CorpTurnStep => {
      const remaining = hand.filter((c) => c !== consumed);
      const next = left
        ? [
            follow(
              consumed.instanceId + ":cash-click:" + at,
              "gain_credit",
              "credits",
              null,
              1,
              0,
              () => cashFirst(at + 1, cash + 1, left - 1, consumed, branchy),
            ),
          ]
        : [];
      if (branchy && left > 0)
        next.push(
          follow(
            consumed.instanceId + ":advance:" + at,
            "advance_card",
            a.instanceId,
            "r1",
            1,
            1,
            () => {
              const after = board(left - 1, cash - 1, {
                at: at + 1,
                hand: remaining,
                archives: [consumed],
                sites: ready,
              });
              return step(after, [
                follow(
                  consumed.instanceId + ":score-after-advance:" + at,
                  "score_agenda",
                  a.instanceId,
                  "r1",
                  0,
                  0,
                  () =>
                    step(
                      board(left - 1, cash - 1, {
                        at: at + 2,
                        hand: remaining,
                        archives: [consumed],
                        scored: [a2],
                        points: a.agendaPoints,
                      }),
                      left > 1
                        ? [
                            follow(
                              consumed.instanceId + ":after-score:" + at,
                              "gain_credit",
                              "credits",
                              null,
                              1,
                              0,
                              () =>
                                step(
                                  board(0, cash, {
                                    at: at + 3,
                                    hand: remaining,
                                    archives: [consumed],
                                    scored: [a2],
                                    points: a.agendaPoints,
                                  }),
                                ),
                            ),
                          ]
                        : [],
                    ),
                ),
                ...(left > 1
                  ? [
                      follow(
                        consumed.instanceId + ":instead-of-score:" + at,
                        "gain_credit",
                        "credits",
                        null,
                        1,
                        0,
                        () =>
                          step(
                            board(0, cash, {
                              at: at + 2,
                              hand: remaining,
                              archives: [consumed],
                              sites: ready,
                            }),
                          ),
                      ),
                    ]
                  : []),
              ]);
            },
          ),
        );
      return step(
        board(left, cash, {
          at,
          hand: remaining,
          archives: [consumed],
          sites: installed,
        }),
        next,
      );
    };
    add(action("gain", "gain_credit", "credits", null, 1, 0), () =>
      step(board(2, 6, { at: 1, hand, sites: installed }), [
        advance,
        follow("late-money", "play_operation", op.instanceId, null, 1, 5, () =>
          cashFirst(2, 10, 1, op),
        ),
      ]),
    );
    for (const candidate of hand) {
      add(
        action(
          candidate.instanceId,
          "play_operation",
          candidate.instanceId,
          null,
          1,
          5,
        ),
        () => cashFirst(1, 9, 2, candidate, true),
      );
    }
    function advanced(
      at: number,
      cash: number,
      left: number,
      didScore = false,
    ): CorpTurnStep {
      const next = left
        ? [
            follow(
              "initial-advance:cash:" + at + ":" + String(didScore),
              "gain_credit",
              "credits",
              null,
              1,
              0,
              () => advanced(at + 1, cash + 1, left - 1, didScore),
            ),
          ]
        : [];
      if (!didScore)
        next.push(
          follow(
            "initial-advance:score:" + at,
            "score_agenda",
            a.instanceId,
            "r1",
            0,
            0,
            () => advanced(at + 1, cash, left, true),
          ),
        );
      return step(
        board(left, cash, {
          at,
          hand,
          ...(didScore
            ? { scored: [a2], points: a.agendaPoints }
            : { sites: ready }),
        }),
        next,
      );
    }
    const aHead = action(
      "initial-advance",
      "advance_card",
      a.instanceId,
      "r1",
      1,
      1,
    );
    add(
      aHead,
      () => advanced(1, 4, 2),
      entry(aHead, { role: "score", provider: "score" }),
    );
  } else if (kind === "funded_payout") {
    const a = agenda("agenda-a");
    const payout = {
      ...card("payout", "asset", 521, "BBS Whispering Campaign"),
      rezzed: true,
    };
    const installed = replaceSite(
      replaceSite(blankSites(), "r1", { root: [a] }),
      "r2",
      { root: [payout] },
    );
    start = board(2, 0, { sites: installed });
    add(
      action("payout", "activated_card_ability", payout.instanceId, "r2", 1, 0),
      () =>
        step(
          board(1, 2, { at: 1, sites: installed }),
          [
            follow(
              "funded-advance",
              "advance_card",
              a.instanceId,
              "r1",
              1,
              1,
              () =>
                step(
                  board(0, 1, {
                    at: 2,
                    sites: replaceSite(installed, "r1", {
                      root: [{ ...a, advancementCounters: 1 }],
                    }),
                  }),
                ),
            ),
          ],
          { activation: "payout" },
        ),
    );
  } else {
    const count = kind === "budget_24" ? 8 : kind === "budget_over_24" ? 9 : 1;
    const clicks = kind === "depth_limit" ? 5 : kind === "open_window" ? 1 : 3;
    const ops = Array.from({ length: count }, (_, i) =>
      card("operation-" + i, "operation", 493),
    );
    start = board(clicks, 5, { hand: ops });
    for (const op of ops) {
      const remaining = ops.filter((c) => c !== op);
      function chain(n: number): CorpTurnStep {
        return step(
          board(clicks - n, 8 + n, { at: n, hand: remaining, archives: [op] }),
          n >= clicks
            ? []
            : [
                follow(
                  op.instanceId + ":gain:" + n,
                  "gain_credit",
                  "credits",
                  null,
                  1,
                  0,
                  () => chain(n + 1),
                ),
              ],
          kind === "open_window" ? { open: true } : {},
        );
      }
      add(
        action(
          "open:" + op.instanceId,
          "play_operation",
          op.instanceId,
          null,
          1,
          5,
        ),
        () => chain(1),
      );
    }
  }

  if (roots.length === 1) {
    const alternative = action("neutral", "gain_credit", "credits", null, 1, 0);
    function neutral(n: number): CorpTurnStep {
      const clicks = start.own.clicks - n;
      return step(
        board(clicks, start.own.credits + n, {
          at: n,
          hand: start.own.gripOrHq,
          sites: start.servers,
        }),
        clicks > 0
          ? [
              follow("neutral:" + n, "gain_credit", "credits", null, 1, 0, () =>
                neutral(n + 1),
              ),
            ]
          : [],
        kind === "open_window" ? { open: true } : {},
      );
    }
    add(alternative, () => neutral(1));
  }
  const legalActions = roots.map((r) => r.action);
  const knownCards = [
    ...start.own.gripOrHq,
    ...start.servers.flatMap((s) => [...s.root, ...s.ice]),
  ];
  const counts = new Map<number, number>();
  for (const c of knownCards)
    counts.set(c.definitionId!, (counts.get(c.definitionId!) ?? 0) + 1);
  const input: AiDecisionInputWithDeckCapabilities = {
    side: "corp",
    playerView: { ...start, legalActions, publicEvents: [] },
    legalActions,
    eventTail: [],
    difficulty: "normal",
    variationKey: "corp24-fixture",
    decisionId: "corp24:" + kind,
    actionNumber: version,
    profileId: "corp-ai-v0.9-normal",
    ownDeckSnapshot: {
      deckSnapshotId: "corp24:" + kind,
      side: "corp",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  };
  const sources: CorpStrategySources = {
    input,
    funding: new Map(),
    offers: [],
    domain: {
      remoteProjects: [],
      scoreProjects: [],
      defenseNeeds: [],
      economyNeeds: [],
      handManagement: [],
      virusPressure: [],
      ambushes: [],
      punishCampaigns: [],
    },
  };
  // In the mixed search case, a withheld nine-credit reserve makes
  // the same scored agenda worth more when its protective liquidity remains.
  const required = kind === "late_better" ? 9 : 0;
  const context: CorpStrategicContext = {
    position: projectCorpPosition(input),
    pointsToWin: 7,
    tools: [],
    deck: {
      automatic: { primary: [], secondary: [], opportunities: [] },
      reviewed: null,
      external: null,
    },
    intent: {
      active: "corp.score_default",
      phase: "play",
      decisions: 0,
      reserve: {
        kind: "credits",
        required,
        available: start.own.credits,
        satisfied: start.own.credits >= required,
      },
    },
  };
  const forecast: CorpTurnForecast = {
    version,
    wait: () => runnerWindow(start),
    start: (id) => {
      const r = roots.find((x) => x.action.actionId === id);
      if (!r) throw Error("corp24_fixture:unexpected_head:" + id);
      return r.projection();
    },
  };
  const planCheck: PlanCheck = (head, path) => (_step, provider) => {
    checked.push({ head, pathDepth: path.length, provider });
    return kind === "wrong_binding"
      ? "synthetic_wrong_binding:wrong-site"
      : null;
  };
  return {
    forecast,
    sources,
    context,
    entries: roots.map((r) => r.entry),
    observation: beginCorpObservation(input),
    planCheck,
    checked,
    projected,
    config: {
      followUpOffers: true,
      incomeActions: kind === "funded_payout",
      reviewProject: true,
      purposeCredits: kind === "funded_payout",
    },
  };
}
export type CorpSearchOrderFixture = ReturnType<typeof corpSearchOrderFixture>;
