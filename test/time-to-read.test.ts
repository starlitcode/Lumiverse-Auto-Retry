import { expect, test, describe } from "bun:test";
import { __testing } from "../src/frontend";

describe("how long words stay on screen", () => {
  test("short words stay the least time, and longer ones long enough to read", () => {
    expect(__testing.timeToRead("Saved.", 4000)).toBe(4000);
    expect(__testing.timeToRead("x".repeat(50), 4000)).toBe(5500);
    expect(__testing.timeToRead("x".repeat(150), 6000)).toBe(12500);
  });

  test("a button waits for its second press as long as the notification asking for it", () => {
    for (const [kind, least] of [["error", 8000], ["warning", 6000], ["info", 5000]] as const) {
      expect(__testing.armMs("Press Delete again.", kind)).toBeGreaterThanOrEqual(least);
    }
    expect(__testing.armMs("x".repeat(150), "error")).toBeGreaterThanOrEqual(12500);
  });
});
