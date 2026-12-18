// What counts as a stop rather than a failed reply. A stop is never retried.
import { expect, test, describe } from "bun:test";
import { __testing } from "../src/frontend";

const { STOP_ERROR } = __testing as any;

describe("an ending that reads as a stop", () => {
  const stops = [
    "AbortError: The operation was aborted.",
    "Generation aborted",
    "Generation was canceled",
    "The gatekeeper canceled this request before sending.",
    "Your reply was cancelled by a review step.",
  ];
  const errors = [
    "Provider stream failed (502): connection aborted",
    "Provider stream failed (500): upstream timed out",
    "The model canceled its plans and wrote a refusal.",
  ];
  for (const e of stops) test("a stop: " + e, () => expect(STOP_ERROR.test(e)).toBe(true));
  for (const e of errors) test("an error: " + e, () => expect(STOP_ERROR.test(e)).toBe(false));
});
