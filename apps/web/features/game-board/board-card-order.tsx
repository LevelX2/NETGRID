import type {
  BoardCardOrders,
  BoardCardOrderSubmission,
  BoardCardZone,
  VisibleCard,
} from "@netgrid/shared";
import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { moveCard, startCardDrag } from "./card-row-drag";
import { orderedCards } from "../../lib/card-order";

export type BoardCardTableState = {
  orders: BoardCardOrders | undefined;
  pending: BoardCardOrderSubmission | null;
  submit: ((order: BoardCardOrderSubmission) => void) | undefined;
};

// Only the live game has this provider. Replay and other consumers keep the
// native order and expose no drag handles.
export const BoardCardTable = createContext<BoardCardTableState | null>(null);

function isZone(key: string): key is BoardCardZone {
  return (
    key === "hand" ||
    key === "hardware" ||
    key === "program" ||
    key === "resource"
  );
}

export function useBoardCardRows(
  cards: readonly VisibleCard[],
  owner: boolean,
) {
  const table = useContext(BoardCardTable);
  const cancel = useRef<(() => void) | undefined>(undefined);
  const [preview, setPreview] = useState<BoardCardOrderSubmission | null>(null);
  const enabled = owner && !!table?.submit && !table.pending;
  // Turn changes alone must not abort a gesture. A changed set of slots must.
  const layout = JSON.stringify(
    cards.map(({ instanceId, hostedOn }) => [instanceId, hostedOn]),
  );
  useLayoutEffect(() => () => cancel.current?.(), [layout, enabled]);

  return (key: string, row: VisibleCard[]) => {
    if (!isZone(key)) return { cards: row, dragProps: () => ({}) };
    const order = table?.orders?.[key];
    const revision = order?.revision ?? 0;
    const displayed = orderedCards(row, order);
    const transient = preview ?? table?.pending;
    const byId = new Map(row.map((card) => [card.instanceId, card]));
    const sorted =
      transient?.zone === key &&
      transient.revision === revision &&
      transient.instanceIds.length === row.length &&
      transient.instanceIds.every((id) => byId.has(id))
        ? transient.instanceIds.map((id) => byId.get(id)!)
        : displayed;
    return {
      cards: sorted,
      dragProps(card: VisibleCard) {
        if (!enabled || row.length < 2) return {};
        const from = displayed.indexOf(card);
        if (from < 0) return {}; // Hosted children, reserves and attachments.
        const submission = (to: number): BoardCardOrderSubmission => ({
          zone: key,
          revision,
          instanceIds: moveCard(displayed, from, to).map(
            (item) => item.instanceId,
          ),
        });
        return {
          onCardPointerDown(event: PointerEvent<HTMLButtonElement>) {
            if (cancel.current) return;
            cancel.current = startCardDrag(
              event,
              from,
              row.length,
              (to) => setPreview(submission(to)),
              (to) => {
                cancel.current = undefined;
                setPreview(null);
                if (to !== null) table.submit?.(submission(to));
              },
            );
          },
        };
      },
    };
  };
}
