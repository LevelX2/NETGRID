"use client";
import { playLobbyJoined } from "../../lib/audio";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { StartLobbyPanel } from "./StartLobbyPanel";
export type LobbyScreenProps = Omit<
  ComponentProps<typeof StartLobbyPanel>,
  | "onReady"
  | "onCancel"
  | "onSendChat"
  | "chatText"
  | "onChatText"
  | "onRenewJoinLink"
  | "renewingLink"
> & {
  joinVolume?: number;
  send: (type: string, payload: unknown) => boolean;
  onRenewJoinLink: () => Promise<string | undefined>;
};

export function lobbyActions(
  send: LobbyScreenProps["send"],
  chatText: string,
  clearChat: () => void,
): Pick<
  ComponentProps<typeof StartLobbyPanel>,
  "onSendChat" | "onReady" | "onCancel"
> {
  return {
    onSendChat() {
      const text = chatText.trim();
      if (text && send("send_lobby_chat", { text })) clearChat();
    },
    onReady: (ready) => send("set_ready", { ready }),
    onCancel: () => send("cancel_countdown", {}),
  };
}
export function LobbyScreen({
  send,
  joinVolume = 0,
  onRenewJoinLink,
  ...panel
}: LobbyScreenProps) {
  const status = panel.lobby.matchStatus;
  const previous = useRef(status);
  useEffect(() => {
    if (
      previous.current === "pending" &&
      (status === "ready_check" || status === "countdown") &&
      joinVolume > 0
    )
      playLobbyJoined(joinVolume);
    previous.current = status;
  }, [status, joinVolume]);
  const [chatText, setChatText] = useState("");
  const [renewedLink, setRenewedLink] = useState<string>();
  const [renewingLink, setRenewingLink] = useState(false);
  async function renewLink() {
    if (renewingLink || renewedLink || panel.joinUrl) return;
    setRenewingLink(true);
    try {
      setRenewedLink(await onRenewJoinLink());
    } finally {
      setRenewingLink(false);
    }
  }
  return (
    <StartLobbyPanel
      key={panel.entryTab}
      {...panel}
      joinUrl={panel.joinUrl ?? renewedLink}
      onRenewJoinLink={renewLink}
      renewingLink={renewingLink}
      chatText={chatText}
      onChatText={setChatText}
      {...lobbyActions(send, chatText, () => setChatText(""))}
    />
  );
}
