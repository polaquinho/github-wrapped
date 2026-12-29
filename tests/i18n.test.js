const test = require("node:test");
const assert = require("node:assert/strict");
const TEXTS = require("../js/i18n.js");

// Reduce cada texto a su tipo para comparar solo la estructura.
const shape = (value) => value && typeof value === "object"
  ? Object.fromEntries(Object.entries(value).map(([key, child]) => [key, shape(child)]))
  : typeof value;

test("inglés y español tienen los mismos textos", () => {
  assert.deepEqual(shape(TEXTS.en), shape(TEXTS.es));
});
