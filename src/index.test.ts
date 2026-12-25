import assert from "node:assert/strict";
import test from "node:test";

import { add, echo, getCurrentTime } from "./index.js";
import { findExactChatIndex } from "./whatsapp.js";

test("echo returns the supplied text", () => {
  assert.equal(echo("Hello from MCP"), "Hello from MCP");
});

test("add returns the structured sum", () => {
  assert.deepEqual(add(2, 3), { sum: 5 });
});

test("getCurrentTime returns a UTC ISO timestamp", () => {
  const result = getCurrentTime();
  assert.match(result, /^\d{4}-\d{2}-\d{2}T.*Z$/);
  assert.equal(new Date(result).toISOString(), result);
});

test("findExactChatIndex selects only an exact chat title", () => {
  assert.equal(findExactChatIndex(["Team", "Team Updates"], "Team"), 0);
});

test("findExactChatIndex rejects missing or ambiguous chat titles", () => {
  assert.throws(() => findExactChatIndex(["Team"], "team"), /No WhatsApp chat/);
  assert.throws(
    () => findExactChatIndex(["Team", "Other", "Team"], "Team"),
    /More than one WhatsApp chat/,
  );
});
