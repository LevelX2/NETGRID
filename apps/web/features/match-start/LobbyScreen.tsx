"use client";
import { useState, type ComponentProps } from "react";
import { StartLobbyPanel } from "./StartLobbyPanel";
export type LobbyScreenProps = Omit<
  ComponentProps<typeof StartLobbyPanel>,
  | "onRulesFormat"
  | "onReady"
  | "onCancel"
  | "onSendChat"
  | "chatText"
  | "onChatText"
> & { send: (type: string, payload: unknown) => boolean };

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
export function LobbyScreen({ send, ...panel }: LobbyScreenProps) {
  const [chatText, setChatText] = useState("");
  return (
    <StartLobbyPanel
      {...panel}
      chatText={chatText}
      onChatText={setChatText}
      {...lobbyActions(send, chatText, () => setChatText(""))}
    />
  );
}
