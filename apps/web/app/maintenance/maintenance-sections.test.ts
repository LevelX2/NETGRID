import { describe, expect, it } from "vitest";
import {
  enabledMaintenanceSections,
  maintenanceSectionForPath,
} from "./maintenance-sections";

describe("maintenance navigation", () => {
  it("keeps local accounts, announcements and card images without enabling internet tooling", () => {
    expect(
      enabledMaintenanceSections(
        { internet: false, accountAdmin: true },
        {
          betaAdmissionEnabled: true,
          webUpdatesEnabled: true,
          publicOverviewEnabled: true,
        },
      ),
    ).toMatchObject({
      status: true,
      capacity: false,
      controls: false,
      legal: false,
      announcements: true,
      accounts: true,
      invitations: false,
      updates: false,
      "card-images": true,
    });
  });
  it("preserves link-only invites for a LAN account administrator in invite-only mode", () => {
    expect(
      enabledMaintenanceSections(
        { accountAdmin: true },
        { mode: "invite_only" },
      ).invitations,
    ).toBe(true);
    expect(
      enabledMaintenanceSections({}, { mode: "invite_only" }).invitations,
    ).toBe(false);
    expect(
      enabledMaintenanceSections({ accountAdmin: true }, { mode: "protected" })
        .invitations,
    ).toBe(false);
  });
  it("shows each supported internet feature only for an authorized administration session", () => {
    const capabilities = {
      betaAdmissionEnabled: true,
      webUpdatesEnabled: true,
    };
    expect(
      enabledMaintenanceSections(
        { internet: true, accountAdmin: true },
        capabilities,
      ),
    ).toMatchObject({
      status: true,
      capacity: true,
      controls: true,
      legal: true,
      announcements: true,
      accounts: true,
      invitations: true,
      updates: true,
      "card-images": false,
    });
    const unauthorized = enabledMaintenanceSections(
      { internet: true },
      capabilities,
    );
    expect(unauthorized).toMatchObject({
      invitations: false, controls: false, legal: false, capacity: false, announcements: false, updates: false,
    });
    const disabled = enabledMaintenanceSections(
      { internet: true, accountAdmin: true },
      {},
    );
    expect(disabled.updates).toBe(false);
    expect(disabled.capacity).toBe(false);
  });
  it("keeps existing links and maps each separate route to its navigation item", () => {
    expect(maintenanceSectionForPath("/maintenance")).toBe("status");
    expect(maintenanceSectionForPath("/maintenance/ai-traces")).toBe("status");
    expect(maintenanceSectionForPath("/maintenance/accounts/")).toBe(
      "accounts",
    );
    for (const section of [
      "status",
      "capacity",
      "controls",
      "legal",
      "announcements",
      "invitations",
      "updates",
      "card-images",
    ]) {
      expect(maintenanceSectionForPath(`/maintenance/${section}`)).toBe(
        section,
      );
    }
    expect(
      maintenanceSectionForPath("/maintenance/nonexistent"),
    ).toBeUndefined();
  });
});
