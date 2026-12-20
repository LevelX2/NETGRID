import {
  MATCH_CHAT_HISTORY_LIMIT,
  MATCH_CHAT_TEXT_LIMIT,
  type ApiMatchChatMessage,
  type ApiMatchChatRequest,
  type ApiMatchChatUpdate,
  type Side,
} from "@netgrid/shared";

type ChatState = {
  messages: ApiMatchChatMessage[];
  readThrough: number;
  draft: string;
  awaiting: string | null;
  ready: boolean;
  error: ApiMatchChatRequest["type"] | null;
};

/** One owner per match side. Draft and in-flight message survive UI moves and reconnection. */
export class MatchChatClient {
  private state: ChatState = {
    messages: [],
    readThrough: 0,
    draft: "",
    awaiting: null,
    ready: false,
    error: null,
  };
  private listeners = new Set<() => void>();
  private send: ((request: ApiMatchChatRequest) => boolean) | undefined;

  constructor(
    readonly matchId: string,
    readonly side: Side,
  ) {}
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  snapshot = () => this.state;
  unread = () =>
    this.state.messages.filter(
      (m) =>
        m.kind === "player" &&
        m.side !== this.side &&
        m.id > this.state.readThrough,
    ).length;
  private update(patch: Partial<ChatState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }

  connect(send: (request: ApiMatchChatRequest) => boolean) {
    this.send = send;
    this.sync();
    return () => {
      this.send = undefined;
      this.update({ ready: false });
    };
  }
  sync = () => {
    this.update({ ready: false, error: null });
    if (
      !this.send?.({
        type: "sync_match_chat",
        payload: { matchId: this.matchId },
      })
    )
      this.update({ error: "sync_match_chat" });
  };

  receive(update: ApiMatchChatUpdate) {
    if (
      !this.send ||
      update.matchId !== this.matchId ||
      update.side !== this.side
    )
      return;
    if (update.kind === "error") {
      this.update({
        error: update.operation,
        ...(update.operation === "send_match_chat" ? { awaiting: null } : {}),
      });
      return;
    }
    const { messages, awaiting } = this.state;
    const confirmed = (m: ApiMatchChatMessage) =>
      m.kind === "player" && m.side === this.side && m.clientId === awaiting;
    if (update.kind === "history") {
      const delivered = update.messages.some(confirmed);
      this.update({
        ready: true,
        messages: update.messages,
        readThrough: update.readThrough,
        awaiting: null,
        error: awaiting && !delivered ? "send_match_chat" : null,
        ...(delivered ? { draft: "" } : {}),
      });
      return;
    }
    const message = update.message;
    if (!this.state.ready) return; // A pending sync returns the authoritative history.
    const last = messages.at(-1)?.id ?? 0;
    // A room may expire during a long pause while the match connection stays alive.
    if (
      message.id > last + 1 ||
      (message.id <= last &&
        !messages.some(
          (m) =>
            m.id === message.id &&
            (m.kind === "player"
              ? message.kind === "player" &&
                m.side === message.side &&
                m.clientId === message.clientId
              : message.kind === "system" &&
                m.event === message.event &&
                m.sentAt === message.sentAt),
        ))
    )
      return this.sync();
    this.update({
      ...(message.id > last
        ? { messages: [...messages, message].slice(-MATCH_CHAT_HISTORY_LIMIT) }
        : {}),
      ...(confirmed(message) ? { awaiting: null, draft: "", error: null } : {}),
    });
  }

  edit(text: string) {
    if (!this.state.awaiting) this.update({ draft: text });
  }
  submit() {
    const { draft, ready, awaiting } = this.state;
    const text = draft.trim();
    if (!ready || awaiting || !text || text.length > MATCH_CHAT_TEXT_LIMIT)
      return;
    const clientId = Array.from(
      crypto.getRandomValues(new Uint32Array(4)),
      (n) => n.toString(36),
    ).join("-");
    this.update({ awaiting: clientId, error: null });
    if (
      !this.send?.({
        type: "send_match_chat",
        payload: { matchId: this.matchId, clientId, text },
      })
    )
      this.update({ error: "send_match_chat", awaiting: null });
  }
  markRead = () => {
    if (
      !this.state.ready ||
      !this.unread() ||
      this.state.error === "read_match_chat"
    )
      return;
    const through = this.state.messages.at(-1)!.id;
    if (
      this.send?.({
        type: "read_match_chat",
        payload: { matchId: this.matchId, through },
      })
    )
      this.update({ readThrough: through });
    else this.update({ error: "read_match_chat" });
  };
}
