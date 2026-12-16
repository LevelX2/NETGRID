"use client";
import { playLobbyJoined } from "../../lib/audio";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { StartLobbyPanel } from "./StartLobbyPanel";
export type LobbyScreenProps = Omit<
  ComponentProps<typeof StartLobbyPanel>,
  | "onRulesFormat"
  | "onReady"
  | "onCancel"
  | "onSendChat"
  | "chatText"
  | "onChatText"
> & { joinVolume?: number; send: (type: string, payload: unknown) => boolean };

export function lobbyActions(
  send: LobbyScreenProps["send"],
  chatText: string,
  clearChat: () => void,
): Pick<
  ComponentProps<typeof StartLobbyPanel>,
  "onSendChat" | "onRulesFormat" | "onReady" | "onCancel"
> {
  return {
    onSendChat() {
      const text = chatText.trim();
      if (text && send("send_lobby_chat", { text })) clearChat();
    },
    onRulesFormat: (rulesFormatId) =>
      send("set_lobby_rules_format", { rulesFormatId }),
    onReady: (ready) => send("set_ready", { ready }),
    onCancel: () => send("cancel_countdown", {}),
  };
}
export function LobbyScreen({
  send,
  joinVolume = 0,
  ...panel
}: LobbyScreenProps) {
  const status = panel.lobby.matchStatus;
  const previous = useRef(status);
  useEffect(() => {
    if (
      previous.current === "pending" &&
      status === "ready_check" &&
      joinVolume > 0
    )
      playLobbyJoined(joinVolume);
    previous.current = status;
  }, [status, joinVolume]);
  const [chatText, setChatText] = useState("");
  return (
    <StartLobbyPanel
      key={panel.entryTab}
      {...panel}
      chatText={chatText}
      onChatText={setChatText}
      {...lobbyActions(send, chatText, () => setChatText(""))}
    />
  );
}
