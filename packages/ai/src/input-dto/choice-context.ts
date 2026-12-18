import {
  type PlayerView,
  type Side,
  type VisibleCard,
  type VisibleChoiceRequest,
} from "@netgrid/shared";

export type ChoiceContext = Readonly<{
  choice: VisibleChoiceRequest;
  playerViewStateVersion: number;
  playerViewSide: Side;
  ownCredits: number;
  ownAgendaPoints: number;
  ownScoreArea: readonly VisibleCard[];
  ownGrip: readonly VisibleCard[];
  opponentRig?: readonly VisibleCard[];
  publicSetAside?: readonly VisibleCard[];
  ownRig: readonly VisibleCard[];
  ownHeap?: readonly VisibleCard[];
  servers: readonly PlayerView["servers"][number][];
}>;
export type ChoiceOption = VisibleChoiceRequest["options"][number];
export type OptionMetadata = ChoiceOption["metadata"];
export type OptionValue = string | number | boolean | undefined;
