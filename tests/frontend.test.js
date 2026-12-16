"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { initDatabase } = require("../lib/db");

const ROOT = path.resolve(__dirname, "..");

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules" || entry.name === "db") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

describe("Frontend Asset, Syntax & Catalog Integrity", () => {
  it("all JS files parse cleanly with zero syntax errors", () => {
    const jsFiles = walk(path.join(ROOT, "js")).filter((f) => f.endsWith(".js"));
    assert.ok(jsFiles.length >= 15);
    for (const file of jsFiles) {
      const code = fs.readFileSync(file, "utf8");
      assert.doesNotThrow(() => new vm.Script(code, { filename: file }), `Syntax error in ${file}`);
    }
  });

  it("all HTML pages reference existing local CSS, JS, and image assets", () => {
    const htmlFiles = walk(path.join(ROOT, "pages")).filter((f) => f.endsWith(".html"));
    assert.ok(htmlFiles.length >= 12);
    const attrRegex = /(?:href|src)="([^"]+)"/g;
    for (const htmlFile of htmlFiles) {
      const html = fs.readFileSync(htmlFile, "utf8");
      const dir = path.dirname(htmlFile);
      let match;
      while ((match = attrRegex.exec(html)) !== null) {
        const ref = match[1];
        if (!ref || ref.startsWith("http") || ref.startsWith("mailto:") || ref.startsWith("#") || ref.startsWith("data:")) {
          continue;
        }
        const cleanRef = ref.split("?")[0].split("#")[0];
        const target = path.resolve(dir, cleanRef);
        assert.ok(fs.existsSync(target), `Missing local asset "${ref}" referenced in ${path.relative(ROOT, htmlFile)}`);
      }
      assert.ok(html.includes("navigation.js"), `Expected navigation.js in ${path.relative(ROOT, htmlFile)}`);
      assert.ok(html.includes("platform.css"), `Expected platform.css in ${path.relative(ROOT, htmlFile)}`);
    }
  });

  it("all seeded listing photos exist on disk", () => {
    const db = initDatabase(":memory:");
    const listings = db.prepare("SELECT id, photo FROM listings").all();
    assert.ok(listings.length >= 12);
    for (const item of listings) {
      const imgPath = path.join(ROOT, item.photo);
      assert.ok(fs.existsSync(imgPath), `Missing listing photo "${item.photo}" for listing "${item.id}"`);
    }
    db.close();
  });
});
