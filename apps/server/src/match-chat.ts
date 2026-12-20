import {
  MATCH_CHAT_HISTORY_LIMIT,
  MATCH_CHAT_TEXT_LIMIT,
  type ApiMatchChatMessage,
  type ApiMatchChatRequest,
  type Side,
} from "@netgrid/shared";

type Room = {
  messages: ApiMatchChatMessage[];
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

  finish(matchId: string) {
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
      if (now - old.touched >= 86400000) this.rooms.delete(id);
    }
    const created: Room = {
      messages: [],
      read: { corp: 0, runner: 0 },
      touched: now,
    };
    this.rooms.set(matchId, created);
    return created;
  }

  history(matchId: string, side: Side) {
    const room = this.room(matchId);
    return { messages: room.messages, readThrough: room.read[side] };
  }

  markRead(matchId: string, side: Side, through: number) {
    const room = this.room(matchId);
    if (through > (room.messages.at(-1)?.id ?? 0)) return false;
    room.read[side] = Math.max(room.read[side], through);
    return true;
  }

  append(
    input: Extract<ApiMatchChatRequest, { type: "send_match_chat" }>["payload"],
    side: Side,
    author: Pick<ApiMatchChatMessage, "displayName" | "identityKind">,
  ) {
    const { messages } = this.room(input.matchId);
    const previous = messages.find(
      (m) => m.side === side && m.clientId === input.clientId,
    );
    const text = input.text.trim();
    if (previous)
      return previous.text === text
        ? { message: previous, fresh: false }
        : undefined;
    const message = {
      id: (messages.at(-1)?.id ?? 0) + 1,
      clientId: input.clientId,
      side,
      displayName: author.displayName,
      identityKind: author.identityKind,
      sentAt: new Date().toISOString(),
      text,
    };
    messages.push(message);
    if (messages.length > MATCH_CHAT_HISTORY_LIMIT) messages.shift();
    return { message, fresh: true };
  }
}
