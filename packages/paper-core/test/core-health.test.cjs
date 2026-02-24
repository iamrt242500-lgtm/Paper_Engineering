const test = require("node:test");
const assert = require("node:assert/strict");
const { createCoreHealth } = require("../dist/index.js");

test("createCoreHealth returns healthy status", () => {
  const result = createCoreHealth();

  assert.equal(result.packageName, "@paper/paper-core");
  assert.equal(result.ok, true);
});
