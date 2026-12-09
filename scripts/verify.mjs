#!/usr/bin/env node
/**
 * Verifies the built catalog against the bookmarklet source files.
 * Run after `node scripts/build.mjs`, or with `npm run verify`.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalog = JSON.parse(await readFile(path.join(root, "data", "catalog.json"), "utf8"));

const FORBIDDEN = /arive|wizni|lender portal|freshdesk/i;
const TRAIT_IDS = new Set((catalog.traits ?? []).map((trait) => trait.id));
const TRAIT_EXCLUSIVE = [
  ["offline", "network"],
  ["self-contained", "web-app"],
];
const EMOJI = /^(?:\p{Extended_Pictographic}|[\u2190-\u21FF\u2300-\u27BF])/u;
const problems = [];
const seenNames = new Set();
const slugs = new Set(catalog.items.map((item) => item.slug));

for (const item of catalog.items) {
  const source = await readFile(path.join(root, item.source), "utf8");
  const body = source.slice(source.indexOf("*/") + 2).trim();

  if (item.external) {
    // Points at another repo's install page. There is no payload here to decode,
    // and shipping an empty bookmarklet would be worse than shipping none.
    if (!/^https?:\/\//.test(item.href)) problems.push(`${item.slug}: external href is not an http(s) URL`);
    if (body) problems.push(`${item.slug}: external entry carries code`);
    if (item.bytes !== 0) problems.push(`${item.slug}: external entry has a byte count`);
    if (!item.author || !item.credit) problems.push(`${item.slug}: external entry must name its author and source`);
  } else {
    if (decodeURIComponent(item.href.replace(/^javascript:/, "")) !== body) {
      problems.push(`${item.slug}: href does not decode back to ${item.source}`);
    }
    try {
      new Function(body);
    } catch (error) {
      problems.push(`${item.slug}: does not parse (${error.message})`);
    }
    if (item.bytes !== Buffer.byteLength(body)) problems.push(`${item.slug}: byte count mismatch`);
  }
  if (FORBIDDEN.test(body) || FORBIDDEN.test(item.name) || FORBIDDEN.test(item.description)) {
    problems.push(`${item.slug}: contains a forbidden vendor reference`);
  }
  if (!item.description || item.description.length < 20) problems.push(`${item.slug}: description too short`);
  if (!item.tags.length) problems.push(`${item.slug}: no tags`);
  if (!item.traits?.length) problems.push(`${item.slug}: no traits`);
  for (const trait of item.traits ?? []) {
    if (!TRAIT_IDS.has(trait)) problems.push(`${item.slug}: unknown trait "${trait}"`);
  }
  if (new Set(item.traits ?? []).size !== (item.traits ?? []).length) {
    problems.push(`${item.slug}: duplicate trait`);
  }
  for (const [a, b] of TRAIT_EXCLUSIVE) {
    if (item.traits?.includes(a) && item.traits?.includes(b)) problems.push(`${item.slug}: both ${a} and ${b}`);
  }
  if (item.traits?.includes("web-app") && !item.traits?.includes("network")) {
    problems.push(`${item.slug}: loads a web app without the network trait`);
  }
  if (typeof item.testing !== "boolean") problems.push(`${item.slug}: testing is not a boolean`);
  if (Boolean(item.author) !== Boolean(item.credit)) {
    problems.push(`${item.slug}: author and credit must be present together`);
  }
  if (item.credit && !/^https?:\/\//.test(item.credit)) problems.push(`${item.slug}: credit is not an http(s) URL`);
  if (item.demo) {
    if (!/^[\w./-]+\.html$/.test(item.demo)) problems.push(`${item.slug}: demo page is not a relative .html path`);
    else await readFile(path.join(root, item.demo), "utf8").catch(() => problems.push(`${item.slug}: demo page ${item.demo} is missing`));
  }
  if (seenNames.has(item.name)) problems.push(`${item.slug}: duplicate name "${item.name}"`);
  seenNames.add(item.name);
  if (!EMOJI.test(item.name)) problems.push(`${item.slug}: name has no leading emoji`);
}

let shots = null;
try {
  shots = JSON.parse(await readFile(path.join(root, "data", "screenshots.json"), "utf8"));
} catch {
  problems.push("data/screenshots.json is missing or is not JSON (run node scripts/shots.mjs)");
}

const REASONS = ["download", "clipboard", "speech", "external", "other-page", "reload", "no-effect", "dialog", "display"];

if (shots) {
  for (const item of catalog.items) {
    const shot = shots.tools?.[item.slug];
    if (!shot) {
      problems.push(`screenshots: ${item.slug} has no capture (run node scripts/shots.mjs ${item.slug})`);
      continue;
    }
    if (typeof shot.changed !== "boolean") problems.push(`screenshots: ${item.slug} is missing its changed flag`);

    // A tool either has a capture or an explanation, never a capture it does not mean.
    if (shot.file && shot.reason) problems.push(`screenshots: ${item.slug} has both a file and a reason`);
    if (!shot.file && !shot.reason) problems.push(`screenshots: ${item.slug} has neither a file nor a reason`);
    if (shot.file && !shot.changed) problems.push(`screenshots: ${item.slug} ships an image but is marked unchanged`);
    if (shot.reason && !REASONS.includes(shot.reason)) problems.push(`screenshots: ${item.slug} has an unknown reason "${shot.reason}"`);

    if (shot.file) {
      try {
        const png = await readFile(path.join(root, shot.file));
        const header = png.subarray(0, 8).toString("hex");
        if (header !== "89504e470d0a1a0a") problems.push(`screenshots: ${item.slug} is not a PNG`);
        else if (png.readUInt32BE(16) !== shots.width || png.readUInt32BE(20) !== shots.height) {
          problems.push(`screenshots: ${item.slug} is ${png.readUInt32BE(16)}x${png.readUInt32BE(20)}, expected ${shots.width}x${shots.height}`);
        }
      } catch {
        problems.push(`screenshots: ${item.slug} points at a missing file (${shot.file})`);
      }
    }
  }
  for (const slug of Object.keys(shots.tools ?? {})) {
    if (!slugs.has(slug)) problems.push(`screenshots: "${slug}" is not in the catalog`);
  }

  // Stale captures are noise: every PNG has to be one the manifest names.
  const named = new Set(
    Object.values(shots.tools ?? {}).map((shot) => shot.file ? path.basename(shot.file) : null).filter(Boolean),
  );
  for (const entry of await readdir(path.join(root, "screenshots"))) {
    if (entry.endsWith(".png") && !named.has(entry)) problems.push(`screenshots: ${entry} is not in the manifest`);
  }
}

if (catalog.total !== catalog.items.length) problems.push("catalog.total does not match items");
for (const category of catalog.categories) {
  const actual = catalog.items.filter((item) => item.category === category.id).length;
  if (actual !== category.count) problems.push(`${category.id}: count says ${category.count}, found ${actual}`);
}
if (catalog.items.filter((item) => item.featured).length !== 1) problems.push("expected exactly one featured item");

if (problems.length) {
  console.error(`${problems.length} problem(s):\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
const entries = Object.values(shots?.tools ?? {});
console.log(
  `verified ${catalog.items.length} bookmarklets across ${catalog.categories.length} categories, ` +
    `${entries.filter((entry) => entry.file).length} screenshots, ` +
    `${entries.filter((entry) => entry.reason).length} tools explained without one`,
);
