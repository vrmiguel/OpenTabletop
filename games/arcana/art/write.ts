// Makes Arcana's cards from scans of the 1909 deck (../CREDITS.md):
//   npm run tarot             (then npm run fixtures, npm run covers -- arcana)
// Fetches the scans it doesn't have yet from Wikimedia Commons into build/scans/
// (13 MB in all, a quarter of an hour at the pace Commons allows) and checks
// them against scans.json. Then writes cards.webp and back.webp into the pack's
// assets folder. build/ also gets both as PNGs, to look at before keeping a change.
//
// Like the covers, it draws with the Chrome installed on the machine, or with
// E2E_BROWSER=chromium the one from `npx playwright install chromium`. No test
// compares the pictures: another computer draws them a little differently.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { CARD, COLUMNS, type Frame, type Letter, type Materials, STROKES, back, sheet } from "./faces.ts";
import { BACK, FACES, SCANS, TITLES } from "./scans.ts";

/** The finished files: sharp up close, and small enough to load on a phone. */
const FINISH = { cards: { scale: 0.8, quality: 0.7 }, back: { scale: 1, quality: 0.85 } };

/** Between two scans, in ms: any faster and Commons has us wait ten minutes. */
const BETWEEN = 20_000;

const build = new URL("build/", import.meta.url);
const folder = new URL("scans/", build);
const assets = new URL("../assets/", import.meta.url);
mkdirSync(folder, { recursive: true });

/** Each scan's address and SHA-256. */
const known: Record<string, { url: string; sha256: string }> = JSON.parse(
  readFileSync(new URL("scans.json", import.meta.url), "utf8"),
);

/** Fetches a scan, one at a time and no faster than Commons asks. */
async function fetchScan(url: string): Promise<Buffer> {
  for (let tries = 0; tries < 5; tries++) {
    const response = await fetch(url, { headers: { "User-Agent": "DeckScans/1.0" } });
    if (response.ok) return Buffer.from(await response.arrayBuffer());
    if (response.status !== 429) throw new Error(`${url}: ${response.status}`);
    const seconds = Number(response.headers.get("retry-after")) || 30;
    console.log(`Commons asks to wait ${seconds} seconds`);
    await wait(seconds * 1000);
  }
  throw new Error(`${url}: still too many requests`);
}

const scans: Record<string, string> = {};
for (const name of SCANS) {
  const { url, sha256 } = known[name]!;
  const file = new URL(encodeURIComponent(name), folder);
  const kept = existsSync(file);
  const bytes = kept ? readFileSync(file) : await fetchScan(url);
  if (createHash("sha256").update(bytes).digest("hex") !== sha256) throw new Error(`${name} isn't the scan it was`);
  if (!kept) {
    writeFileSync(file, bytes);
    console.log(`fetched ${name}`);
    await wait(BETWEEN);
  }
  scans[name] = `data:image/jpeg;base64,${bytes.toString("base64")}`;
}

// Playwright is among the client's packages.
const { chromium } = createRequire(new URL("../../../client/package.json", import.meta.url))("@playwright/test");
const browser = await chromium.launch(process.env.E2E_BROWSER === "chromium" ? {} : { channel: "chrome" });
try {
  const page = await browser.newPage();
  await page.setContent("<style>body{margin:0}svg{display:block}</style>");
  await page.addScriptTag({ path: fileURLToPath(new URL("browser.js", import.meta.url)) });
  /** Calls one of browser.js's functions in the page. */
  const scanning = (name: string, ...args: unknown[]): Promise<any> =>
    page.evaluate(([n, a]: [string, unknown[]]) => (globalThis as any).scanning[n](...a), [name, args]);

  const framed: Record<string, { url: string; frame: Frame }> = {};
  for (const name of SCANS) framed[name] = { url: scans[name]!, frame: await scanning("frame", scans[name]) };

  const letters: Record<string, Letter> = {};
  for (const [name, text] of Object.entries(TITLES)) {
    const found: [string, Letter][] | null = await scanning("letters", scans[name], framed[name]!.frame, text);
    if (!found) throw new Error(`${name}: its title doesn't read ${text}`);
    Object.assign(letters, Object.fromEntries(found));
  }
  const materials: Materials = {
    scans: framed,
    letters,
    paper: await scanning("paper", scans["RWS1909 - Cups 11.jpeg"]),
    outlines: await scanning("outlines", STROKES),
  };

  const write = async (name: "cards" | "back", drawing: string, width: number, height: number) => {
    await page.setViewportSize({ width, height });
    await page.evaluate((s: string) => ((globalThis as any).document.body.innerHTML = s), drawing);
    // Until the images inside the drawing are ready.
    await page.waitForTimeout(500);
    const png: Buffer = await page.screenshot({ omitBackground: true });
    writeFileSync(new URL(`${name}.png`, build), png);
    const url = `data:image/png;base64,${png.toString("base64")}`;
    const { scale, quality } = FINISH[name];
    const webp: string = await scanning("webp", url, width * scale, height * scale, quality);
    const bytes = Buffer.from(webp.split(",")[1]!, "base64");
    writeFileSync(new URL(`${name}.webp`, assets), bytes);
    console.log(`wrote ${name}.webp: ${width * scale} by ${height * scale}, ${Math.round(bytes.length / 1024)} KB`);
  };
  const rows = Math.ceil(FACES.length / COLUMNS);
  await write("cards", sheet(FACES, materials), COLUMNS * CARD.width, rows * CARD.height);
  await write("back", back(BACK, materials), CARD.width, CARD.height);
} finally {
  await browser.close();
}
