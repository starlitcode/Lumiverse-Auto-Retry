// What a retry says it waits for. An error that clears if you wait is a rate
// limit, a server that could not be reached, or a busy server, and each is
// said as itself.
//
// Run with: bun test

import { expect, test } from "bun:test";
import { __testing } from "../src/frontend";

const { waitWhy } = __testing as any;

test("a rate limit is said as one", () => {
  expect(waitWhy("429 Too Many Requests")).toBe("Rate limited");
  expect(waitWhy("Rate limit reached for requests per minute")).toBe("Rate limited");
  expect(waitWhy("You are being rate-limited, slow down")).toBe("Rate limited");
});

test("a server that could not be reached is not called a rate limit", () => {
  expect(waitWhy("Generation failed: ECONNREFUSED: Unable to connect. Is the computer able to access the url?")).toBe("Could not connect");
  expect(waitWhy("fetch failed: getaddrinfo ENOTFOUND kiln.example")).toBe("Could not connect");
});

test("a connection that dropped part way is said as dropped", () => {
  expect(waitWhy("The connection was reset by the server")).toBe("The connection dropped");
  expect(waitWhy("read ECONNRESET")).toBe("The connection dropped");
  expect(waitWhy("socket hang up")).toBe("The connection dropped");
});

test("a busy server is said as busy", () => {
  expect(waitWhy("Lantern stream failed (503): The model is overloaded")).toBe("The server was busy");
  expect(waitWhy("Lantern (OpenAI-compatible) stream failed (504): Gateway Timeout")).toBe("The server was busy");
});
