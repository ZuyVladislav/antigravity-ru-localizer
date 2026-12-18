"use strict";

// Offline audit of embedded i18n/en.json inside language_server.exe.
// Checks real UI coverage including hidden tooltips, aria-labels, and ICU plurals.
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const { translateAuditedUiCopy } = require("../localize-antigravity-ru.js");

function extractEmbeddedEntry(binary, targetName) {
  const target = Buffer.from(targetName, "utf8");
  let pos = 0;
  while (true) {
    const header = binary.indexOf(Buffer.from("PK\x03\x04", "binary"), pos);
    if (header < 0 || header + 30 > binary.length) throw new Error(`Embedded ${targetName} not found.`);
    pos = header + 4;
    const comp = binary.readUInt16LE(header + 8);
    const compressed = binary.readUInt32LE(header + 18);
    const size = binary.readUInt32LE(header + 22);
    const nameLen = binary.readUInt16LE(header + 26);
    const extraLen = binary.readUInt16LE(header + 28);
    if (nameLen === target.length && header + 30 + nameLen <= binary.length &&
        binary.subarray(header + 30, header + 30 + nameLen).equals(target)) {
      const start = header + 30 + nameLen + extraLen;
      const raw = binary.subarray(start, start + compressed);
      const out = comp === 8 ? zlib.inflateRawSync(raw, { maxOutputLength: 20_000_000 }) : raw;
      if (out.length !== size) throw new Error(`Size mismatch for ${targetName}`);
      return out.toString("utf8");
    }
  }
}

function sampleIcu(msg) {
  const m = /^\{[A-Za-z0-9_]+,\s*plural,\s*([\s\S]+)\}$/.exec(msg.trim());
  if (!m) return null;
  const body = m[1];
  const otherIdx = body.indexOf("other {");
  if (otherIdx < 0) return null;
  let i = otherIdx + 7, depth = 1;
  while (i < body.length && depth > 0) {
    if (body[i] === "{") depth++;
    else if (body[i] === "}") depth--;
    i++;
  }
  if (depth !== 0) return null;
  const branch = body.slice(otherIdx + 7, i - 1).trim();
  return branch.replace(/#/g, "3").replace(/\{[A-Za-z0-9_]+\}|\$[A-Z0-9_]+\$/g, "Example");
}

function main() {
  const args = process.argv.slice(2);
  const binIdx = args.indexOf("--binary");
  const outIdx = args.indexOf("--out");
  if (binIdx < 0 || outIdx < 0 || !args[binIdx + 1] || !args[outIdx + 1]) {
    throw new Error("Usage: node scripts/audit-i18n.js --binary language_server.exe --out audit-i18n.json");
  }
  const binary = fs.readFileSync(path.resolve(args[binIdx + 1]));
  const en = JSON.parse(extractEmbeddedEntry(binary, "i18n/en.json"));
  let total = 0, covered = 0, structuralOrPunct = 0, missing = [];
  for (const [id, entry] of Object.entries(en)) {
    total++;
    const msg = String(entry.message || "").trim();
    if (!/[A-Za-z]{2}/.test(msg) || /START_|END_/.test(msg) || msg.includes("\n")) {
      structuralOrPunct++;
      continue;
    }
    if (msg.includes(", plural,")) {
      const sample = sampleIcu(msg);
      if (sample && translateAuditedUiCopy(sample)) { covered++; continue; }
      missing.push({ id, kind: "icu", en: msg, sample });
      continue;
    }
    const hasVar = Boolean(entry.placeholders && Object.keys(entry.placeholders).length) || /\$[A-Z0-9_]+\$|\$\d/.test(msg);
    if (!hasVar) {
      if (translateAuditedUiCopy(msg)) covered++;
      else missing.push({ id, kind: "static", en: msg });
    } else {
      const stripped = msg.replace(/\$[A-Z0-9_]+\$|\$\d/g, " ");
      if (!/[A-Za-z]{2}/.test(stripped)) { structuralOrPunct++; continue; }
      const sample = msg.replace(/\$[A-Z0-9_]+\$|\$\d/g, "Example");
      if (translateAuditedUiCopy(sample)) covered++;
      else missing.push({ id, kind: "template", en: msg, sample });
    }
  }
  const evaluable = total - structuralOrPunct;
  const pct = Number(((covered / evaluable) * 100).toFixed(2));
  const report = { total, evaluable, structuralOrPunct, covered, missingCount: missing.length, coveragePercent: pct, missing };
  fs.writeFileSync(path.resolve(args[outIdx + 1]), JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({ total, evaluable, structuralOrPunct, covered, missingCount: missing.length, coveragePercent: pct }));
}

if (require.main === module) main();
