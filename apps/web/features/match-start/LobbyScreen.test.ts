import { it, expect, vi } from "vitest";
import { DEFAULT_RULES_FORMAT } from "@netgrid/shared";
import { lobbyActions } from "./LobbyScreen";
it("forwards the selected format, readiness and cancellation to the lobby", () => {
  const send = vi.fn(() => true);
  const actions = lobbyActions(send, "", vi.fn());
  actions.onRulesFormat(DEFAULT_RULES_FORMAT);
  actions.onReady(true);
  actions.onReady(false);
  actions.onCancel();
  expect(send.mock.calls).toEqual([
    ["set_lobby_rules_format", { rulesFormatId: DEFAULT_RULES_FORMAT }],
    ["set_ready", { ready: true }],
    ["set_ready", { ready: false }],
    ["cancel_countdown", {}],
  ]);
});
it("keeps the draft until the transport accepts a nonempty message", () => {
  const send = vi.fn(() => true).mockReturnValueOnce(false);
  const clear = vi.fn();
  lobbyActions(send, "   ", clear).onSendChat();
  expect(send).not.toHaveBeenCalled();
  const actions = lobbyActions(send, "  Hallo!  ", clear);
  actions.onSendChat();
  expect(send).toHaveBeenCalledWith("send_lobby_chat", { text: "Hallo!" });
  expect(clear).not.toHaveBeenCalled();
  actions.onSendChat();
  expect(clear).toHaveBeenCalledOnce();
});
