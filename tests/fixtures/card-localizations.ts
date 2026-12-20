import { expect } from "vitest";

// Use with toMatchObject so additional languages and optional fields are allowed.
export const localizedCardText = {
  title: expect.stringMatching(/\S/),
  rulesText: expect.stringMatching(/\S/),
};
