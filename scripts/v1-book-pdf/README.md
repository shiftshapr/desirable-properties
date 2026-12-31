# Edition PDFs builder

`build.mjs` builds an edition's book PDF and one PDF per chapter from exactly its edition list. It is run by
the backend job `scripts/edition_pdfs.py`, which gates, stores and publishes the result; see docs/EDITIONS.md,
"Releasing an edition's PDFs". By hand: `node build.mjs --edition <id> [--out-dir DIR] [--build-date YYYY-MM-DD]`
(`node build.mjs --help` lists every option). Tests: `node --test build.test.mjs`.

## Print and e-reader files

Made by hand from a released edition (or `--review-draft` while testing), all from one build:

1. Interior, 7 x 10 in: `node build.mjs --edition 1.1 --print --no-chapters --out-dir P`, then to grey:
   `gs -q -dNOPAUSE -dBATCH -sDEVICE=pdfwrite -sColorConversionStrategy=Gray -dProcessColorModel=/DeviceGray -dDownsampleGrayImages=false -dPreserveAnnots=false -sOutputFile=P/interior.pdf P/book.pdf`
   KDP takes this file as it is (No Bleed). Lulu's copy: `python3 lulu_bleed.py P/interior.pdf P/interior-lulu.pdf` (7.25 x 10.25 in).
2. Cover: `node print-cover.mjs --book <a normal build> --pages <interior pages> --out P --chrome <path>`, then
   `python3 cover_cmyk.py P`. Give Lulu's spine with `--spine` and the barcode with `--isbn`; leave both out for KDP.
3. EPUB: `python3 epub.py --html P/book.html --cover <cover.jpg> --out P/book.epub --version 1.1 --isbn <isbn>`, then `epubcheck`.
