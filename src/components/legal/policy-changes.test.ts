import { expect, it } from "vitest";

import { lastChange, POLICY_CHANGES, POLICY_VERSION, unseenChanges } from "./policy-changes";

it("shows each change until it was seen", () => {
  expect(unseenChanges(0)).toEqual(POLICY_CHANGES);
  expect(unseenChanges(POLICY_VERSION - 1)).toEqual([POLICY_CHANGES.at(-1)]);
  expect(unseenChanges(POLICY_VERSION)).toEqual([]);
});

it("has a last change for each policy", () => {
  expect(lastChange("privacy").date).toBeTruthy();
  expect(lastChange("terms").date).toBeTruthy();
});
