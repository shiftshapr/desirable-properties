#!/usr/bin/env node
/**
 * The printed book's cover in one piece: back + spine + front, 7 x 10 in with 0.125 in bleed.
 *
 *   node print-cover.mjs --book <build dir> --pages <interior pages> [--spine <inches>] [--isbn <13 digits>] --out <dir> --chrome <path>
 *
 * --book is any build that drew the cover (it holds cover.html and book.html). The spine is KDP's (black ink, white
 * paper) unless --spine gives another printer's. The barcode corner stays empty, for the printer's own white barcode box (KDP), unless
 * --isbn draws it (Lulu). Writes cover-print.png at 600 dpi; cover_cmyk.py makes the CMYK PDF.
 * The words are desirableproperties-book/content/local/back-cover.md; the list of properties comes from the book.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { marked } from 'marked';
import puppeteer from 'puppeteer-core';
import { barcodeSvg } from './isbn-barcode.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BLEED = 0.125, W = 7, H = 10, FRONT_SCALE = W / 6.69;
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
const book = arg('book'), out = arg('out'), pages = Number(arg('pages')), chrome = arg('chrome');
if (!book || !out || !(pages > 0) || !chrome) { console.error('--book, --pages, --out and --chrome are required'); process.exit(1); }
const spine = Number(arg('spine', pages * 0.002252));

const isbn = arg('isbn', '');
const edge = isbn ? 0.525 : 0.375; // a drawn barcode stays clear of Lulu's safety margin; KDP prints its own white box in the corner

const coverDoc = fs.readFileSync(path.join(book, 'cover.html'), 'utf8');
const css = coverDoc.match(/<style>([\s\S]*?)<\/style>/)[1].replace(/@page[^{]*\{(?:[^{}]|\{[^{}]*\})*\}/g, '');
const front = coverDoc.match(/<body>([\s\S]*)<\/body>/)[1];
const toc = fs.readFileSync(path.join(book, 'book.html'), 'utf8').match(/<section class="toc"[\s\S]*?<\/section>/)[0];
const dps = [...toc.matchAll(/<span class="toc-id">(DP\d+)<\/span><span class="toc-title">([^<]*)<\/span>/g)];
if (!dps.length) { console.error('STOP: no Desirable Properties in the contents'); process.exit(1); }
const md = fs.readFileSync(path.join(HERE, '../../desirableproperties-book/content/local/back-cover.md'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
const [lead, foot] = md.split(/^---$/m);
const total = 2 * (BLEED + W) + spine;

const html = `<!doctype html><html><head><meta charset="utf-8"><style>${css}
html, body { margin: 0; }
.wrap { position: relative; width: ${total}in; height: ${H + 2 * BLEED}in; overflow: hidden; color: #f3f0e8;
  background: radial-gradient(ellipse 5in 6.4in at ${BLEED + W + spine + W / 2}in 6.7in, #142230 0%, transparent 100%), radial-gradient(ellipse 5in 6.4in at 3.6in 3.6in, #121e2a 0%, transparent 100%), #0b0f15; }
.front { position: absolute; left: ${BLEED + W + spine}in; top: ${BLEED}in; width: ${W}in; height: ${H}in; }
.front .cover .cover-seal { right: 0.5in; }
.front .cover { zoom: ${FRONT_SCALE}; height: ${H / FRONT_SCALE}in; background: none; }
.spine { position: absolute; left: ${BLEED + W}in; top: ${BLEED}in; width: ${spine}in; height: ${H}in; font-family: Montserrat, sans-serif; }
.spine > div { position: absolute; left: 50%; top: 50%; width: 9in; transform: translate(-50%, -50%) rotate(90deg); display: flex; align-items: center; justify-content: space-between; white-space: nowrap; text-transform: uppercase; }
.spine .t { font-size: 28pt; font-weight: 700; letter-spacing: 0.04em; color: #fbfaf6; line-height: 1.1; }
.spine .s { font-size: 10.5pt; font-weight: 600; letter-spacing: 0.12em; color: #d4af37; margin-top: 0.05in; }
.spine .p { font-size: 10pt; font-weight: 600; letter-spacing: 0.16em; color: #d4af37; text-align: right; line-height: 1.6; }
.back { position: absolute; left: ${BLEED}in; top: ${BLEED}in; width: ${W}in; height: ${H}in; box-sizing: border-box; padding: 0.8in 0.8in 0; font: 12pt/1.5 'Source Serif 4', serif; }
.back p { text-align: left; margin: 0 0 0.75em; }
.back h2 { font: 700 20pt/1.25 Montserrat, sans-serif; color: #d4af37; margin: 0 0 0.6em; }
.back ol { list-style: none; margin: 0.25in 0 0; padding: 0.2in 0 0; border-top: 1px solid #b8892a; columns: 2; column-gap: 0.3in; font: 8.4pt/1.3 Inter, sans-serif; color: #d9d4c7; }
.back li { display: flex; margin: 0 0 0.4em; break-inside: avoid; }
.back li b { flex: 0 0 3.2em; color: #d4af37; font-weight: 600; }
.back .foot { position: absolute; left: 0.8in; bottom: 0.5in; width: 3in; font: 8.8pt/1.5 Inter, sans-serif; color: #d9d4c7; }
.back .foot p { margin: 0 0 0.35em; }
.barcode { position: absolute; right: ${edge}in; bottom: ${edge}in; width: 2in; height: 1.2in;${isbn ? ' background: #fff;' : ''} }
</style></head><body><div class="wrap">
<div class="back">${marked.parse(lead)}<ol>${dps.map((m) => `<li><b>${m[1]}</b><span>${m[2]}</span></li>`).join('')}</ol><div class="foot">${marked.parse(foot || '')}</div><div class="barcode">${isbn ? barcodeSvg(isbn) : ''}</div></div>
<div class="spine"><div><div><div class="t">The Layered Web</div><div class="s">The Desirable Properties of a Meta-Layer</div></div><div class="p">Foreword by<br>Vint Cerf</div></div></div>
<div class="front">${front}</div>
</div></body></html>`;

fs.mkdirSync(out, { recursive: true });
const file = path.join(out, 'cover-print.html');
fs.writeFileSync(file, html);
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--allow-file-access-from-files'] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: Math.ceil(total * 96) + 2, height: 986, deviceScaleFactor: 6.25 });
  await page.goto(pathToFileURL(file).href, { waitUntil: 'networkidle0', timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);
  const over = await page.evaluate(() => {
    const bottom = document.querySelector('.back ol').getBoundingClientRect().bottom;
    const top = Math.min(document.querySelector('.back .foot').getBoundingClientRect().top, document.querySelector('.barcode').getBoundingClientRect().top);
    return bottom > top ? Math.round(bottom - top) : 0;
  });
  if (over) throw new Error(`STOP: the back cover text runs ${over} px into the barcode area`);
  await (await page.$('.wrap')).screenshot({ path: path.join(out, 'cover-print.png') });
} finally {
  await browser.close();
}
fs.writeFileSync(path.join(out, 'cover-print.json'), JSON.stringify({ pages, spine, width: total, height: H + 2 * BLEED }));
console.log(`cover-print.png: ${total.toFixed(4)} x ${H + 2 * BLEED} in, spine ${spine.toFixed(4)} in for ${pages} pages`);
