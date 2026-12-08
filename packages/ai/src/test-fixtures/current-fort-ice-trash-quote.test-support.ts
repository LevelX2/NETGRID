import { createGameAfterSetup, validateGameState } from "@netgrid/engine";
import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import type { AiDecisionInput, GameState } from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../../engine/src/card-definitions";
import {
  runnerFortIceTrashActionPayload,
  runnerSuccessfulRunFortIceTrashActionPayload,
} from "../../../engine/src/game/turn/runner-fort-ice-trash-quote";

/** Current component countermodel: the native quote reads exactly the public
 * installed ICE membership and rez flags, plus the bound CardSpec run effect.
 * It does not reconstruct the captured hidden card definitions or event prefix.
 */
export function bindCurrentFortIceTrashQuotes(
  input: AiDecisionInput,
  options: {
    lastSuccessfulRunServerId?: GameState["corp"]["servers"][number]["id"];
  } = {},
) {
  const iceCount = input.playerView.servers.reduce(
    (n, s) => n + s.ice.length,
    0,
  );
  // Every physical test ICE is explicitly declared as a Wall. Its identity
  // never certifies a captured route: this component consumes only rez flags.
  const state = createGameAfterSetup({
    seed: "current-fort-ice-count",
    matchId: "current-fort-ice-count",
    corpDeck: {
      id: "declared-count-only-walls",
      name: "Declared count-only ICE",
      side: "corp",
      identity: 3,
      cards: [
        { id: 14, quantity: Math.max(iceCount, 1) },
        { id: 1, quantity: 8 },
      ],
    },
  });
  state.stateVersion = input.playerView.stateVersion;
  state.corp.servers = input.playerView.servers.map((server) => ({
    id: server.id,
    kind:
      server.id === "hq" || server.id === "rd" || server.id === "archives"
        ? server.id
        : "remote",
    label: "Public ICE count",
    root: [],
    ice: server.ice.map((c) => {
      const id = [...state.corp.rd, ...state.corp.hq].find(
        (id) => state.cardInstances[id]!.definitionId === 14,
      );
      if (!id) throw Error("fort_ice_count_physical_copy_missing");
      state.corp.rd = state.corp.rd.filter((c) => c !== id);
      state.corp.hq = state.corp.hq.filter((c) => c !== id);
      const card = state.cardInstances[id]!;
      card.zone = { side: "corp", zone: "serverIce", serverId: server.id };
      card.rezzed = c.rezzed === true;
      card.faceup = card.rezzed;
      return id;
    }),
  }));
  const validation = validateGameState(state);
  if (!validation.ok)
    throw Error(
      `fort_ice_count_model_invalid:${JSON.stringify(validation.errors)}`,
    );
  if (options.lastSuccessfulRunServerId)
    state.runnerTurnFlags = {
      stoleAgendaThisTurn: false,
      stoleAgendaLastTurn: false,
      lastSuccessfulRunServerId: options.lastSuccessfulRunServerId,
    };
  for (const action of input.legalActions) {
    const source = input.playerView.own.gripOrHq.find(
      (c) => c.instanceId === action.source && c.known,
    );
    const ability =
      source?.definitionId &&
      planningCardByDefinitionId(source.definitionId)?.engine.abilities?.find(
        (a) =>
          a.kind === "on_play" &&
          a.capabilityKey === action.payload?.cardImplementationAbilityKey,
      );
    const effect =
      ability &&
      ability.effects.find(
        (e) =>
          e.kind === "make_run" &&
          e.successfulRunAccessReplacement ===
            "trash_rezzed_ice_on_fort_and_tag_runner",
      );
    const postSuccess =
      ability &&
      ability.effects.some(
        (e) =>
          e.kind ===
          "trash_rezzed_ice_on_last_successful_run_fort_and_add_tags",
      );
    if (postSuccess) {
      if (
        action.type !== "play_event" ||
        action.expiresAtStateVersion !== input.playerView.stateVersion ||
        action.abilityRef?.sourceCardInstanceId !== source!.instanceId ||
        action.abilityRef.sourceAbilityId !==
          canonicalCapabilityId(source!.definitionId!, ability!.capabilityKey)
      )
        throw Error("fort_ice_count_post_success_source_effect_unbound");
      if (!options.lastSuccessfulRunServerId || !source?.definitionId)
        throw Error("Current successful fort is required");
      action.payload = {
        ...action.payload,
        ...runnerFortIceTrashActionPayload(
          state,
          CARD_DEFINITIONS_BY_ID[source.definitionId]!,
        ),
      };
      continue;
    }
    if (!effect) continue;
    const target = action.payload?.serverId;
    if (
      !effect ||
      effect.kind !== "make_run" ||
      typeof target !== "string" ||
      action.type !== "play_event" ||
      action.expiresAtStateVersion !== input.playerView.stateVersion ||
      action.abilityRef?.sourceCardInstanceId !== source!.instanceId ||
      action.abilityRef.sourceAbilityId !==
        canonicalCapabilityId(source!.definitionId!, ability!.capabilityKey)
    )
      throw Error("fort_ice_count_source_effect_unbound");
    action.payload = {
      ...action.payload,
      ...runnerSuccessfulRunFortIceTrashActionPayload(state, target, effect),
    };
  }
  input.playerView.legalActions = input.legalActions;
}
