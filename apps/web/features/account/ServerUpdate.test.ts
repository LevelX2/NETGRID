import { describe, it, expect } from "vitest";
import { updateReminder } from "./ServerUpdate";
import { githubUpdateReasonKey } from "./GithubServerUpdate";
describe("server update notices", () => {
  it.each([
    ["update_proxy_mismatch", "proxyMismatch"],
    ["update_access_mismatch", "accessMismatch"],
    ["update_prepare_timeout", "timeout"],
  ])("explains %s in the update history", (code, key) => {
    expect(githubUpdateReasonKey(code)).toBe(key);
  });
  it.each([
    [901, "planned"],
    [301, "planned"],
    [300, "five"],
    [61, "five"],
    [60, "one"],
    [1, "one"],
    [0, "waiting"],
    [-30, "waiting"],
  ] as const)("chooses a single notice at %i seconds", (seconds, expected) => {
    expect(updateReminder(seconds)).toBe(expected);
  });
});
