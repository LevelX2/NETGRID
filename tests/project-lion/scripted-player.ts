import type {
  LegalAction,
  PlayerAction,
  PlayerView,
} from "../../packages/shared/src/index";

export type Move = {
  type: LegalAction["type"];
  server?: string;
  source?: string;
  option?: string | number;
  optionIndex?: number;
  optionIndices?: number[];
};

/** A player that knows only its own view and an instruction for this one move. */
export function scriptedPlayer(
  matchId: string,
  view: PlayerView,
  move: Move,
): PlayerAction {
  const options = view.legalActions.filter(
    (a) =>
      a.type === move.type &&
      (move.source === undefined || a.source === move.source) &&
      (move.server === undefined || a.payload?.serverId === move.server) &&
      a.payload?.normalAdvanceSelectedSourceIds === undefined,
  );
  if (options.length !== 1) throw Error("script_requires_one_offer");
  const action = options[0]!;
  const answer: PlayerAction = {
    matchId,
    side: view.side,
    clientKnownStateVersion: view.stateVersion,
    actionId: action.actionId,
  };
  if (move.optionIndices) {
    const choice = view.pendingChoice;
    if (!choice) throw Error("script_requires_choice");
    answer.selectedChoices = {
      choiceId: choice.choiceId,
      selectedOptionIds: move.optionIndices.map((i) => {
        const option = choice.options[i];
        if (!option || option.selectable === false)
          throw Error("script_requires_option");
        return option.id;
      }),
    };
  } else if (move.option !== undefined || move.optionIndex !== undefined) {
    const choice = view.pendingChoice;
    const option =
      move.optionIndex !== undefined
        ? choice?.options[move.optionIndex]
        : choice?.options.find((o) => o.value === move.option);
    if (!choice || !option || option.selectable === false)
      throw Error("script_requires_option");
    answer.selectedChoices = {
      choiceId: choice.choiceId,
      selectedOptionIds: [option.id],
    };
  }
  return answer;
}
