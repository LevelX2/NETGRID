import { hash } from "./sources.ts";
import { ensure } from "./validation.ts";
import type {
  BasicDesignCard,
  BasicDesignSession,
  BasicDesignState,
  BasicSketch,
} from "./basic-design.ts";

export function designCards(data: BasicDesignState): BasicDesignCard[] {
  ensure(
    data.cards,
    "BASIC_DESIGN_RECONCILIATION_REQUIRED",
    "Bestehende Grunddesignaufträge zuerst ausdrücklich in den gemeinsamen Kartenbestand übernehmen.",
    409,
  );
  return data.cards;
}

export function linkDesignCards(
  data: BasicDesignState,
  order: BasicDesignSession,
): void {
  const cards = designCards(data);
  order.linkedTargetIds ??= [...order.scope.targetIds];
  for (const target of order.scope.targets) {
    let card = cards.find(
      (item) => item.setId === order.set.id && item.targetId === target.id,
    );
    if (!card) {
      card = {
        setId: order.set.id,
        setTitle: order.set.title,
        targetId: target.id,
        target: structuredClone(target),
        orderIds: [],
        currentOrderId: order.id,
        status: order.status,
        current: null,
        history: [],
        approval: null,
        elaboration: null,
      };
      cards.push(card);
    }
    if (
      order.edition &&
      target.definitionId &&
      (card.status === "implemented" ||
        card.status === "superseded" ||
        card.production?.results.some(
          (step) => step.stage === "implementation",
        )) &&
      card.currentOrderId !== order.id
    ) {
      if (card.current) card.history.push(structuredClone(card.current));
      card.current = null;
      card.elaboration = null;
      card.target = structuredClone(target);
    }
    if (!card.orderIds.includes(order.id)) card.orderIds.push(order.id);
    card.currentOrderId = order.id;
    card.status = order.status;
    card.approval = null;
    delete card.production;
  }
}

export function publishDesignCards(
  data: BasicDesignState,
  order: BasicDesignSession,
  sketches: BasicSketch[],
  at: string,
  reason: string,
  iteration = order.iteration,
): void {
  for (const sketch of sketches) {
    const card = designCards(data).find(
      (item) =>
        item.setId === order.set.id && item.targetId === sketch.targetId,
    );
    ensure(
      card && card.currentOrderId === order.id,
      "BASIC_DESIGN_CARD_CHANGED",
      "Die Karte wird inzwischen in einem anderen Auftrag bearbeitet. Aktuellen Stand verwenden.",
      409,
    );
    const versionHash = hash(JSON.stringify(sketch));
    if (card.current?.hash === versionHash) continue;
    if (card.current) card.history.push(structuredClone(card.current));
    card.current = {
      number: (card.current?.number ?? card.history.at(-1)?.number ?? 0) + 1,
      hash: versionHash,
      sketch: structuredClone(sketch),
      orderId: order.id,
      iteration,
      at,
      reason,
    };
    card.target.title = sketch.workingTitle;
    card.target.side = sketch.side;
    card.target.cardType = sketch.cardType;
    card.approval = null;
    card.elaboration = null;
    delete card.production;
  }
}

export function syncDesignCardStatus(
  data: BasicDesignState,
  order: BasicDesignSession,
): void {
  for (const card of designCards(data).filter(
    (item) => item.currentOrderId === order.id && item.setId === order.set.id,
  )) {
    card.status = order.status;
    if (order.production) card.production = structuredClone(order.production);
    else delete card.production;
    if (order.approval?.activeTargetIds.includes(card.targetId) && card.current)
      card.approval = {
        versionHash: card.current.hash,
        orderId: order.id,
        approvedAt: order.approval.approvedAt,
        ...(order.approval.note === undefined
          ? {}
          : { note: order.approval.note }),
        ...(order.approval.decisionHash
          ? { decisionHash: order.approval.decisionHash }
          : {}),
      };
    const elaborated = order.elaborations
      .filter((entry) => entry.draftHash === order.latestDraft?.hash)
      .flatMap((entry) => entry.cards)
      .reverse()
      .find(
        (item) =>
          item.kind === "card" && `card:${item.slotId}` === card.targetId,
      );
    if (elaborated) card.elaboration = structuredClone(elaborated);
  }
}
