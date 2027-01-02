import { expect, test, describe } from "bun:test";
import { __testing } from "../src/frontend";

describe("how long words stay on screen", () => {
  test("short words stay the least time, and longer ones long enough to read", () => {
    expect(__testing.timeToRead("Saved.", 4000)).toBe(4000);
    expect(__testing.timeToRead("x".repeat(50), 4000)).toBe(5500);
    expect(__testing.timeToRead("x".repeat(150), 6000)).toBe(12500);
  });
});
