"use strict";

const assert = require("node:assert/strict");
const catalog = require("../dicts/command-menu-2.43.1.json");
const {createCommandMenuLookup} = require("./command-menu.js");
const lookup = createCommandMenuLookup(catalog);

assert.equal(Object.keys(catalog.builtins).length, 23);
assert.equal(catalog.plugins.reduce((sum, group) => sum + Object.keys(group.skills).length, 0), 80);
for (const [name, entry] of Object.entries(catalog.builtins)) {
  assert.deepEqual(lookup(name, entry.prefix + " ...", ""), [entry.label, entry.description]);
}
for (const group of catalog.plugins) {
  for (const [name, fields] of Object.entries(group.skills)) {
    for (const provider of group.providers) {
      assert.deepEqual(lookup(name, "Plugin description", provider), fields);
    }
    assert.equal(lookup(name, "Plugin description", "My plugin"), null);
    assert.equal(lookup(name, "", group.providers[0]), null);
  }
}
assert.equal(lookup("План", "Plan carefully before executing a task.", "")[0], "План");
assert.equal(lookup("grill-me", "Interview me to align on a plan.", "")[0], "Уточнить задачу");
assert.deepEqual(
  lookup("swarm", "(Preview & Quota Heavy) Run a swarm: several agents working in parallel on one task, each in its own conversation, collaboratin...", ""),
  [catalog.builtins.swarm.label, catalog.builtins.swarm.description]
);
assert.equal(lookup("goal", "Run until the specified goal is completely finished.", "")[0], "Цель");
assert.equal(lookup("compact", "Compact the conversation now (summarize history to free up the context window).", "")[0], "Сжать диалог");
assert.equal(lookup("schedule", "Run an instruction on a recurring schedule or as a one-time timer.", "")[0], "Расписание");
assert.equal(lookup("theme", "Create, customize, and package UI theme plugins (color palettes, syntax highlighting...", "")[0], "Тема оформления");
assert.equal(lookup("swarm", "My custom swarm workflow", ""), null);
assert.equal(lookup("plan", "My personal project plan", ""), null);
assert.equal(lookup("boost", catalog.builtins.boost.prefix, "Another author"), null);
assert.equal(lookup("agents-sdk", "My own description", ""), null);
assert.equal(lookup("constructor", "Arbitrary name", "Cloudflare"), null);
assert.equal(lookup("custom-file.pdf", "A file", ""), null);
console.log("Command menu: 23 built-in commands/skills, 80 provider-qualified skills and negative cases passed.");
