import { describe, expect, it } from "vitest";
import {
  RUNTIME_PROFILE_ENVIRONMENT_VARIABLE,
  TEST_CARD_ENVIRONMENT_VARIABLE,
  resolveTestCardAvailability,
  runtimeProfileFromEnvironment,
  testCardsEnabledFromEnvironment,
} from "./index";

describe("test card availability", () => {
  it("is disabled when the backend setting is absent", () => {
    expect(TEST_CARD_ENVIRONMENT_VARIABLE).toBe("NETGRID_ENABLE_TEST_CARDS");
    expect(RUNTIME_PROFILE_ENVIRONMENT_VARIABLE).toBe(
      "NETGRID_RUNTIME_PROFILE",
    );
    expect(testCardsEnabledFromEnvironment({})).toBe(false);
    expect(
      testCardsEnabledFromEnvironment({
        NETGRID_RUNTIME_PROFILE: "development",
      }),
    ).toBe(false);
    expect(
      testCardsEnabledFromEnvironment({ NETGRID_RUNTIME_PROFILE: "release" }),
    ).toBe(false);
  });

  it.each(["1", "true", "on", " TRUE "])(
    "accepts the explicit enabled value %s",
    (value) => {
      expect(
        testCardsEnabledFromEnvironment({
          [TEST_CARD_ENVIRONMENT_VARIABLE]: value,
        }),
      ).toBe(true);
      expect(() =>
        testCardsEnabledFromEnvironment({
          NETGRID_RUNTIME_PROFILE: "release",
          NETGRID_ENABLE_TEST_CARDS: value,
        }),
      ).toThrow("test_content_forbidden_in_release_profile");
    },
  );

  it.each(["0", "false", "off", ""])(
    "accepts the explicit disabled value %s",
    (value) => {
      expect(
        testCardsEnabledFromEnvironment({
          [TEST_CARD_ENVIRONMENT_VARIABLE]: value,
        }),
      ).toBe(false);
      expect(
        testCardsEnabledFromEnvironment({
          NETGRID_RUNTIME_PROFILE: "release",
          NETGRID_ENABLE_TEST_CARDS: value,
        }),
      ).toBe(false);
    },
  );

  it("fails closed for an unknown value", () => {
    expect(() =>
      testCardsEnabledFromEnvironment({
        [TEST_CARD_ENVIRONMENT_VARIABLE]: "sometimes",
      }),
    ).toThrow("invalid_test_card_availability_configuration");
  });

  it("defaults to the development profile and validates explicit profiles", () => {
    expect(runtimeProfileFromEnvironment({})).toBe("development");
    const developmentDisabled = {
      NETGRID_RUNTIME_PROFILE: "development",
      NETGRID_ENABLE_TEST_CARDS: "off",
    };
    const developmentEnabled = {
      ...developmentDisabled,
      NETGRID_ENABLE_TEST_CARDS: "on",
    };
    expect(resolveTestCardAvailability(developmentDisabled)).toBe(false);
    expect(resolveTestCardAvailability(developmentDisabled, true)).toBe(true);
    expect(resolveTestCardAvailability(developmentEnabled)).toBe(true);
    expect(resolveTestCardAvailability(developmentEnabled, false)).toBe(false);
    expect(
      runtimeProfileFromEnvironment({
        [RUNTIME_PROFILE_ENVIRONMENT_VARIABLE]: "release",
      }),
    ).toBe("release");
    expect(() =>
      runtimeProfileFromEnvironment({
        [RUNTIME_PROFILE_ENVIRONMENT_VARIABLE]: "production-ish",
      }),
    ).toThrow("invalid_runtime_profile_configuration");
  });

  it("fails closed when test content is requested in a release profile", () => {
    const releaseEnvironment = {
      [RUNTIME_PROFILE_ENVIRONMENT_VARIABLE]: "release",
      [TEST_CARD_ENVIRONMENT_VARIABLE]: "true",
    };

    expect(resolveTestCardAvailability(releaseEnvironment, false)).toBe(false);
    expect(() =>
      resolveTestCardAvailability(
        {
          NETGRID_RUNTIME_PROFILE: "release",
          NETGRID_ENABLE_TEST_CARDS: "off",
        },
        true,
      ),
    ).toThrow("test_content_forbidden_in_release_profile");
    expect(() => testCardsEnabledFromEnvironment(releaseEnvironment)).toThrow(
      "test_content_forbidden_in_release_profile",
    );
    expect(() =>
      resolveTestCardAvailability(
        { [RUNTIME_PROFILE_ENVIRONMENT_VARIABLE]: "release" },
        true,
      ),
    ).toThrow("test_content_forbidden_in_release_profile");
    expect(
      resolveTestCardAvailability(
        { [RUNTIME_PROFILE_ENVIRONMENT_VARIABLE]: "release" },
        false,
      ),
    ).toBe(false);
  });
});
