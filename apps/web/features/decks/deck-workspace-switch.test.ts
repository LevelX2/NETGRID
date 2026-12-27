import { describe, expect, it, vi } from "vitest";
import { resolveWorkspaceSwitch } from "./deck-workspace-switch";

describe("deck workspace switch", () => {
  it.each([
    "personal to Sealed",
    "Sealed to personal",
    "Sealed to another pool",
  ])("waits for the saved version before %s", async () => {
    let saved!: (success: boolean) => void;
    const request = {
      save: vi.fn(
        () =>
          new Promise<boolean>((resolve) => {
            saved = resolve;
          }),
      ),
      discard: vi.fn(() => true),
      switchTo: vi.fn(),
    };
    const result = resolveWorkspaceSwitch(request, "save", () => true);
    expect(request.switchTo).not.toHaveBeenCalled();
    saved(true);
    expect(await result).toBe(true);
    expect(request.switchTo).toHaveBeenCalledTimes(1);
    expect(request.discard).not.toHaveBeenCalled();
  });
  it("keeps the existing workspace after failed save or stay, and switches after explicit discard", async () => {
    const request = {
      save: vi.fn(async () => false),
      discard: vi.fn(() => true),
      switchTo: vi.fn(),
    };
    expect(await resolveWorkspaceSwitch(request, "save", () => true)).toBe(
      false,
    );
    expect(await resolveWorkspaceSwitch(request, "stay", () => true)).toBe(
      false,
    );
    expect(request.switchTo).not.toHaveBeenCalled();
    expect(request.discard).not.toHaveBeenCalled();
    expect(await resolveWorkspaceSwitch(request, "discard", () => true)).toBe(
      true,
    );
    expect(request.switchTo).toHaveBeenCalledTimes(1);
  });
  it("never reopens an old account's pool after an asynchronous save", async () => {
    let active = true;
    const request = {
      save: vi.fn(async () => {
        active = false;
        return true;
      }),
      discard: vi.fn(() => true),
      switchTo: vi.fn(),
    };
    expect(await resolveWorkspaceSwitch(request, "save", () => active)).toBe(
      false,
    );
    expect(request.switchTo).not.toHaveBeenCalled();
    expect(await resolveWorkspaceSwitch(request, "discard", () => active)).toBe(
      false,
    );
    expect(request.discard).not.toHaveBeenCalled();
  });
});
