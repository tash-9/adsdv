import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

function walk(folder: string): string[] {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    return entry.isDirectory() ? walk(full) : full.endsWith(".ts") ? [full] : [];
  });
}

test("inner layers do not import express or presentation", () => {
  const app = path.resolve(__dirname, "../../../src");
  for (const folder of ["application", "data_access", "domain", "core"]) {
    for (const file of walk(path.join(app, folder))) {
      const code = fs.readFileSync(file, "utf8");
      assert.equal(code.includes("express"), false, `${file} must not import express`);
      assert.equal(code.includes("presentation"), false, `${file} must not import presentation`);
    }
  }
});

test("application does not import sqlite or database", () => {
  const folder = path.resolve(__dirname, "../../../src/application");
  for (const file of walk(folder)) {
    const code = fs.readFileSync(file, "utf8");
    assert.equal(code.includes("node:sqlite"), false, `${file} must not import sqlite`);
    assert.equal(code.includes("database"), false, `${file} must not import database`);
  }
});
