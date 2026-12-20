import {
  MATCH_CHAT_HISTORY_LIMIT,
  MATCH_CHAT_TEXT_LIMIT,
  type ApiLobbyChatMessage,
  type ApiMatchChatSystem,
  type ApiMatchChatEntry,
  type ApiMatchChatMessage,
  type ApiMatchChatRequest,
  type Side,
} from "@netgrid/shared";

type Room = {
  messages: Record<Side, ApiMatchChatMessage[]>;
  away: Partial<
    Record<Side, { displayName: string; timer?: ReturnType<typeof setTimeout> }>
  >;
  read: Record<Side, number>;
  touched: number;
};

export function validChatRequest(
  request: ApiMatchChatRequest,
  matchId: string,
) {
  const size = Object.keys(request.payload).length;
  if (request.payload.matchId !== matchId) return false;
  switch (request.type) {
    case "sync_match_chat":
      return size === 1;
    case "read_match_chat":
      return (
        size === 2 &&
        Number.isSafeInteger(request.payload.through) &&
        request.payload.through > 0
      );
    case "send_match_chat": {
      const { clientId, text } = request.payload;
      return (
        size === 3 &&
        typeof clientId === "string" &&
        /^[a-zA-Z0-9_-]{1,64}$/.test(clientId) &&
        typeof text === "string" &&
        text.length <= MATCH_CHAT_TEXT_LIMIT &&
        Boolean(text.trim())
      );
    }
  }
}

/** Volatile, per realtime server. No match snapshots, credentials or replay events. */
export class MatchChat {
  private rooms = new Map<string, Room>();
  private traffic = new WeakMap<object, { start: number; count: number }>();

  admit(socket: object, now = Date.now()) {
    const current = this.traffic.get(socket);
    if (!current || now - current.start >= 10000) {
      this.traffic.set(socket, { start: now, count: 1 });
      return true;
    }
    return ++current.count <= 40;
  }

  constructor(
    private readonly deliver?: (
      matchId: string,
      side: Side,
      message: ApiMatchChatMessage,
    ) => void,
  ) {}

  finish(matchId: string) {
    const room = this.rooms.get(matchId);
    if (room)
      for (const seat of Object.values(room.away)) clearTimeout(seat.timer);
    this.rooms.delete(matchId);
  }

  private room(matchId: string) {
    const now = Date.now();
    const room = this.rooms.get(matchId);
    if (room && now - room.touched < 86400000) {
      room.touched = now;
      return room;
    }
    for (const [id, old] of this.rooms) {
      if (now - old.touched >= 86400000) this.finish(id);
    }
    const created: Room = {
      messages: { corp: [], runner: [] },
      away: {},
      read: { corp: 0, runner: 0 },
      touched: now,
    };
    this.rooms.set(matchId, created);
    return created;
  }

  history(matchId: string, side: Side) {
    const room = this.room(matchId);
    return { messages: room.messages[side], readThrough: room.read[side] };
  }

  markRead(matchId: string, side: Side, through: number) {
    const room = this.room(matchId);
    if (through > (room.messages[side].at(-1)?.id ?? 0)) return false;
    room.read[side] = Math.max(room.read[side], through);
    return true;
  }

  private store(
    messages: ApiMatchChatMessage[],
    entry: ApiMatchChatEntry,
    sentAt: string,
  ) {
    const message = { ...entry, sentAt, id: (messages.at(-1)?.id ?? 0) + 1 };
    messages.push(message);
    if (messages.length > MATCH_CHAT_HISTORY_LIMIT) messages.shift();
    return message;
  }

  system(
    matchId: string,
    ...[notice, only]:
      | [
          notice: Extract<ApiMatchChatSystem, { event: "undoUnavailable" }>,
          only: Side,
        ]
      | [notice: Exclude<ApiMatchChatSystem, { event: "undoUnavailable" }>]
  ) {
    const room = this.room(matchId);
    const sentAt = new Date().toISOString();
    for (const side of ["corp", "runner"] as const) {
      if (only && only !== side) continue;
      const message = this.store(
        room.messages[side],
        { kind: "system", ...notice },
        sentAt,
      );
      this.deliver?.(matchId, side, message);
    }
  }

  disconnected(
    matchId: string,
    side: Side,
    displayName: string,
    left: boolean,
  ) {
    const { away } = this.room(matchId);
    if (away[side]) return;
    if (left) {
      away[side] = { displayName };
      this.system(matchId, { event: "left", displayName });
      return;
    }
    const timer = setTimeout(() => {
      away[side] = { displayName };
      this.system(matchId, { event: "disconnected", displayName });
    }, 5000);
    timer.unref();
    away[side] = { displayName, timer };
  }

  connected(matchId: string, side: Side) {
    const { away } = this.room(matchId);
    const previous = away[side];
    if (!previous) return;
    delete away[side];
    if (previous.timer) clearTimeout(previous.timer);
    else
      this.system(matchId, {
        event: "reconnected",
        displayName: previous.displayName,
      });
  }

  append(
    input: Extract<ApiMatchChatRequest, { type: "send_match_chat" }>["payload"],
    side: Side,
    author: Pick<ApiLobbyChatMessage, "displayName" | "identityKind">,
  ) {
    // Private notices advance only the recipient's sequence.
    const room = this.room(input.matchId);
    const messages = room.messages[side];
    const previous = messages.find(
      (m) =>
        m.kind === "player" && m.side === side && m.clientId === input.clientId,
    );
    const text = input.text.trim();
    if (previous?.kind === "player")
      return previous.text === text ? { message: previous } : undefined;
    const entry = {
      kind: "player",
      clientId: input.clientId,
      side,
      displayName: author.displayName,
      identityKind: author.identityKind,
      text,
    } as const;
    const sentAt = new Date().toISOString();
    const message = this.store(messages, entry, sentAt);
    const peerMessage = this.store(
      room.messages[side === "corp" ? "runner" : "corp"],
      entry,
      sentAt,
    );
    return { message, peerMessage };
  }
}
