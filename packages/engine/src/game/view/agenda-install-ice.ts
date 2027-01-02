import type { GameState, LegalAction, PlayerView } from "@netgrid/shared";
import {
  captureEngineFactSnapshot,
  matchesEngineFactSnapshot,
  type EngineFactSnapshot,
} from "../engine-fact-snapshot";

type IceRows = Map<string, PlayerView["servers"][number]["ice"]>;
type Comparison = {
  target: string;
  basis: EngineFactSnapshot;
  rows: IceRows;
};

/** One synchronous batch, one physical agenda, separate snapshots before
 * and after turn end. All branches have already paid and run their native
 * effects. No action, card or board is adopted from the starting position. */
export function agendaInstallIce(before: GameState, agenda: string) {
  const comparisons = new Map<string, Comparison>();
  return (state: GameState, actions: readonly LegalAction[]): IceRows | undefined => {
    const card = state.cardInstances[agenda];
    if (
      state.run || state.pendingChoice ||
      (state.timingPoint !== "corp_action.main" &&
        state.timingPoint !== "runner_action.main") ||
      actions.some((action) => action.type === "rez_ice") ||
      state.corp.servers.length !== before.corp.servers.length ||
      state.corp.archives.length !== before.corp.archives.length ||
      !card || card.faceup || card.rezzed ||
      card.zone.side !== "corp" || card.zone.zone !== "serverRoot"
    ) return;

    // Compare the entire mechanical position except the location of this
    // inactive agenda. Activity governs run admission, not ICE; that and
    // the two affected forts are projected afresh. ICE queries in these
    // two main phases do not consume the event journal.
    const target = card.zone.serverId;
    const basis = {
      ...state,
      eventLog: undefined,
      corpTurnFlags: {
        ...state.corpTurnFlags,
        fortActivityServerIdsSinceCorpTurnStart: undefined,
      },
      corp: {
        ...state.corp,
        servers: state.corp.servers.map((fort) => fort.id === target
          ? { ...fort, root: fort.root.filter((id) => id !== agenda) }
          : fort),
      },
      cardInstances: {
        ...state.cardInstances,
        [agenda]: { ...card, zone: { ...card.zone, serverId: undefined } },
      },
    };
    const prior = comparisons.get(state.timingPoint);
    if (!prior) {
      const rows: IceRows = new Map();
      comparisons.set(state.timingPoint, {
        target,
        basis: captureEngineFactSnapshot(basis),
        rows,
      });
      return rows;
    }
    if (!matchesEngineFactSnapshot(basis, prior.basis)) return;
    const rows: IceRows = new Map();
    for (const [server, ice] of prior.rows)
      if (server !== target && server !== prior.target && ice.length)
        rows.set(server, structuredClone(ice));
    return rows;
  };
}

export type AgendaInstallIce = ReturnType<typeof agendaInstallIce>;
