import test from "node:test";
import assert from "node:assert/strict";
import { slugify, pick } from "../src/utils/helpers.js";

test("slugify normalizes accents and punctuation", () => {
  assert.equal(slugify("RÉDWÍNE — Project Building!"), "redwine-project-building");
});

test("pick copies only explicitly whitelisted fields", () => {
  assert.deepEqual(pick({ title: "Hello", role: "admin", published: true }, ["title", "published"]), { title: "Hello", published: true });
});
