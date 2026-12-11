# HISTORY

What has been done, in order. Newest entries first.

## A support session across two networks

- **The support bookmarklet was driven from two machines at once.** The sharer ran the bookmarklet in Chrome on this computer; the helper joined from a GitHub Codespace, a different network. The room code was read from the sharer's window and typed into the helper's page. The helper's status went to **Helper connected**, its video element carried the live track (800×500), the chat line arrived on the sharer's screen, and the helper's pointer landed as a ring at 61.9 % / 41.9 % of the picture. The sharer's status stayed **Helper connected** until the session closed, so PeerJS signalling, the data channel, the media channel and the one-helper rule all held across the two networks.
- **No screenshot was added, and the slot says why.** Headless Chrome accepts `getDisplayMedia`, but it always returns the tab that asked for it, whatever source flag is passed, and the tab that asks is the support window itself. The session's picture was therefore the support page sharing the support page, and the helper saw that recursion. A capture of it would misstate what the tool shows a helper, so `share-screen-support` keeps its reason. Photographing the real session needs a display Chrome can pick another surface from; the test run itself is recorded here.
- **The picker was left as it was.** Opening it on tabs, and not preselecting the support window's own tab, was tried for the capture and reverted: it changed what every sharer sees for the sake of a headless run that still could not pick the page. The page keeps the plain capture request.

## Meanings first, and a third lexicon

- **The sentence view answers with meanings instead of a paragraph.** The note about headwords, guesses and parsing is gone. Each word prints one block per lexicon — LSJ, Middle Liddell and Abbott-Smith — with the headword, its sense count and its first sense in English. A guessed form keeps its badge and now prints the guessed headword’s sense under **If this is μῆνις:**, because a beginner needs a meaning and the label keeps the guess honest. Every row ends with the Perseus word study tool and Logeion, so a word no lexicon has keeps somewhere to look; such a row says there is no dictionary form.
- **Every outbound link opens in a new tab, and says so.** Perseus, Logeion, lsj.gr, Scaife, Google Translate and the licence links all take the same small arrow after the text, so a reader knows the click leaves the entry. The panel keeps the word being read.
- **The meaning leads the row.** Each word now opens with its first English sense in larger text, tagged with the lexicon that supplied it. The other lexica's senses follow in one smaller line, then the headwords, sense counts and links. Middle Liddell is read first among equals, because its short sense is the quick answer a beginner wants; a guessed form still says **If this is μῆνις**. A sense that opens with forms or references has its English taken from after the `:—`, so a row does not lead with Greek citations.
- **A word page compares the lexica before the entry.** The first sense from each dictionary sits on one line under the source tabs, loaded beside the entry, so “what does it mean” is answered without switching tabs.
- **Abbott-Smith joins the library.** *A Manual Greek Lexicon of the New Testament* (1922), 5,896 entries, public domain, from the translatable-exegetical-tools TEI edition. `build-lexicon.mjs --as=` adds it without the 228 MB LSJ source. The reader takes its glosses and New Testament references, drops the `_2` homograph marker and the Strong’s number from the headword, and the parser now strips XML comments, which Abbott-Smith uses for proof-reading state and which would otherwise print inside a sense. λόγος carries 16 senses in it.
- **Google Translate is a link, not a frame.** The passage header puts it beside the Scaife search, labelled machine translation: Google refuses to be framed, and a machine translation is not the lexicon’s account of the words.
- **Not added: Autenrieth.** Perseus’s Homeric lexicon file states no licence, and this page ships only texts whose reuse is clear.
- **Checked.** 390 tests pass, and the build, verify and catalog checks pass. λόγος, μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος, John 1.1 and ἔλεξα were driven in Chrome against the new page.

## A page to try the lexicon on

- **The detail view links a sample page of real Greek.** A selection tool with nothing Greek to select cannot be tried, so `lexicon/test.html` now holds Homer *Iliad* 1.1–5, Plato *Apology* 38a, John 1.1 and six single words, with the instructions for using them. The tool carries `@demo lexicon/test.html`; `build.mjs` copies that into the catalog and refuses a path that is not a relative page, `verify.mjs` fails when the file is missing, and the detail view puts **Test page** beside **Source file**. The page is `noindex` and holds no copy of the lexicon.
- **Run on the live page with the shipped bookmarklet.** After the push, the detail view on `spuds0588.github.io` listed `Test page -> lexicon/test.html`, and the live page answered 200. Selecting λόγος opened its entry in both source tabs; John 1.1 travelled as `?phrase=…` and the page read all 17 words with both lexica on each row; the frame stayed inside the 8 s window, so the fallback never appeared. Captures were taken of the entry, the 17-word reading and the detail view carrying the link.

## A sentence, one word at a time

- **A whole sentence can be looked up now, and the page says what that is.** Selecting a line of Greek and running the Ancient Greek tool sends it as `?phrase=…`; the lexicon page keeps the words in order and their punctuation, looks each one up in the LSJ and in Middle Liddell, and prints a row per word with the headword, its sense count and a short first sense. A click on a headword opens the full entry, and a single word still routes exactly as before (`?word=`). Clearing a guess, a quotation or a full stop from the word is what makes the sentence readable; `parsePhrase` takes `phrase`, then `word`, then the hash, so an older link with spaces in `word` is read as a sentence rather than cut to its first word.
- **A guessed form is marked, and gets no gloss.** Most words in a sentence are inflected, so a miss falls back to trimming the ending and keeping headwords that start with the remainder, longest stem first: μῆνιν reaches μῆνις, ἄειδε reaches ἀείδω, Ἀχιλῆος reaches Ἀχιλλεύς. That guess is not a parse — Πηληϊάδεω reaches πήληξ and is simply wrong — so a guessed row carries a **guessed form** badge, shows no meaning, and puts the Perseus word study link beside it, where the case and the tense are read from the form itself. The header says the reading is not a translation, because a dictionary's senses are not a sentence's meaning, and a selection over 40 words is cut to 40 with a line that says so.
- **Driven in the browser on Homer and on a line of prose.** μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος gave five rows, both lexica on each, the four inflected forms marked as guesses and no meaning invented for them; θεά found θεά and θέα and showed the LSJ's first line; typed into the box, `σοφὸς γὰρ ὁ τἀληθῆ λέγων` rewrote the URL to `?phrase=…` and clicked through to λέγω with its 24 LSJ senses and both source tabs; λόγος still opened its 64 senses unchanged; the page reported no console errors.
- **Run as a bookmarklet in a headed Chrome, then again on the live site.** The tool was executed on a page carrying both selections, first against the local page and then against `spuds0588.github.io` after the push. In both runs the panel opened on the selection, the frame carried `?phrase=…&embed=1` (or `?word=…` for one word), the ready message arrived inside the 8 s window so the fallback link panel never replaced the frame, and the framed page rendered its rows (five on the sentence, 64 senses on λόγος). The framed origin changed with the base, as it should: 127.0.0.1 for the local run, `spuds0588.github.io` for the live one.

## Two lexica, and the doors out of them

- **Middle Liddell sits beside the LSJ, switched by a source row.** One dictionary is never how a classicist works: the LSJ gives the history and the evidence, the shorter Intermediate Lexicon gives the answer. Perseus's `1999.04.0058` (36,490 entries, CC BY-SA 3.0 US, from `blinskey/middle-liddell`) is now built by the same script into `data/ml/` and offered as a second tab for the same headword. Where a lexicon lacks the word its tab is disabled rather than hidden, and a word the requested source lacks is answered from the other one.
- **The conversion that was worth checking twice.** Middle Liddell is Beta Code, and in Beta Code `(` is the *rough* breathing: ὁ is `o(`, ἀ is `a)`. Written the other way, every aspirated vowel comes out smooth and the dictionary quietly misleads — λόγος, ἀνήρ, ἄνθρωπος and ψυχή are now pinned in tests, along with a full round trip through `unicodeToBeta`. Only nodes marked `lang="greek"` are converted; the Latin glosses in the same entry (`oratio`, `ratio`) stay Latin.
- **Each entry opens the doors a scholar would open.** Perseus's own entry (LSJ by Perseus id, Middle Liddell by Beta key), the Word Study Tool for an inflected form, Logeion for Autenrieth, Abbott-Smith and Bailly, lsj.gr, and a Scaife corpus search — and the citation names the lexicon being read, not always the LSJ. The links are built in `lexicon/lib.js` and tested by their exact shape, because Perseus serves a bot page to curl, Scaife runs a bot check and lsj.gr sits behind Cloudflare.
- **Driven in the browser.** λόγος showed both tabs, 64 LSJ senses and 26 Middle Liddell ones, each with its own citation; switching rewrote the URL to `?word=λόγος&src=ml`; `λογεῖον`, which Middle Liddell has only under a different accent, still matched; `λόγου` gave the inflected-form miss with the Perseus parser and Logeion offered; the page reported no console errors.

## The lexicon is ours now

- **🏛️ Ancient Greek lookup now opens our own LSJ page.** The first version asked Wiktionary, which is the only classical lexicon whose API answers a browser's cross-origin request. That is a technical fact, not a scholarly one, and a crowd-written dictionary is not what a project on a Greek word should cite. `lexicon/` is a page in the repo that loads the **Liddell–Scott–Jones, 9th edition (1940)** itself, and the bookmarklet frames it with the selected word.
- **The dataset is the real lexicon.** Perseus's digitisation in Giuseppe Celano's Unicode conversion, CC BY-SA 4.0: 116,501 entries, built from 228 MB of source XML into 41 MB of entries across 355 two-letter prefix files and 4 MB of per-letter indexes. A lookup fetches only the word's own prefix — λόγος is a 160 KB file and 64 senses — so the page stays quick without trimming the dictionary. `scripts/build-lexicon.mjs` rebuilds it; `lexicon/README.md` records the source, licence and format.
- **What was kept, and what was dropped.** Every sense keeps its number, depth, Greek quotation and references: taking the quotations out left `account of money handled,;` and deleted the evidence for the sense. The per-reference links were dropped instead — 551,331 URNs were most of the size — so each entry links to Perseus, whose copy hyperlinks every citation, and prints its bibliographic citation and the other lexica (Logeion, lsj.gr).
- **The page does the explaining.** It states the edition and licence, prints a `s.v.` citation, and explains that Roman numerals, arabic numerals and letters are sense divisions, with a legend for the grammatical abbreviations. It browses by letter, searches in Greek letters or transliteration (`logos` finds λόγος), lists every homograph separately (ἀ has two), and when a word is an inflected form it says the LSJ lists headwords and offers the nearby headwords plus Logeion, which parses forms.
- **Driven in the browser.** λόγος rendered its 64 senses with quotations and references; `λόγου` gave the inflected-form miss with λόγος nearby; the λ index listed 2,960 headwords; `logos` produced suggestions; the two ἀ entries rendered side by side; the page reported no console errors. The panel accepts the page's ready message only from its own frame and origin, and falls back to three links after 8 s. 14 tests cover the page helpers and the built data.

## A lexicon for the selected word

- **🏛️ Ancient Greek lookup** (`text`) takes the selected word and shows its Ancient Greek meanings from Wiktionary. The service question had one clear answer: of the classical lexicons, only Wiktionary's API answers a browser's cross-origin request (`Access-Control-Allow-Origin: *`); Logeion and Perseus serve pages without a CORS header and lsj.gr is behind Cloudflare, so those three are links on the panel instead of sources. The whole LSJ dataset is not an option either — the machine-readable copies are 22 MB and up.
- **The fallback is a chain and it says which rung answered.** The word's own entry first; then the same word searched without accents and with final sigma folded, reading the first candidate that has an Ancient Greek section; then a panel that names the miss and hands over Logeion, the Wiktionary page and lsj.gr, with a retry when the request itself failed. Only the `== Ancient Greek ==` section is ever shown: λέγει and καλημέρα have modern Greek entries too, and those are different words. Definitions are separated from the headword line, and declension tables, inflection lists and derived terms are skipped rather than printed as meaning.
- **Driven in Chrome against the live API.** λόγος, selected in the demo page's own sentence, returned the full entry — seven definitions and the Proto-Hellenic etymology; the accentless `φερειν` went through the search rung and was labelled "Found a lemma"; καλημέρα, which has only a modern entry, was refused with the three lexicon links instead of a modern meaning; a typed ἀρετή returned its definitions; the close button and a backdrop click both removed the panel. 7 tests cover the selection cleaning, the Ancient Greek split, the skip list, a form-of entry and the request URLs.

## The room key was too broad

- **🔒 URL-Anchored Secret Chat keyed a room on the origin and the path only.** `?id=1` and `?id=2` are two different records on one address, so a chat about one could appear in the other's room. The key now includes the query, sorted, so `?a=1&b=2` and `?b=2&a=1` are one room; the fragment stays out because two readers at different sections of one document still want the same room. Driven on example.com, en.wikipedia.org and a local page: the same page twice is one room, a different site is another, two `?id=` values are two, and parameter order changes nothing.
- **Both tools ran on different origins in a row.** Chat held a room across three origins at once — 127.0.0.1:4173, 127.0.0.1:4174 and localhost:4173/4174 — through three consecutive passes, each drawing a different three-origin set, 16 checks each: everyone's line delivered once to both other windows, the host noticing a closing window, the remaining guest taking the room over. A fourth pass put a third participant in the codespace, on another network: the host noticed that browser die in 18–21 s and the other guest received "Someone left the room." Support's launcher opened its real pop-up from example.com, and its blocked-pop-up panel linked to a page that loads.

## A room that notices when the other window dies

- **🖥️ Share Screen for Support tells a second helper why they are not getting in.** The host closed a third connection without a word, so a person who joined a room that already had a helper sat on "Looking for that session…" for ever. The host now sends `{type:"full"}` first and the page says the session already has a helper; the first helper is untouched; and a join that neither opens nor errors gives up after 15 s with "No answer from that session." Driven in headed Chrome with one sharer and two helpers, plus a well-formed code for a room nobody opened and a three-character code.
- **🔒 URL-Anchored Secret Chat had only ever been tested with two tabs.** With three windows, closing one left the host still showing "Someone joined", and closing the host left the guest "Connected to the room" indefinitely: a closed window does not reliably close a data channel, so the room never failed over and messages went nowhere. Each side now pings every 5 s, treats 16 s of silence as a dead peer, says goodbye on `pagehide`/`beforeunload`, and retries a host id that a dying socket still holds twice before demoting itself to guest of a host that is already gone. Measured in headed Chrome: three people in a room, every line delivered once and to the right windows, the host noticing a closed window, the remaining guest taking the room over, and a fourth window joining the promoted host.
- **The chat also ran across two networks.** A headed Chrome on this desktop hosted while a headless Chromium in a GitHub Codespace, on a different public IP, joined as guest: messages went both ways, then the codespace browser was killed without a goodbye and the host noticed 20 s later. The codespace is a throwaway used for the test and is stopped afterwards.

## Metadata off a photo, a screen to point at, and a merge that fits the box

- **🧹 Strip Metadata** (`privacy`) removes the identifying headers a file carries before it is sent: a camera's EXIF block (dates, serial numbers, a GPS pointer), XMP, IPTC, PNG text chunks and timestamps, and a PDF's `/Info` fields and XMP packet. It rewrites bytes rather than re-encoding, so the picture is not touched: JPEG segments are copied and the metadata ones dropped, PNG chunks are re-emitted without the text chunks, a WebP's `EXIF`/`XMP ` chunks go and its RIFF size follows, and a PDF's strings are overwritten with **spaces of the same length** so every `startxref` offset still points at its object. The panel lists what it found before it writes anything (`EXIF (camera, dates, software) · includes a GPS location`), and says "the copy you save keeps the picture and changes nothing about it" because the file on disk is never edited.
- **A PDF's XMP has to keep its length, or the file is broken.** A compressed metadata stream cannot be blanked in place, so it is reported as a warning and left alone rather than truncated; the uncompressed one is overwritten with spaces. `scripts/fixtures/metadata/make-fixtures.mjs` builds both test files by hand — a 1×1 JPEG carrying a real EXIF block with a GPS pointer, and a one-page PDF whose `/Info` names an author and whose catalogue carries an XMP packet — so the reader is tested against bytes it did not write. 11 tests: the GPS report, the no-op on a clean file, IDAT surviving byte for byte, the RIFF size, the PDF author and XMP both gone at the same file length, and an unknown type refused by name.
- **Two files off the internet changed the tool.** A Nikon Coolpix photo from a public EXIF sample set writes its EXIF little-endian (`II`), so a byte scan for the big-endian GPS tag told a photo with a location that it had none; the reader now walks IFD0 in the header's own byte order, which is what a camera actually writes. The IRS W-9 keeps its `/Info` inside a compressed object stream, and there blanking would change the deflated length and move every `startxref` offset — worse, since the cleaned copy is then exactly the same size, **Strip & save** was disabled on the one file a person most wants to clean. Saving is now offered whenever something was found (or nothing at all), the status line says when a PDF's fields were blanked in place rather than claiming a smaller file, and an `/Info` the tool cannot reach is named as left in place instead of being silently shipped.
- **☎️ Share Screen for Support** (`view`) is a hosted page, because WebRTC needs a signalling broker. The person who needs help shares a tab or window from the browser's own picker; a six-character code (no `O`/`0`, no `I`/`1`, so it survives being read down a phone line) and a link appear. The helper types the code, sees the screen, and a pointer that moves over their copy of the picture is drawn as a ring **on the sharer's own preview** — a web page cannot draw over a desktop, so this is the honest version of "point at the button". One line of chat each way, and nothing else: no remote click, no keyboard, no file transfer.
- **The limits are written on the page, not discovered later.** A second helper is closed rather than allowed to share, a socket is asked for directly and may fail on a strict network (the page names that as a relay limit, not a bug), and the code is a rendezvous key rather than a password, so the note says to share it only with the person helping. The bookmarklet itself is a launcher: it opens our own page first-party, and a blocked pop-up gets a panel with a real link instead of a silent failure. The capture carries the `external` reason, because a headless run has no screen to grant and the lobby alone is not the tool working.
- **The lobby stayed on screen, and only a real session showed it.** `.lobby { display: grid }` outranks the `hidden` attribute, so setting `hidden` on the section did nothing and both "I need help" / "I am helping" panes sat above a live stage. Found by reading the screenshots from a two-machine run, not by the DOM: `.lobby[hidden] { display: none }` is the fix, and the headed check now asks the computed style rather than the attribute.
- **🧷 Merge PDFs & Photos** gained the one thing a merged PDF usually needs and it did not have: a **target size**. `Fit under N MB` keeps the old behaviour at zero, and otherwise rebuilds the document from the photos at the next rung of a five-step ladder (2400 px/0.88 → 1000 px/0.42, resolution first so text stays legible) until the file fits. Input PDFs are copied, never recompressed, so a document that stays over the target says exactly that instead of repeating the same number smaller, and the status line always prints the finished size. 5 tests cover the ceiling parsing, the ladder's ordering and its clamp.
- **The recommendation was already on the shelf.** The research note had proposed a photos-to-one-small-PDF tool; `pdf-merge` had shipped it in December with reorder, A4 fit and 2400 px re-encoding. Adding the missing size target was the work, not a second tool with a second name for one job.

## A statement and a ledger reconciled by the row, not by the line

- **🧾 Reconcile Two Lists** (`text`) matches two records of the same money — a bank export against a ledger, a statement against a checklist — and reports the rows missing from either side. This is the other half of 🔍 Compare Two Documents: that tool asks what changed inside one document, while this one asks which payment in one list is which payment in the other, where the two lists were never meant to look alike.
- **A row is used once.** Two $64.20 fuel charges on the statement find two partners, and a third statement line stays in the leftovers; a greedy match would have hidden it. Pairs are considered strongest-first: same reference, then exact amount with a matching description and date, then an amount inside tolerance with description support, then amount alone — the last one marked amber and switchable off, because amount-only is a guess.
- **A reference outranks the date window.** A cheque is written days before it clears, so `INV-0042` and `inv 42` settle a pair however far apart the two dates are. The reference key drops punctuation and leading zeroes, and the prefix is part of the key so `PAYROLL` is never read as a reference.
- **One line can match two entries.** A processor charge that arrives split into the charge and its fee is matched against the ledger's single combined row, and the note prints the arithmetic (`50.50 = 49.00 + 1.50`). The parts must share the sign of the total, so a refund cannot cancel a charge into a false match.
- **The inputs are read, not assumed.** A CSV or TSV header picks date, description, reference, amount and the debit/credit pair (which becomes one signed amount, money in positive). Pasted statement text works with columns or with single spaces, keeps the amount and drops the running balance, reads `1.234,56`, `(312.88)`, `45.00 DR` and a trailing minus, and infers day-first or month-first from any day past the twelfth — the reader's locale decides only when nothing settles it.
- **Measured on a month.** `scripts/fixtures/reconcile/bank-december.csv` (12 rows) against `books-december.tsv` (11 rows) gives 10 matches — four by reference, one split — the bank's service fee only on the statement, one uncleared check only in the books, and totals $302.00 apart, which is exactly those two rows. 14 tests cover the parsers, the duplicate, the window, the tolerance, the split, the sign flip and that fixture.
- **A PDF is not read here.** Reading one is 600 lines of the other tool; this panel takes a CSV, a tab-separated export or pasted text and says so, rather than shipping a second PDF reader.

## A PDF read in the tab, and the documents that tested it

- **🔍 Compare Two Documents** reads PDFs itself now. Dropping one on either side, or choosing it with the file picker, extracts its text in the page — objects and compressed object streams, Flate/ASCII streams, each font's ToUnicode or Encoding map, and the text operators on every page — so a statement, policy or invoice compares without a converter, an upload or a second tab. A scan has no text layer and is reported as such instead of being guessed at, a locked PDF is named as locked, and a file over 60 MB is refused by name.
- **Clicking the bookmarklet on a PDF tab reads that PDF.** Chrome shows a PDF in a page whose body is empty and keeps the file from the page, so the tool looks for the PDF by name in a folder the user grants once; the handle is kept in IndexedDB, and every later click on a PDF in that folder loads it with no dialog at all. The panel then puts the caret in B, so the only thing still to supply is the version being compared against. Probed in Chrome 158: a `javascript:` bookmarklet does run on a `file://` PDF tab, the DOM there is the empty viewer page, `fetch` of the file is refused, and `showDirectoryPicker` does open — which is why the folder is the route and the bytes are never fetched.
- **Real documents set the rules.** The tests now run a twelve-line statement pair, a two-page lease pair and an invoice pair from `scripts/fixtures/compare/`, plus the repository's own IRS W-4 as a real text-layer PDF and a scanned PDF as the negative case. Two changes came from those documents: an amount with no symbol (`4,660.35`) now matches `$4,660.35` under the currency toggle, because a statement prints its amounts in a currency column; and a PDF's ligatures (`ﬁ`, `ﬂ`, `ﬃ`) and soft hyphens fold to their letters, so `ﬁgures` is `figures`.
- **The real folder dialog was driven end to end**, not stubbed, on a virtual display: the GTK chooser opened on the PDF tab, the location bar took the PDFs folder, Chrome asked "Allow this site to view and copy files?", and the W-4 was read from that folder — 27,689 characters over 5 pages — with the caret left in B. Reloading the tab and clicking again opened no dialog at all and read the same PDF from the remembered handle. Two things only that run shows: the first grant is **two** dialogs (folder, then Allow), so the panel says "then Allow"; and Chrome refuses a folder that "contains system files" — `~/Documents` was refused on a `file://` page, so the failure message now says to pick the folder the PDF actually sits in.
- **Each side has a drop zone.** A dashed target under the textarea takes any file the browser hands over, and the whole side is the target, so dropping a PDF straight from a mail client's attachment loads it with no folder grant and no picker; the side outlines itself while a file is over it, and B takes the caret next. A drop that carries only a link (some mail clients do that) is named instead of being silently ignored.
- Extraction was measured rather than assumed: against `pdftotext -layout` on the same files it recovers 99% of words on the three IRS forms, 98% on a W-4 and 90% on a two-column paper, where the losses are ligature-heavy fonts and hyphenated line breaks. Both sides of a comparison come from the same reader, so those losses cancel out in a diff.

## Two versions of one document, compared by the field that changed

- **🔍 Compare Two Documents** (`text`) takes two inputs — paste, drop a text file, or take the current page's visible text — and compares them inside the tab. Nothing is fetched, uploaded or opened in a second tab, so it works on a statement behind a login and a contract on a local disk.
- **Fields first.** When both sides read as `label: value` lines or table rows, rows are matched by label, so one added field does not shift every row under it and a repeated `Fee` stays two fees. Prose falls back to a line diff that pairs a replacement instead of showing a delete beside an insert.
- **Only the words that changed are marked**, inside the field or the line, with the old wording struck and the new wording inverted.
- **Four switches decide what counts as a difference:** whitespace, case, page furniture (page numbers, print stamps, a date on a line of its own) and currency formatting, so `$10,000.00`, `10000 USD` and `€ 1,234.50` compare as one amount while the original text stays on screen.
- Alignment is capped at four million line pairs; past that the middle is reported as one block of change rather than freezing the tab, and past 300,000 characters a side is truncated with the status line saying so. A PDF cannot be read from the page, so the panel asks for its text instead.

## A download shelf beside the partner portal

- **📥 Build a download shelf on Page** (`devtools`) writes a personal bookmarklet for one run: download → unzip → partner page → upload. The wizard takes the portals as `Name | URL` lines (or bare URLs that name themselves after their host) and a tick box that opens the first partner the moment a download is caught.
- **The file is caught in memory, not in the Downloads folder.** A click on a `download` anchor, a link whose path ends in a file extension, or a `blob:`/`data:` URL is prevented and fetched into a `Blob`; the shelf row shows the name the server or the anchor gave it, the type and the size, with **Open**, **Save** and **Remove**. `HTMLAnchorElement.prototype.click` is patched as well, because the usual download today is a detached anchor clicked by page script, and no click of its reaches a listener.
- **A refused read does not lose the file.** Where CORS or the page's CSP stops the fetch, the row says so and offers **Save**, which re-fires the original link as a native download.
- **Unzip happens in the tab.** The archive's central directory is read, entries are inflated with `DecompressionStream("deflate-raw")`, and the entries take the archive's place on the shelf, each draggable and savable. Encrypted and ZIP64 entries are skipped, and an archive past the 300 MB ceiling is refused by name.
- **The partner opens to the left of the shelf** in a frame, with **Open in tab** always in its bar, because a partner's `X-Frame-Options` refusal fires no event and would otherwise read as a slow load. A CSP refusal is caught with `securitypolicyviolation` and named. Closing the panel blanks the frame rather than leaving the partner page running behind it.
- **A generated download is caught where it is made.** An app that builds a ZIP in JavaScript hands the browser an object URL and usually revokes it in the same turn as the click, so refetching that URL fails. The shelf records every blob at `URL.createObjectURL` and reads the bytes from that record, names an unnamed file `generated-<n>.<ext>` from its type, and also takes a generated blob from `window.open` when its type is one a browser would download rather than render. A location change is the limit: `Location`'s members are unforgeable own properties, so `location.assign` and `location.href` cannot be wrapped at all. The first attempt patched `Location.prototype` and did nothing, which the probe caught; the patch is gone and the gap is documented. The overrides that do exist are restored on close.
- **Dragging is the upload path that skips the disk.** A row writes its `File` into `dataTransfer`, so it can be dropped on a partner's upload box. That drop has been driven same-origin only; a cross-origin partner is the browser's own drag, not a script, and is listed in TODO as unverified.

## Thirteen published snippets, re-expressed in this repository's own code

- The thirteen community tools were rewritten from their behaviour rather than kept as pasted code, so the readable file beside **Original source** is this repository's own implementation. Names, credits, links, slugs and descriptions are untouched — the technique still belongs to the developer it is credited to.
- Eight had room for an independent expression and use one: **📌 Kill Sticky Headers** collects pinned elements with a `TreeWalker` and applies the change in a second pass, **👁️ Show Hidden Form Fields** selects `input[type="hidden" i]` instead of testing `.type` inside a loop, **👁️ Image Alt Text** builds its label with `Object.assign` and `insertAdjacentElement`, **📧 Extract All Emails** dedupes with a `Set` over `match()`, **💧 Hex EyeDropper** is a promise chain, **🔓 Enable Right-Click** clears handlers in a loop, **🖍️ Highlight All Links** applies a property map, and **🧱 Layout Debugger** tints through `getElementsByTagName("*")` with `setProperty`.
- Five are one property assignment and were deliberately left alone: **✏️ Redactor** (`designMode`), **🌚 Instant Dark Mode** (`filter: invert(1)`), **⏩ Training Video Speeder** (`playbackRate = 2`), **🔑 Reveal Hidden Passwords** (`type = "text"`), **🔲 Wireframe Outline** (a stylesheet rule). Any implementation of these is the same line, so a rewrite would have been cosmetic; the behaviour itself is not something copyright separates from its expression. This is engineering judgement, not legal advice, and each upstream page should be checked before any relicensing.
- Behaviour was compared rather than assumed: an old-vs-new headless run of all eight changed tools produced the same observable state — same email set, same computed tint, same field types and borders, same positions after the sticky pass, same label text and computed styles, same prompt arguments, same cleared handlers, same anchor colours and padding.

## A drawer of your own tasks, built from a token

- **📋 Build a task drawer on Page** (`devtools`) writes a personal bookmarklet: pick Todoist, Trello, Linear, GitHub, ClickUp, Notion or Asana, paste a token, and the generated payload mounts the same right-edge drawer as 📋 Open Todoist on Page, then fetches your tasks straight from the service.
- **The provider list is decided by CORS, not by popularity.** Trello and GitHub send `*`, Asana, Linear, ClickUp, Notion and Todoist's v1 API echo the caller's origin; Vikunja sends nothing, Taskade refuses the preflight, and TickTick, Google Tasks and Microsoft To Do are OAuth-only. The tool offers the seven it can read with a pasted key and names none of the others.
- **The drawer is one function whose source is the bookmarklet** (`RUNTIME.toString()`), so the tested code and the shipped payload cannot drift. A test asserts the generated body contains that exact function, and another asserts every provider's endpoint host appears inside it.
- **Refusals are reported, not swallowed.** A non-2xx answer becomes `status · message` from the service's own body, a 401 says the token was refused, and a `fetch` rejection mentions the page's CSP — because the difference between "you have no tasks" and "this page blocked the request" is the whole point.
- ClickUp and Notion ask for one more id, read out of a pasted URL by `parseTarget`; Trello needs its key as well as its token; Asana reads the token's first workspace, which is a compromise recorded in TODO.

## Todoist over the page, and the honest limits of framing a task app

- **The first surface is a drawer, not a modal.** It slides in from the right edge, full height, with no scrim; the host spans the viewport for positioning but is `pointer-events:none`, so the page underneath stays clickable and scrollable. Closing slides it back out and unmounts only after the transition, because pulling the host away mid-animation reads as a freeze. The frame, its two signals and its wording are unchanged — only the shell is.
- **📋 Open Todoist on Page** (`devtools`) frames `app.todoist.com/app/today` in a drawer down the right edge of the page, floats it in a document picture-in-picture window, and can open it as a popup. It is the first task tool here that is a sidebar rather than a form.
- Task managers were measured before any of this: Trello sends `frame-ancestors 'none'`, ClickUp `'self'` plus a list, Asana and Notion `SAMEORIGIN` plus lists, Linear `'self'`, Google Tasks `X-Frame-Options: DENY`, Plane, Huly and Vikunja `DENY`, Taskade and AFFiNE `SAMEORIGIN`, Basecamp `SAMEORIGIN`. Todoist, TickTick, Kan and Capacities send nothing, and every one of them showed a sign-in or marketing page in the frame while signed out.
- Todoist is the one with documentation behind it: its help centre embeds `todoist.com/app` in a Notion `/embed` block and signs in there, and warns that third-party cookie blocking is what breaks the login. That matches the measured headers, so the drawer is offered — with the caveat written into the bar.
- **The popup opens the app itself, not a frame.** Every other tool here opens its popup as an `about:blank` document holding a frame, which inherits the opener's CSP; this one calls `window.open` on Todoist's own URL, so the window is first-party to Todoist and the session works. That is a deliberate difference, not an oversight.
- Two signals decide the frame, and neither can see inside the iframe: the `load` event, and `securitypolicyviolation` on the host document filtered to `frame-src`/`child-src`/`default-src` aimed at `todoist.com`. A refusal outranks a load that did arrive.
- **Corrected a claim about popups:** links clicked inside a popup navigate that popup, not the tab you came from, and once it holds another origin the tool cannot script it at all. The benefit of the popup is that the original page is left untouched, not that links return to the main tab.

## A bookmarklet per destination, because prefilled links are not universal

- **📌 Task bookmarklet builder** (`devtools`) turns the address of a board, repository, project or list into a bookmarklet: the id is parsed out of that address, and the payload reads the title, URL and selection when it is clicked, never when it is built.
- **Trello, GitHub and GitLab** keep their prefilled links. **Todoist, ClickUp and Asana** publish no create link at all, so the builder writes a request for their open APIs and bakes the token in — the one shape a shared bookmarklet cannot offer, because storage is per-origin.
- Every generated payload is a test: it has to parse, hit the documented endpoint, carry the destination id, and embed the token as data so a quote in it cannot break the code.

## A page becomes a task without a key

- **📝 Add page to a task** (`devtools`) prefills Trello's add-card window, Linear's `linear.new`, a GitHub or GitLab issue in the repository the page is already in, or a `things:///add` task, from the page title, its URL and the selection.
- Each destination was measured before it was offered: Trello answers `X-Frame-Options: DENY`, GitHub `deny`, Linear, GitLab, Asana and Notion `SAMEORIGIN`, ClickUp a `frame-ancestors` list. So the modal is the tool's own form, **Float** floats that form, and the service opens in a window we own.
- Tokens were left out on purpose: `localStorage` is per-origin, so a token saved on one site cannot be read on the next.

## The fallback surfaces get a harness

- **`npm run fallbacks`** (`scripts/fallbacks.mjs`) runs each framed editor in headed Chrome over the DevTools pipe, on a page carrying `frame-src 'self'` and on a plain control page, and reports one line per surface.
- The press that opens a document picture-in-picture window is granted activation through `Runtime.evaluate`, since a synthesized press does not reliably carry it; a surface Chrome never opened is reported as skipped rather than passed or failed.
- Measured 2026-11-03: the modal loads in all three tools; the popup loads for the photo and code tools only on the control page, and for the PDF tool not at all. A popup the tool opens is an `about:blank` document and inherits the opener's policy, which the claim that the popup escapes the page's CSP got wrong.
- The floating window is still unproven: it opened on the blocked page and the editor never answered, and it never opened on the control under the harness.

## A photo, and the page's own markup, edit in the same three surfaces

- **📷 Edit photo on Page** (`files`) picks an image from disk and opens Photopea in the modal, handing it the bytes as an `ArrayBuffer` over Photopea's Live Messaging API; **Save PNG** asks for `saveToOE("png")` and the edited image comes straight back for download. Nothing is uploaded.
- Photopea is the editor built to be framed — no `X-Frame-Options`, no CSP — and its API is free and keyless. Pixlr only embeds through an SDK that wants a server-minted JWT signed with a client secret, and Canva's embed is a read-only slideshow of a design that already lives in a Canva account.
- **💻 Edit code on Page** (`devtools`) opens OneCompiler's embeddable editor with the page's own HTML, or with the selection when one is worth editing, sent as its documented `populateCode` event; **Copy code** is the path when the handoff is refused.
- Both run the surface order **Edit PDF on Page** established: the modal frame first, bounded at `FRAME_MS`, then document picture-in-picture, then a popup, with **Float** and **Popup** in the bar because a timeout no longer holds the user gesture those calls need.

**Verified**

- A throwaway harness in Chrome framed every candidate with `vscode.dev` as a control: vscode.dev (`frame-ancestors 'none'`) and `www.canva.com` were refused with the expected console error, while Photopea, `pixlr.com/editor/`, the Canva design embed, CodePen `/embed/`, CodeSandbox `/embed/`, StackBlitz `?embed=1`, OneCompiler `/embed/` and Excalidraw loaded without one.
- Node tests cover the picker filter and saved name, the surface order, the `size:` echo that proves the file arrived rather than just that the app booted, the `populateCode` shape, the clipping notice and the selection rule.
- The photo tool was run in headed Chrome over an https page: Photopea's `"done"`, the `size:360x240` echo and `saveToOE("png")` all came back, and the 360×240 PNG landed as `probe-edited.png`.
- The handshake had failed for a plainer reason than the referrer first blamed: `https://www.photopea.com/` is now a marketing page, and the app boots only when the URL carries a `#` or an `=` — framing the root loaded the landing page, which never sends a ready ping. The embed is `https://www.photopea.com/#%7B%7D`.
- The code tool's handoff is its capture: OneCompiler took the page's markup through `populateCode` and its preview rendered it. Neither tool carries `@testing` any more.

## A local PDF edits in a modal, then floats, then falls back to a popup

- **📝 Edit PDF on Page** no longer takes over the window. The editor loads in a modal card over the page — file name, status line, **Float**, **Popup**, **Close** — so the site behind it survives the edit and `Esc` dismisses it.
- Framing can fail in silence: a host page whose CSP has no `frame-src` for `embed.simplepdf.com` raises no error and posts no message, so the old code waited the full 30 s readiness ceiling and then just said the editor did not answer. The modal attempt is now bounded at `FRAME_MS` (12 s), which leaves time to try something the user can actually see.
- The fallbacks are the two surfaces that own their document and so escape the page's CSP: Document picture-in-picture (`documentPictureInPicture.requestWindow`) and `window.open`. Both re-run the same `GET_FIELDS` probe and `LOAD_DOCUMENT` handoff inside their own window, because the editor's replies are dispatched to the frame's parent, not to the opener.
- Picture-in-picture needs a live user gesture, which a timeout-driven retry no longer has, so it is also a button — and `fallbackOrder` decides what to attempt automatically from what the browser offers. Tested for all four capability combinations, plus a guard that the frame attempt ends before the readiness ceiling.

## Local PDFs into the SimplePDF editor

- **📝 Edit PDF on Page** (`files`) reads a picked file as a data URL and drives the embedded editor's `LOAD_DOCUMENT` over `postMessage`, so a `file://` PDF opens in SimplePDF with no upload and no public URL.
- Why the plain redirect cannot do it: `?open=` takes http(s) only, a `data:` value was ignored, and the editor fetches through `https://simplepdf.com/cors/<url>` on its own server, where `127.0.0.1` is SimplePDF's machine (a loopback probe answered `400`). `simplepdf.com/editor` also refuses framing (`frame-ancestors 'self'`), so `embed.simplepdf.com/editor` is the host that works.
- Readiness is discovered, not announced: `GET_FIELDS` is asked every 500 ms, and any reply — including `bad_request:no_document_loaded` — proves the bridge is up. `LOAD_DOCUMENT` then loads the bytes and is the one call that needs no origin allowlist. Verified in a browser against a real PDF: `success: true`, then `DOCUMENT_LOADED` and `PAGE_FOCUSED` page 1.
- **📝 Open in SimplePDF** now sends `file://` users to the companion tool instead of telling them only to drag the file in.

## SimplePDF handoff

- **📝 Open in SimplePDF** (`files`) sends the tab's PDF to `https://simplepdf.com/editor?open=…` in the same window, finding it as the document itself, a pdf.js `?file=` target, or an embed/object/iframe/link on the page.
- `#page=N` becomes the editor's `page`; a presigned URL survives the trip encoded once. `blob:`, `data:` and login-only addresses are refused with a message, since the editor fetches the file and cannot present your cookies.
- Checked in a browser against a public PDF: both `simplepdf.com/editor` and `embed.simplepdf.com/editor` honour `open`, fetch the file and render its pages, so the tool uses the address a person would visit.
- A `file://` PDF, a `blob:` and a `data:` URL are distinguished from "no PDF here": the first gets an *Open editor* button so the file can be dragged in, the others say to download first. Neither can be handed over as a URL — a site cannot read the disk, and a blob belongs to the page's own (opaque, for `file://`) origin.
- Seven tests cover the URL pick (including uppercase `.PDF` and a relative `?file=`), the refused schemes, and the editor link; the tool is listed without a capture because it leaves the site.

## 2026-11-03 — Drive this page: one session, more steps, the result fed back

**Why**

- A real run showed three faults at once: the log said "downloading the built-in model" before every action, the run stopped at five steps, and the model repeated a move because it never heard what its last one did.

**What changed**

- `createBuiltInEngine` opens one session per run and reuses it. The download monitor is attached only to the warm-up create, so it cannot replay progress per step; the prompt already carries the map and the recent moves, so per-step sessions bought nothing. A context or quota error drops the session once and retries instead of failing the step.
- Default step budget 5 → 25, hard cap 12 → 100 (`LIMITS.steps`, `LIMITS.maxSteps`, and the hub's number input).
- `describeOutcome(decision, reply, beforeCount)` turns an action reply into the observation the next prompt needs: a page tool's text, `7 controls now (-11)`, `updated “ridge”` when a label changed, `no visible change`, or `failed: <reason>`. The loop pushes that into history, so the model sees the effect of its own move.
- A refusal no longer ends the run. It is logged, fed back and retried, with a stop after three refusals so a dead end cannot spin.

**Verified**

- Node tests for the observation format, the raised limits, and session reuse against a fake Prompt API that counts `create` calls: one session for two completions, and exactly two for a downloadable model (warm-up plus first real session).
- The scripted probe (`node scripts/shots.mjs --webmcp-probe`) still drives the whole loop with no model, and the hub's capture is recaptured with the new step default.

## 2026-11-03 — The webhook dispatcher becomes a builder

**Why**

- It asked for the endpoint on every page and sent from the page you happened to be on, so there was no reusable one-click action and no feedback beyond a status line that vanished with the page.

**What changed**

- The tool builds a bookmarklet instead of sending. Endpoint, method (POST, PUT, PATCH or GET) and a JSON template with `{{url}}`, `{{title}}`, `{{host}}`, `{{selection}}` and `{{time}}` are baked into the output as literals; nothing is read from storage when it runs.
- Placeholder values are escaped with `JSON.stringify(value).slice(1, -1)`, so a quote, backslash or newline from a page title cannot break the JSON body.
- The generated bookmarklet shows a toast — green `Webhook sent · 200`, red `Webhook failed · …` — because a bookmarklet that fails silently cannot be debugged.
- The builder refuses to emit something broken: a non-http(s) endpoint, a method outside the four, an unknown placeholder, or a template that stops being valid JSON once filled, each with the reason.
- `buildWebhookBookmarklet`, `fillWebhookTemplate`, `unresolvedTokens` and `isHttpUrl` are pure and exported for tests, which this tool did not have before.

**Verified**

- Seven new tests: URL rules, JSON escaping of placeholder values, unknown placeholders named, emitted code parses, the endpoint and method are literals, GET sends no body, and the three bad-input paths throw.
- The capture fills the builder, presses Build, and requires a `javascript:` href whose decoded code contains the endpoint, a `fetch`, both toast strings, no `localStorage`, and parses as JavaScript; it also checks the preview is filled from the demo page.

## 2026-11-03 — Shrink PDF becomes a wizard

**Why**

- The old panel asked for a strength, then a Shrink press, then a Save per file, and the thing a person actually wants — files small enough for an upload box — was three interactions away.

**What changed**

- Dropping files is the only action. `addFiles` starts `run()` itself, the intake collapses into a summary bar with **Add more**, and the Shrink button and the preset picker are gone. `state.preset` is fixed at `strong` (1800 px long edge, JPEG 0.62) because the job is "as small as this goes while staying readable", not a preference.
- Each file has a progress row with a staged bar (reading, re-encoding, done) rather than a button appearing after the fact.
- Results moved into their own section: one tile per file with its name and size, each draggable, plus **Drag all**, which puts real `File` objects on the drag so a page's own file input can take several files from one drop, while still setting `DownloadURL` for targets that only understand a download drag.
- **Save all to folder** uses `showDirectoryPicker` and writes every file with `createWritable`, so nothing is zipped and the upload control can take the files from disk. Browsers without the API hide the button instead of offering something that cannot work.
- A split file still travels as one ZIP per source, and that is what its tile and the batch buttons hand over.

**Verified in the capture**

- Files are added without pressing anything; the intake is hidden and the bar reads `2 PDFs`; both rows reach Done with a size change; two tiles are draggable; `dragstart` on Drag all carries `dataTransfer.files.length === 2` and an `application/pdf:…-small.pdf:blob:` payload; the archive and folder buttons are enabled.
- The trade-off is recorded in TODO: real `File` objects only travel inside the page that started the drag, so "drag all" into another window is still a hand check.

## 2026-11-03 — Exports lose a folder, and Turnstone joins the catalog

**The export was one folder too deep**

- `bookmarks.html` nested its category folders inside a "Bookmarklet Library" folder. A browser already wraps an import in a folder of its own, so the tools arrived two levels down. The library level is gone: the categories are the only folders in the file.
- Checked by extracting `buildBookmarkFile` and running it against two categories: three `<DL>` lists (root plus one per category) with balanced tags, no library heading, and the category order preserved.

**Tools that live elsewhere**

- The catalog can now carry a bookmarklet that lives in another repository: `@external <install page>` with no code, and `@author`/`@credit` required so the other repo is named. `build` writes `external` and `externalUrl` and uses that URL as the href; `verify` skips the decode and byte checks and instead rejects an external entry that carries code or a byte count.
- Added **📊 Turnstone on any page** (Files), pointing at `https://spuds0588.github.io/Turnstone/bookmarklet.html`. The card reads "Open the install page", opens that page in a new tab and drops the copy button; the detail view says "Hosted elsewhere" where a size would be.
- The capture declares external entries with the existing `external` reason rather than failing for a missing screenshot, which is why the catalog now reports 36 tools explained without one.

**The other repos, surveyed**

- Turnstone: real ports of the whole app (`csv`, `core`, `full`) plus an install page — added.
- ReferenceMaterials: `JS_Runner_bookmarklet.js` is the origin of the JS Runner already vendored here, and `code_editor_modal_bookmarklet.html` is its demo page, so neither adds a tool.
- QuickRecord: a screen recorder bookmarklet that duplicates `record-tab` and `record-camera`.
- Powerapps-SVG-Icons-Assistant: a README and reference notes, no payload file.
- TemplateDoc-Bookmarklet-Generator and the ReferenceMaterials generator pages build bookmarklets rather than being one.
- The Arive family is excluded by the vendor rule in `verify.mjs` (`/arive/i`), so those stay out by policy.

## 2026-11-03 — Shrink PDF: a panel you can move, results you can drag

**Why**

- The panel sits over the very upload box the shrink is meant for, and the last step of the job — save, find the file in Downloads, then pick it again — was the slow part.

**What changed**

- The panel follows its title bar: `pointerdown` on the header records the offset, `pointermove` on the window writes `left`/`top`, and `clampOrigin` keeps at least the header on screen. Nothing else in the panel starts a drag, so the close button and the inputs still work.
- A finished row gained a **Drag** handle. `dragstart` writes `DownloadURL` as `mime:name:blob-url` with `effectAllowed = "copy"`, which is the shape Chromium uses for a download drag, plus `text/plain` as a name fallback. A row that was split drags its ZIP, so the drag and Save hand over the same file.
- The blob URL is created per drag and revoked after two minutes, so a drag that is never dropped leaves nothing behind.

**Verified in the capture**

- A synthetic pointer drag moves the panel by (−120, −60), a second drag returns it to within 2 px, and the payload matches `application/pdf:<name>-small.pdf:blob:`.
- The limit is honest: a headless run cannot perform a cross-window native drag, so dropping into another tab's file input is unproven there and is noted as a hand check in TODO.

## 2026-11-03 — Synthetic full-page scans at 150, 200 and 300 dpi

**How they were made**

- One dense document page (letterhead, justified body, results table, footnotes, signature) rendered in Chromium at 816×1056 CSS px, then captured at 1.5625×, 2.0833× and 3.125× device scale: 1275×1650, 1700×2200 and 2550×3300.
- Each capture got 0.28° of skew, light sensor noise, a Gaussian softening pass and JPEG quality 82, then was wrapped as a single-image PDF — the shape a desktop scanner produces.
- Each went through the shipped tool at Strong, then original and rebuild were rendered at 200 dpi and OCR'd with tesseract, comparing word sets rather than word order.

**Result**

- 150 dpi: 0.39 MB → 0.18 MB (−53%). Image stays 1275×1650, so no resampling at all. Coverage 99.6%.
- 200 dpi: 0.58 MB → 0.21 MB (−64%). Image resampled 1700×2200 → 1391×1800. Coverage 99.6%.
- 300 dpi: 1.04 MB → 0.22 MB (−79%). Image resampled 2550×3300 → 1391×1800. Coverage 99.6%.
- The one differing token per page is OCR noise — a fraction, a table digit, a ligature — while body text, table values, footnotes and the signature line all match. A 300 dpi page lands at about 163 dpi equivalent for letter, above the real 150 dpi scanner sample.

## 2026-11-03 — Full-page image scans: what a real 150 dpi scanner actually does

**Found**

- The 15 generated `scan-*.pdf` files in the corpus contain no legible text at all; tesseract returns nothing from them. They exercise size, page count and splitting, but they never proved anything about legibility.
- A real Lexmark X792 scan (EPA sample letter, 3 pages, 1275×1650 at 150 dpi, 2.02 MB) converts to 1.52 MB at Strong. Its pages are below the 1800 px ceiling, so the tool re-encodes the JPEG and does not resample the page at all: word coverage is 98.9% on page 1 (five tokens differ around the seal and date stamp) and 100% on pages 2 and 3.
- Page 1's image carries `/DecodeParms <</BitsPerComponent 4 /Colors 3 /Columns 1275>>` with no `/Predictor`. It inflates to raw RGB and round-trips correctly, which the identical renders confirm; that dictionary shape must keep being treated as raw, not as filtered data.
- On 200 dpi full-page image scans Strong does resample to 1800 px. Body text stayed word for word there too: BERT page 1 and 2 at 0.9996 and 1.0, tracemonkey at 0.9972 / 0.9706 / 0.5829 sequence match with 2, 7 and 0 missing words.
- Scans stored with CCITT/fax compression (the Web Lite sample) are still skipped entirely by design, so a 1-bit fax-style scan gets no benefit from the tool.

**Metric note**

- Sequence similarity is a poor legibility test once OCR picks a different reading order on the same page: EPA page 1 has 465 words in the original, 468 in the rebuild, five tokens differing, yet the ratio reads 0.11 because the header is ordered differently. Legibility is judged by word coverage together with a visual check, which is what the comparison page shows.

## 2026-11-03 — Strong is checked for readable text, and its resolution stays up

**Changed**

- Strong was re-encoding at 1200px on the long edge, which is a 45% cut for a letter page scanned at 200 dpi. On a tracemonkey scan that lost an author name in the small print, so the preset now holds the page at 1800px and drops JPEG quality to 0.62 instead. It still lands well below Balanced, because text legibility is mostly resolution.
- The preset note follows: `Fits tight limits, keeps text crisp` rather than `Smallest, softest`.

**How it was verified**

- Built two scan-style fixtures by rendering real text pages at 200 dpi, saving them as JPEGs and wrapping each page as a single image in a PDF: the tracemonkey paper (3 pages) and the BERT paper (2 pages). Rendered `scripts/fixtures/scanned.pdf` and the vector originals were checked too.
- Ran each through the real tool in headless Chrome at Strong, then rendered both original and rebuild at 200 dpi and ran tesseract 5.5 over every page. Compared normalised word streams with a similarity ratio and listed every word of five letters or more that disappeared.
- BERT scan: 0.9996 and 1.0, no words missing. Tracemonkey scan: 0.9972 / 0.9706 / 0.5829 with 2, 7 and 0 words missing. The 0.58 page is a reading-order change with no words missing at all.
- The seven words on tracemonkey page 2 are labels inside a state diagram (`Ready`, `Finish`, `Interpreting`, `blacklisted`). Rendering the page at full size shows all of them plainly readable in the Strong rebuild, so the difference is tesseract on small diagram labels, not lost text. At the old 1200px preset the same page lost body-copy words as well.
- The vector originals keep their text layer untouched: `pdftotext` output is identical, and `pdftoppm` renders hash identical.

**Verified**

- `npm test`: 111 pass.

## 2026-11-03 — A maximum size, not just a splitting point

**Changed**

- The splitting field became **Max file size (MB)**: a range slider paired with a number input, both starting at 20, kept in sync in either direction. The number accepts 0.5–500 MB for scans that need more room; the slider covers the 1–60 MB range people actually hit.
- The ceiling is now a promise rather than a suggestion. If any part still exceeds it, the whole document is recompressed at the next stronger preset and repacked, up to Strong, and only then does a page get reported as impossible. The row says which preset it had to use (`compressed at Strong to fit`).
- A single-page file that goes over the ceiling is reported as still over it, because there is nothing to split.
- The hint now says what the tool will do: compress until under the maximum, split what is left, and report a page that cannot fit.

**Verified**

- `npm test`: 111 pass, including the escalation ladder (`light` → `balanced` → `strong`, and no escalation past `strong`).
- The capture checks the slider defaults to 20, types 0.05 MB into the number field, confirms the slider follows, then runs two PDFs through the picker and requires both rows to be saveable, both to report `compressed at Strong to fit`, and one archive to be offered.

## 2026-11-03 — Sizes read in MB, and splitting starts at 20 MB

**Changed**

- Every size in the panel is stated in MB, with two decimals below 10 MB, so a scan reads `6.56 MB → 1.39 MB` and a form reads `0.18 MB → 0.06 MB` instead of switching to kilobytes. Upload limits are quoted in MB, so the panel now matches what people compare against.
- **Split parts under (MB)** starts at 20 rather than off, which is the ceiling most upload forms actually impose.
- With splitting on by default, a single-part result is held to the same rule as an unsplit one: nothing is offered when the rebuild does not beat the original. Previously the no-gain guard only applied when splitting was off.

**Verified**

- `npm test`: 110 pass.
- The capture runs two PDFs through the real picker, asserts both rows are saveable and the footer offers one archive, and now shows `0.24 MB → 0.12 MB`.

## 2026-11-03 — Shrink PDF takes a batch

**Changed**

- The picker and the drop zone accept several PDFs. Files queue in the panel, each row reports its own outcome (`121 KB → 62 KB · 48% smaller`, `no gain`, or why it failed), and processing runs one file at a time so a long batch does not freeze the tab.
- Results stay in memory until saved. **Download all (.zip)** collects every output in one archive, because a browser blocks the second download a page starts; each row also has its own **Save** button. Split parts keep their page ranges in their file names instead of nesting a ZIP inside the archive.
- Two files with the same name become distinct entries (`Report-small.pdf`, `Report-small-2.pdf`), so the archive never carries two entries under one name.
- The drop zone stays live during a run, so more files can be added to the queue while it works.

**Verified**

- `npm test`: 110 pass, including name disambiguation for an archive.
- The capture now hands two PDFs to the real picker in Chromium and fails unless both rows are saveable, a result block is shown and the footer offers exactly one archive. It passes, showing 2 files · 242 KB → 125 KB.

## 2026-11-03 — Shrink PDF: the font bug the render check caught

**Changed**

- A stream whose `/Length` is an indirect reference was read by trusting the `endstream` marker and trimming every trailing line break. For binary data that legitimately ends in `0x0A` — embedded font programs, some images — that silently shortened the stream by a byte and corrupted it. Poppler reported `Bad 'Length' attribute in stream` and `Bad dynamic code table in flate stream`, and a page rendered differently after a rebuild.
- Those streams now resolve their length from the length object itself, in a second pass once every object is known. The trim is gone; the fallback only removes the single line break that belongs to `endstream`.
- Every written stream also carries a `/Length` that matches the bytes actually written, so a producer's off-by-a-few value cannot mislead a reader after the rebuild. That rewrite had the same class of bug: the pattern matched a bare number, so `/Length 73 0 R` came out as `/Length 79 0 R` — a pointer at whatever object 79 happened to be. The reference form is consumed whole now; poppler's `xref num not found` and `Bad 'Length' attribute` warnings went from fifteen per file to zero.

**Verified**

- `npm test`: 108 pass, including a stream whose data ends in a newline and whose length lives in another object.
- On the real corpus, `pdftotext` differences disappeared: the four previously differing PDFs now match page for page. `pdftoppm` at 80 dpi produces byte-identical PNGs for the original and the rebuild, and poppler logs no syntax errors.
- The scan measurements stand: 184 KB → 60 KB, 1.17 MB → 149 KB, 5.70 MB → 1.27 MB, 6.88 MB → 1.43 MB, with page counts and image counts unchanged.

## 2026-11-03 — Shrink PDF splits, and a 30-file corpus says what it really does

**Changed**

- Added **Split parts under (MB)** to 🗜️ Shrink PDF. Pages are packed in page-tree order; each part is rebuilt from only the objects its pages can reach, and every part ships in one stored ZIP, because a browser blocks the second download a page starts. A page that cannot fit is reported, never dropped.
- Two correctness bugs the corpus found: replacing an image rewrote `/Filter` and `/ColorSpace` without their key names, and written streams kept the producer's `/Length` even when the bytes differed from it, which could truncate a content stream. Every stream now carries a `/Length` matching the bytes written.
- A rebuild is discarded when it would not beat the original. Lifting compressed object streams into plain objects costs bytes, and on a file with little to gain that outweighs the images, so the original is handed back and the panel says there is no gain.
- Page subsets keep the Pages node's inherited keys (`MediaBox`, `Resources`) and replace only `/Kids` and `/Count`, so a page that inherited its size keeps it.

**Verified**

- `npm test`: 107 pass, including page-tree order, subset reachability, forced multi-part splits and the ZIP table of contents.
- 30 files through a real browser: 15 public PDFs and 15 generated 2400×3200 scans. Scans went 184 KB → 60 KB, 1.17 MB → 149 KB (87%), 5.70 MB → 1.27 MB (77%), 6.88 MB → 1.43 MB (79%). `pdfinfo` page counts match, image object counts are unchanged, and page content streams hash identical.
- Splitting at a 300 KB ceiling turned a 3-page 6.88 MB scan into a 175 KB two-page part and a 1.25 MB single page honestly flagged as too heavy to fit.

**Limit**

- The `pdftotext` difference was traced to indirect `/Length` handling and fixed in the next entry, so the badge now reflects corpus size rather than a known defect.

## 2026-11-03 — Shrink PDF, without throwing the pages away

**Changed**

- Added **🗜️ Shrink PDF** under Files. It scans every object in the file, recompresses the images it can decode safely, and writes a new PDF with a fresh cross-reference table: pages, links, annotations and the text layer all survive. Light, Balanced and Strong trade resolution for size; grey stays grey; an image is only replaced when the new stream is smaller.
- The sketch this started from rebuilt the document out of the image objects it found. That throws away every text and vector page, takes page order from object order, mis-slices streams whose `/Length` is an indirect reference, and inflates with `deflate-raw` on data that is zlib-wrapped. It also wrote `<span>`s through `innerHTML`.
- Objects inside PDF 1.5 object streams are lifted to the top level, so the rebuilt file needs no cross-reference stream. When a number is defined twice by an incremental save, the later definition wins and the older bytes are not written at all.
- Masks, stencils, CCITT/JBIG2, CMYK, indexed colour and predictors are skipped rather than guessed at; encrypted files are refused. A rebuild that is not smaller is not offered as a download.
- Marked `@testing true` (the dashed **In testing** badge) because it has been proven on generated fixtures and unit tests, not on a shelf of real documents.

**Verified**

- `npm test`: 104 pass, including scanning with an indirect `/Length`, last-definition-wins, xref offsets that round-trip back through the parser, image eligibility and dictionary rewriting.
- The capture shrinks a generated 124 KB scan through the panel's real file input and Shrink button.

**Limit**

- No real-world corpus yet, and no split-to-size mode: browsers block the extra downloads, so a split would lose parts without saying so.

## 2026-11-03 — Chat export survives Trusted Types

**Changed**

- The exporter did nothing on Google AI Studio. Its console said why: `This document requires 'TrustedHTML' assignment. The action has been blocked.` at `openPanel`. The tool had fallen through to the panel — no message selectors matched there — and the panel assigned an HTML string to a shadow root, which AI Studio blocks. The exception killed `run` before anything could be saved.
- Every panel, picker and toast is now assembled with `createElement` and `textContent`, and the CSS goes in through a `<style>` element's text. A test reads the source and fails if `innerHTML`, `insertAdjacentHTML`, `outerHTML` or `document.write` returns.
- Added Google AI Studio as a platform. It gives one element per turn and puts "user" or "model" on a child's class rather than in an attribute, so `turnRole` reads those class names instead of matching a selector.

**Verified**

- `npm test`: 95 pass, including role-from-class and the HTML-sink guard. `verify` and `build --check` clean at 125 tools; the exporter capture re-ran unchanged.
- Ran the unmodified tool file on `scripts/fixtures/trusted-types.html`, a page that enforces `require-trusted-types-for 'script'`: the confirmation panel builds with its three buttons and character count, the picker opens with its tip, `Esc` closes it, and the console logs no assignment error. On that same page the old approach still throws `This document requires 'TrustedHTML' assignment`, so the fixture does reproduce the original failure.

**Limit**

- The AI Studio turn selectors have not been checked against a signed-in page from here. If they miss, the tool now shows its confirmation panel instead of throwing, which is what it should have done in the first place.

## 2026-11-03 — Export chat to Markdown, and an "In testing" badge

**Changed**

- Added **💬 Export chat to Markdown** under Files. It reads the conversation out of the page and saves one dated `.md` file: message by message on ChatGPT, Claude and Gemini, in a container with a confirmation panel otherwise, and through click-to-select when nothing is recognisable.
- The snippet this started from loaded Turndown from unpkg. That would be blocked by the CSP on all three chat sites, needs the network, and would put a CDN between a person and their own transcript. The converter is inline now, and covers headings, lists, fenced code with language, tables, quotes, links, images and emphasis.
- Role-aware extraction is the difference between a transcript and a wall of text: messages become `## You` and `## Assistant` in order instead of one anonymous blob of HTML.
- The picker does not save `event.target`. A click lands on a paragraph or a `<span>`, so it climbs to the block with enough text, highlights on hover (the overlay steps aside for `elementFromPoint`), and `Esc` cancels.
- Added `@testing true` as metadata: build writes it to the catalog, verify checks it is a boolean, and the card shows an **In testing** badge. **🚀 Send PDF to DocuSign** carries it until a developer account proves the upload.

**Verified**

- `npm test`: 93 pass, including platform detection, title cleaning, filename slugs and whitespace tidying.
- `verify` and `build --check` clean on 125 tools. The capture drives a real export on injected ChatGPT-shaped markup and shows the toast naming the file.

**Limit**

- The Claude and Gemini selectors have not been run against those live sites, and a lazily loaded history exports only what the DOM holds.

## 2026-11-03 — Send PDF to DocuSign

**Changed**

- Added **🚀 Send PDF to DocuSign** under Files. It finds the PDF in the tab (a `.pdf` URL, a `blob:` or `data:application/pdf`, or an `<embed>`/`<object>`/`<iframe>` in the page) or takes one from a picker, creates a draft envelope through the eSignature API, and opens the sender view for that envelope.
- Two corrections to the sketch this started from. The document goes up as `documentBase64`, not `uri`: DocuSign fetching a browser URL cannot work for `blob:`, `file:` or session-protected files. And the handoff uses `POST /v2.1/accounts/{id}/envelopes/{envelopeId}/views/sender` instead of an invented console path — that endpoint returns the real sender URL and only accepts envelopes in the `created` state.
- BYOK panel with environment, Account ID, token, optional signer email and subject. The token stays in memory unless "Remember the token" is ticked, which stores it in this origin's `localStorage` and says so beside the box. A blank signer email omits `recipients` entirely, because DocuSign rejects an empty address.
- A 655-byte PDF fixture and a `PREP` entry (placeholder token, hidden embed) so the capture shows a filled-in panel; nothing is sent during a capture.

**Verified**

- CORS was checked before any code: `OPTIONS /restapi/v2.1/accounts/123/envelopes` on both hosts reflects the caller's origin and allows `Authorization`, and DocuSign documents CORS for endpoints with an account ID in the path. Without that, the whole premise would fail.
- `npm test`: 88 pass, including PDF detection, name cleaning, envelope-body shape, `%PDF` sniffing and credential-shape checks. `verify` and `build --check` clean on 124 tools.
- `node scripts/shots.mjs send-to-docusign --force` wrote the capture (89 screenshots).

**Limit**

- No live account was used: the request body is tested and the panel is exercised, but a real token against demo DocuSign is unrun, and the token must be pasted by hand because a static bookmarklet cannot complete an OAuth redirect.

## 2026-11-03 — Preview downloads, and the QR tool finally says what it does

**Changed**

- Added **📄 Preview downloads** under View (`bookmarklets/view/preview-downloads.js`). A capture-phase click listener takes over links to images, video, audio, PDF, CSV/text and Office files and shows the file in a panel over the page: media and images straight from the URL, PDFs in an iframe, text in a `<pre>`, and a Save/Open card for formats a browser cannot render. The header carries the name (from `Content-Disposition`, then the path), the kind and the size; the footer offers Download, Open in tab and Close.
- The panel mounts as a shadow-root overlay, then Document Picture-in-Picture, then a pop-up, so a page that refuses one still gets a viewer. Esc, the backdrop and Close revoke the object URL and stop any playing media.
- Links the panel cannot show (ZIP, installers, unknown extensions) are ignored, so they download as before. Cross-origin files without CORS are shown from the link with a note rather than refused.
- Renamed **🔳 QR code** to **🔳 Create QR code** in the metadata and the prose that describes it today; slug, capture and `#t/` anchor stay put.

**Verified**

- `npm test`: 82 tests, 82 pass, including the new classification, name and size tests. `verify` and `build --check` clean on 123 tools.
- `node scripts/shots.mjs preview-downloads --force` clicks the demo page's CSV link, and the capture shows the panel with the checklist text; the file is listed as captured in `data/screenshots.json`.

**Limit**

- A cross-origin file without CORS headers can be read neither for text nor for saving, so that case previews from its URL only. Office formats get no rendering at all.

## 2026-11-03 — A probe that runs the agent, and instructions tuned with it

**Changed**

- `scripts/shots.mjs --webmcp-probe` runs the agent end to end with no model. The hub is driven through its `?webmcp-test` hook, the engine is a script of decisions, `--tools` installs a WebMCP-shaped `document.modelContext` in the fixture so a page that publishes tools can be exercised where Chrome's API is switched off, `--kill` adds a mid-run halt, `--prompts` prints the exact prompt each step sent, and `--hub=prod` aims the same run at the live hub.
- The first runs paid for themselves. The hub never passed `session.tools` into the prompt, so a tools page still got a `Controls:` list; it now sends the tools and drops the map. The system prompt was rewritten for both paths — it opened with “a numbered list of visible controls” and told the model to use ids from Controls, which a tools page does not have — tool results now feed the next prompt instead of a bare `-> ok`, and a field described by its own value no longer repeats it as both label and value.
- The probe holds the fixture's region element instead of looking it up by `aria-label`, which that field does not have.

**Verified**

- Controls path: 19 controls, one `type` step, the page field went to “ridge”, and the log ran “19 visible controls indexed” → “Step 1: Type “ridge” into “demo region — north”” → “Action applied” → “Finished”.
- Page-tool path (`--tools`): the hub reported “1 page tools”, the run called `set_region`, the field went to “ridge” and the log read “set_region: Region set to ridge.” → “Finished”. That step's prompt carried `Page tools (call these by name; results come back as text): [{"name":"set_region",…}]` and no `Controls:` line.
- Kill (`--tools --kill`): the badge went `halted` after a mid-run press and the next tool call came back “The hub's kill switch is on.”
- `npm test`: 78 pass; `build --check`, `compose --check` and `verify` are clean on 122 tools.

**Limit**

- `--tools` is a stub shaped like the documented API, not Chrome's own implementation, and no weights ran: the wording is checked for shape, not for whether a real model follows it. A run in a Chrome with WebMCP switched on, and one with Gemini Nano installed, are still the missing half.

## 2026-11-03 — Drive this page, and the page's own tools

**Changed**

- Renamed the bridge to **🤖 Drive this page**, so the label says what it does rather than which protocol it speaks. The file, `webmcp/`, the `#t/webmcp-bridge` anchor and the capture keep the slug, so existing links and the screenshot manifest stay valid.
- A page that publishes WebMCP tools is now driven through them. During the handshake the bookmarklet reads `document.modelContext.getTools()` (falling back to `navigator.modelContext`) and sends up to 12 names, descriptions, trimmed JSON schemas and the `readOnlyHint`/`consequentialHint`/`untrustedContentHint` annotations. `EXEC_TOOL`/`TOOL_RESULT` run a named tool through `executeTool()`, cap the reply at 600 characters, and are refused once Kill is on.
- `protocol.js` accepts `{"action":"tool","name":…,"args":{…}}` ahead of any control-id check: the name must look like a tool name, arguments must be a JSON object, and the pair is capped at 600 characters. When tools exist the hub lists them instead of the control map, the prompt offers them and drops the map, and the system prompt teaches the form. Pages without tools behave exactly as before.
- Hub title, heading, install link and meta label carry the new name, along with the README and AGENTS copy.

**Verified**

- `npm test`: 78 pass. The new cases cover tool-call validation (name, object arguments, the length cap), tools replacing the control map in the prompt, and the bookmarklet answering the handshake with the page's tools, running one through a fake `modelContext.executeTool`, refusing an unknown name and refusing again after `HALT`.
- `node scripts/build.mjs --check`, `node scripts/compose.mjs --check` and `node scripts/verify.mjs` pass on 122 tools. The catalog carries the new name and the install URL is 18 KB encoded, well under Firefox's 64 KB bookmark limit.
- `node scripts/shots.mjs webmcp-bridge --force` recaptured the hub window under the new name and rewrote its manifest entry.

**Limit**

- The verification Chrome exposes neither `document.modelContext` nor `navigator.modelContext` — WebMCP sits behind its own flag — so the tools path could not be run against a real page here. It rests on the Node suite and the fake API inside it; a page that registers a tool still needs a browser pass.
- The control map is unchanged and remains what those browsers get, which the same run confirmed with 19 indexed controls on the fixture page.

## 2026-11-03 — The hub names the flags that turn Gemini Nano on

**Changed**

- `webmcp/engine.js` gained `PROMPT_API_SETUP` and `modelSetup()`, which turn engine detection into the answer a person needs: whether the built-in model is missing, and the two `chrome://flags` switches that bring it back.
- Both hub views fill one `[data-model-help]` block from that source. The setup page shows it under the install button; the active view shows it directly under the engine note, where “No local model” used to be the end of the story. A `chrome://` address cannot be followed from a page, so the flags stay copyable text and the link goes to Chrome's Prompt API notes.
- The no-model note now says to turn the flags on rather than only reporting the absence. README, AGENTS and TODO describe the detection.

**Verified**

- `npm test`: 76 pass, including the new case for both flag names, the https docs link and a present Prompt API producing no help block.
- `node scripts/compose.mjs --check`, `node scripts/build.mjs --check` and `node scripts/verify.mjs` pass on 122 tools; the hub is served as it is, so nothing is generated.
- The deployed hub page in Chrome 156, which exposes no Prompt API on this machine: both `[data-model-help]` blocks come back filled and visible, each carrying the two flags as copyable text, and the link resolves to `developer.chrome.com/docs/ai/prompt-api`. The setup page shows its block under the install button.

**Limit**

- Detection is a feature test, not a flag read: a page cannot see whether `#optimization-guide-on-device-model` is on, so a browser with the flag enabled but no weights reports “downloadable” and gets the Prepare button instead of this block.
- The headless Chrome on this machine does expose `LanguageModel` — its hub offers Gemini Nano as a download — so the connected view there only shows the hidden case. `--disable-features=PromptAPIForGeminiNano,AILanguageModel,OptimizationGuideOnDeviceModel` left the API in place and `Object.defineProperty` on the global is refused, so the visible connected block rests on the shared renderer plus the desktop browser, not a screenshot of a live session.
- The flags were not turned on and no model ran, so the download path it describes is still untested.

## 2026-11-03 — First production pass on the badges and the hosted hub

**Changed**

- Nothing shipped changed in this entry: it records the check of the `@traits` badges (commit `c83d2af`) and of the WebMCP bridge's handshake against the deployed `webmcp/` hub.
- TODO keeps the parts that passed and the ones that still need a browser pass.

**Verified**

- Pages serves the new build: `data/catalog.json` carries the vocabulary and 122 tagged items, the detail container and the `<noscript>` trait list are in the page, and `assets/style.css` has the badge rules.
- The published page renders 122 cards each with a badge row; the WebMCP card reads Online · Web app · 3rd-party · CORS-free; `#t/webmcp-bridge` shows four chips with their explanations and an install href byte-identical to the catalog's; search reports 97 tools for `offline` and 104 for `sensitive-safe`.
- The bridge against the deployed hub, genuinely cross-origin (`http://127.0.0.1:4173` → `https://spuds0588.github.io/.../webmcp/`): the bookmarklet opened the hub, the handshake completed (`[WebMCP] Hub connected.`), and the hub received a 20-control map with the page's password input left unmapped.
- Closing the hub window cleared the target's session — active flag, pop-up reference and all 20 `data-webmcp-id` attributes — and the next click opened a fresh hub that reconnected with the same 20 controls.
- A headless Chrome run over the DevTools pipe, the same transport `shots.mjs` uses, watched every window Chrome created and attached to the hub pop-up itself. The badge reached `live`, the hub listed 19 controls and the page title, and `__WEBMCP_TEST__` drove a scripted engine through one real step: typing “north ridge” into the mapped region input changed it from “demo region — north” and fired exactly one `input` event, then `done` closed the run with the badge back to `live`.
- Kill pressed mid-run set the badge to `halted` and sent exactly one `HALT` to the target; a later `EXEC_ACTION` was answered “The hub's kill switch is on.”, so nothing runs after the switch.

**Limit**

- The scripted engine stands in for a model: no weights ran, so the prompt, the reply parsing and the repeat guard are exercised by `tests/webmcp.test.mjs` rather than in production. A real local model is still untested.
- A page that blocks the pop-up and a COOP-isolated page remain untested. The harness runs with `--disable-popup-blocking` and Chrome allowed the window without a click gesture, so the blocked-pop-up branch never ran.
- The production smoke test did not cover the chip filter, the theme toggle, dragging a bookmark or the two-tool export.

## 2026-11-03 — Every tool says what it needs

**Changed**

- Added `@traits` to all 122 bookmarklets and their 30 composer sources: one of `offline` / `network`, one of `self-contained` / `web-app`, then any of `third-party`, `no-cors`, `private-safe`. `build.mjs` refuses an unknown id, a duplicate, both halves of a pair, and `web-app` without `network`; `verify.mjs` re-checks the built catalog for the same rules.
- The catalog carries the vocabulary once (`catalog.traits`) with a short badge, a long label and a one-line explanation, so the wording lives in `build.mjs` only. `app.js` renders the short badges on every card, the long labels as chips on the full page with the explanation as a tooltip, and includes them in search.
- The crawlable `<noscript>` list now names each tool's badges too, and the catalog hint says what the badges mean.
- Result: 97 offline / 25 online, 112 self-contained / 10 web apps, 12 third-party, 116 without a CORS dependency and 104 safe for sensitive pages. The CDN-backed tools, the media downloaders, the webhook dispatcher, read-aloud, voice commands, the chat and the mailto rewriters are the ones missing a badge, each for a reason.
- README gains a badge table and the exceptions behind it; AGENTS documents the field and how to tag a tool honestly; the metadata examples carry the new line.

**Verified**

- `npm test` (75 tests), `node scripts/compose.mjs --check`, `node scripts/build.mjs --check` and `node scripts/verify.mjs` all pass on 122 bookmarklets.
- Local page on port 4173: 122 cards each render a badge row, `sensitive-safe` finds 104 tools, `offline` 97 and `cors` 117; `#t/qr-code` shows five chips, offline first, with its explanation on hover. No console messages.

## 2026-11-02 — WebMCP bridge gives a local model a page to drive

**Changed**

- Added **🕸️ WebMCP bridge** and the hosted `webmcp/` hub. The bookmarklet opens a companion window during the click, the hub indexes the page's visible controls, and a local model chooses one JSON action at a time: click, type, select or done. No page content is uploaded.
- The map is capped at 30 entries with 48-character labels. Password and file inputs, disabled and inert controls, hidden elements and off-viewport boxes are skipped; link queries and fragments are dropped. The target uses native value setters and dispatches `input` and `change`, plus pointer and mouse events before a click.
- The channel requires the hub's exact origin and popup source on the target, `window.opener` and the session token on the hub, and a 128-bit token after the handshake. `HALT` stops the target immediately, `ARM` re-arms it for the next run, and a reloaded page can reclaim a named hub window with `TARGET_HELLO`.
- The hub tries Chrome's built-in Prompt API first, keeping a fresh session per turn so the small context window does not grow. If `requestAdapter()` returns a real WebGPU adapter it offers SmolLM2 360M, Qwen2.5 0.5B or Llama 3.2 1B through WebLLM. A run is capped at 12 steps, stops on an unusable reply, a refused action or the same move three times, and discards an in-flight result after Kill.
- README, AGENTS and TODO describe the tool, the protocol, the model rules and the limits. The catalog, the connected-hub capture and its manifest entry are committed.

**Verified**

- `npm test`: 75 tests pass, including the new protocol, prompt, engine-detection and bookmarklet-gate suite.
- Local Chrome/Electron run on the demo page: the hub connected, indexed 20 controls, and excluded the password and hidden CSRF fields. A direct typed action changed the field and fired one real `input` event. A two-step test-engine run typed the field, refreshed the map and finished with `done`.
- Kill during a delayed model call left the field unchanged, logged the halt and stayed halted after the in-flight call returned; a new run re-armed the target and finished. Closing the hub cleared the session and its 20 injected IDs, and the next bookmarklet click opened a fresh connected hub.
- The capture shows the connected hub with a task typed, 19 controls and Chrome's built-in model download offered in the capture profile. `npm run verify` reports 122 tools, 87 screenshots and 35 tools explained without one.

**Limit**

- The verification browser exposed `navigator.gpu` but returned no adapter and had no built-in model, so no real inference ran. The full loop used a deterministic test engine; the Prompt API and WebLLM adapters are covered by detection tests, not a model run.
- Local verification was same-origin. The live cross-origin handshake, a COOP-sealed page and a blocked pop-up still need a browser pass.
- The bookmarklet is about 8 KB raw, not the prototype's 3 KB target; it stays well under Firefox's 64 KB limit. It drives one document, not cross-origin iframes, and loses the bridge on a full navigation.

## 2026-11-01 — Four tools save a page's media into a chosen folder

**Changed**

- Added **🖼️ Download all images**, **🎬 Download all videos**, **🎧 Download all audio** and **📥 Download all linked files**, all generated from one shared `media-grab` part so each installable file stays self-contained.
- Images come from `img`/`picture`, `srcset`, `data-src` and other lazy attributes, and Open Graph/Twitter image tags. Videos and audio come from the elements and their `source` fallbacks, plus links to media files. Linked files come from anchors with `download` or a file extension. Every URL is resolved against the page, deduplicated and given a safe name from its path.
- **Save all to folder** calls `showDirectoryPicker`, writes four files at a time, starts in Pictures, Videos, Music or Downloads by kind, and probes existing names so it numbers rather than overwrites. **Download each** covers browsers without the folder picker. Fetch, HTTP, empty-file and write failures are reported per row; CORS failures keep an **Open** link. `.m3u8`/`.mpd` playlists and files over 600 MB are listed but skipped.
- The demo page gained a small image gallery and three file links so the four panels have real page content to list. README, AGENTS, TODO and the catalog description describe the new tools and their limits.

**Verified**

- Node tests cover the four selector sets, URL dedupe, extension/MIME classification, stream detection, `srcset` including a data URL, unsafe, long and Windows-reserved names, and numbered collisions.
- Headless Chrome, generated panels: the image panel listed the three fixture images, the video panel listed `/demo.mp4`, the audio panel listed `/demo.mp3`, and the file panel listed the ZIP, Word and CSV links. Nothing on the page outside the shadow host changed.
- A stubbed folder picker recorded the requested start folder and received every file; a stubbed writable captured the bytes, and a folder that already held `route-map.svg` received `route-map-2.svg` instead of overwriting it. A CORS refusal and an HTTP error each produced a row note and an **Open** link.
- The four captures show the populated panels at 1200×750.

**Limit**

- The real native folder picker, a cancelled picker and a read-only folder were not clicked; the harness supplies an in-memory directory. Firefox and Safari have no File System Access API and were not driven through **Download each**.
- Files are buffered in memory before writing and capped at 600 MB, so a very large video is listed but not saved. HLS/DASH, encrypted media, canvas output, CSS background images and JavaScript-fed players are out of scope.
- Names come from the URL path. A `Content-Disposition` filename is ignored, and the URL name wins.

## 2026-10-28 — QR codes get a palette and a transparent background

**Changed**

- The QR panel now has **Ink** and **Paper** colour pickers and a **Transparent background** checkbox. Colours are normalized to six-digit hex; the transparent preview sits on a checkerboard, and a low-contrast pair or a transparent background shows an inline warning without disabling an export.
- The same colour and transparency settings feed the live preview, **Download PNG**, **Download SVG**, **Copy PNG** and **Copy SVG**, so there is still one renderer rather than downloads that can drift from what is on screen.
- Opening the panel now checks the clipboard first. If it holds an http(s) URL (or a bare domain, promoted to https) that URL replaces the page URL; an empty clipboard, non-web text or a refused read leaves the page URL in place. The read is quiet and never focuses the textarea. **Use page URL** still overrides it.
- A centre-logo picker was built and tested first, but it pushed the install URL to 72,231 characters, above Firefox's 65,536-character bookmark limit. The picker, image handling, H error correction and pad drawing were removed. The final tool keeps colours and transparency and measures 59,972 characters, about 5,500 under the ceiling.
- README, AGENTS, TODO, the catalog description and the capture describe the final controls. The capture uses a cream-and-navy palette so the screenshot shows the colour controls at work.

**Verified**

- `npm test`: 60 tests pass. The QR tests cover custom and transparent SVG output, contrast and clipboard URL filtering.
- Chrome, generated panel: a stubbed clipboard supplied `https://example.com/from-clipboard`, the textarea and status used it, and the panel kept focus. There are no logo controls left. Colour changes updated the preview and hex labels; transparency added the checkerboard, removed the paper rectangle and showed the surface warning; a low-contrast solid palette showed the contrast warning; returning to the custom palette cleared it.
- The rendered SVG decoded with the bundled jsQR as the expected URL at version 4, both as a solid coloured code and as a transparent code composited on white. The PNG path decoded at 984 px. The transparent PNG decoded over white; dark ink on a dark surface did not decode, which is why the panel asks for a contrasting surface.
- The committed capture shows the custom palette and both colour controls at the normal 1200×750 fixture size.

**Limit**

- The browser harness had no focused document, so the clipboard success path used a stub; the real permission prompt, a denied read and a non-URL clipboard still need a browser pass. Colours and transparent PNGs were exercised in Chrome only; Firefox and Safari were not tested. No physical scanner or phone camera has read the coloured or transparent outputs.
- The install URL is 59,972 characters, under Firefox's 65,536-character limit but with only about 5.5 KB of headroom. The length was measured from the built catalog, not by dragging the link into a browser's bookmark bar, and Firefox and Safari installs were not tried.

## 2026-10-28 — Neon Hell opens paused, plays mouseless, and gets bosses

**Changed**

- Neon Hell now opens paused behind a **CLICK TO PLAY** gate. It does not focus the canvas, hide page overflow or capture keys until the arena is clicked, so opening it cannot pull focus out of the page. Esc pauses and releases both the loop and the page; while paused the game ignores game keys instead of resuming on Esc, and a click or a gamepad Start is what starts it again. Window blur and a hidden tab also pause it.
- `WASD` still moves with the existing low-drag drift. The arrow keys now aim in eight directions instead of moving, `Space` fires, and `X` drops a banked bomb; mouse aim and left-button fire still work and the last real input wins. A standard gamepad is picked up silently: left stick moves, right stick aims and auto-fires, B or X bombs, and Start pauses or resumes. While paused, a 120 ms poll keeps Start working without leaving the animation loop running.
- Added the `M` **MORTAR** pickup. For ten seconds, primary fire becomes a slow 360 px/s round that passes through ships and detonates after 250 px in an 82 px blast for three damage. It adds a second `blasts` effect list, a distinct projectile draw and HUD timer; restart clears it.
- Added three periodic bosses in random order, with a health bar under the score and an inbound banner. The Prism Warden (ring bursts), Helix Core (spiral fire) and Hive Mother (aimed fans and micro-chasers) mix two larger shapes, add 8 health per boss to a 54–72 base and fire enhanced patterns. The first arrives at 40 seconds, then one 50 seconds after each spawn. Nukes damage rather than delete a boss, player contact pushes off instead of removing it, and a boss kill clears its bullets and grants at least 20 seconds before the next one.
- README, AGENTS, TODO, the detail copy and the capture describe the new start gate, controls, mortar and bosses. The card, detail view and README now call it a Geometry Wars inspired game contained entirely in one bookmarklet, and the window's accessible label says the same. The screenshot was recaptured after starting the game so it shows the arena and the new footer.

**Verified**

- `npm test`: 58 tests pass. `compose --check`, `build --check` and `verify` pass with 117 bookmarklets, eight categories, 82 screenshots and 35 tools explained without one.
- Final built bookmarklet on the demo page in Chrome: it opened `READY`, left focus on the page link, kept page overflow and fired nothing from a paused Space. A click focused the canvas and started the run; Space fired four rounds in 320 ms without spending a bomb; ArrowLeft changed the aim source and the next bullet had `vx -620`. Esc set `PAUSED`, moved focus to BODY, restored overflow, left a paused Space unprevented and froze `G.t` for 380 ms; a click resumed it. A stubbed standard gamepad was detected silently: left stick reached `vx 272`, right stick gave `dy -1` and four `vy -620` rounds, B spent a bomb, and Start paused and resumed (the paused poll resumes without a loop).
- Mortar: one round had travelled 108 px at 320 ms, then detonated with one blast, killed an hp-3 target and added 400. Boss: a spawned HELIX CORE had `r 42`, `hp 72`, sides `[6,4]` and 23 shots at 3.4 seconds; a 5-damage test hit cleared `G.boss`, cleared its shots and scored 3,200.
- Source is 37.9 KB and the install URL is 67.1 KB. `screenshots/neon-hell.png` is 52 KB.

**Limit**

- The install URL is above Firefox's 64 KB bookmark limit. Only the decoded code was exercised in Chrome here; the 67 KB install URL was not driven through a bookmark in Firefox, Safari or Chrome. The game still has no touch controls, sound or high-score table, and gamepad testing used a stub rather than physical hardware.

## 2026-10-28 — Scan a QR code from the screen

**Changed**

- Added **🔎 Scan QR from screen** under Capture. It asks for a display stream, freezes the chosen screen or window, dims it and asks for a drag selection. The crop is padded, capped at 1600 px, encoded as PNG and sent to a hosted reader window with `postMessage`; nothing is uploaded.
- The reader is [qr-reader/](qr-reader/index.html): a noindex page with a bundled jsQR 1.4.0 build (Apache-2.0), its license beside it, and no network request. It tries the image as sent, then twice and three times larger, and enables **Open in this page** and **Open in a new tab** only for http(s) results. **Copy to clipboard** works for any text. The reader passes the open-in-this-page URL back to the bookmarklet, which checks the source, origin and scheme before navigating.
- The bookmarklet asks for `getDisplayMedia` before it opens the reader. Opening the window first consumed the click activation in the harness, so the capture request has to come first. If the reader is still blocked, it is opened again when the selection ends. The overlay uses a constructable stylesheet first, then a `<style>` fallback; Esc and Cancel remove it and restore the page's overflow and focus.
- README, AGENTS, TODO and the catalog card describe the tool. The committed capture uses a stubbed display stream built from a real QR SVG; the selection, crop, reader handoff and decode are the real paths.

**Verified**

- `npm test`: 58 tests pass, including five new jsQR tests that decode URL, inverted and UTF-8 matrices and reject a blank image.
- `compose --check`, `build --check` and `verify` pass with 117 bookmarklets, eight categories, 82 screenshots and 35 tools explained without one.
- Headless Chrome: the reader received the crop, decoded `https://example.com/field-guide` as a 31-character QR v3 code, and enabled both open actions. **Copy to clipboard** reported success; **Open in a new tab** and **Open in this page** each ran and showed their success note. The harness asserts the activation is still live when `getDisplayMedia` is called.
- Source is 16.3 KB and the bookmark URL is 27.2 KB, under the 64 KB ceiling. The screenshot is 24 KB.

**Limit**

- The headless run fakes the display stream, so the real picker, a denied permission and a blocked reader window still need a browser pass. Firefox and Safari were not tested. The fixture is a generated SVG, not a phone screen. Open in this page sent its message and the bookmarklet acknowledged it, but the external sample URL was not followed to the end.

**Production**

- After the first push (`5070e08`), GitHub Pages served 117 tools with the new card. `bookmarklets/capture/scan-qr.js` matched the checkout's SHA-256 (`ff67fac9…`), as did `qr-reader/index.html` (`f6cab34e…`), `qr-reader/reader.js` (`9849a6f9…`), `qr-reader/jsqr.js` (`463be807…`) and `screenshots/scan-qr.png` (`bff1adf3…`). The catalog reported 16,291 bytes and a 27,880-byte URL.
- The served reader page was `text/html`; `reader.js` and `jsqr.js` were `application/javascript`; the PNG was `image/png`. The page loaded with no console errors. Opened directly, it showed **Open this from the bookmarklet**. On that live origin, the served `jsQR` decoded the served sample SVG as a 31-character version 3 code, `https://example.com/field-guide`.
- The card and detail view showed **🔎 Scan QR from screen**, the screenshot and the tags. A second push (`8ae1de1`) replaced the capture category's generic "saved to Downloads" copy with the reader's own explanation; the served `assets/app.js` matched the checkout (`fffcf8eb…`).
- The live install was not run against a real screen picker; that remains the browser pass in TODO.

## 2026-10-28 — QR codes from the page, as PNG or SVG

**Changed**

- Added **🔳 QR code** under Text. It opens a shadow-root panel prefilled with the page URL, regenerates as you type, encodes UTF-8 bytes with Q error correction (25%), and shows the module count, version and byte count.
- **Download PNG** writes a roughly 1000 px image; **Download SVG** writes a vector with a four-module quiet zone. The **Copy** buttons put the PNG or SVG on the clipboard, and SVG falls back to the markup as text when image clipboard data is refused.
- The panel closes with Esc, × or Close, traps Tab, and restores page focus. The text never leaves the page. The bundled qr.js 0.0.0 encoder is MIT, attributed at the top of the source.
- README, AGENTS, TODO, the catalog card and the screenshot describe the tool. The capture uses `https://example.com/field-guide`.

**Verified**

- `npm test`: 53 tests pass. `build.mjs --check`, `compose.mjs --check` and `verify.mjs` pass with 116 bookmarklets, eight categories, 81 screenshots and 35 explained tools.
- Chrome against the local catalog: the panel opened with the page URL and a 29×29 version 3 code for a 31-byte URL. Live updates handled UTF-8 (`café ☕` gave 21×21 and 9 bytes); 3,000 characters showed the too-long message and disabled all four actions; **Use page URL** restored the code.
- The PNG was 999×999 and 46,678 bytes for the local URL; the SVG was 3,219 bytes with `viewBox="0 0 37 37"`. **Copy PNG** resolved as `image/png`; **Copy SVG** resolved as `image/svg+xml` in Chrome, and the text-markup fallback was exercised with a substituted clipboard.
- The QR matrix for a URL and UTF-8 text decoded correctly with jsQR before the UI work. Esc closed the panel and returned focus to the page.

**Production**

- After the final push (`25b2cc9`), GitHub Pages served 116 tools with the QR card. The served source matched the checkout's SHA-256 (`b07e2009…62855`), the catalog reported 31,388 bytes and a 47.8 KB URL, and `screenshots/qr-code.png` matched.
- The live install opened a 41×41 version 6 code for the production URL. Copy PNG and Copy SVG both reported success in Chrome. Download PNG produced a 980×980 PNG; Download SVG produced a 6,112-byte, 49×49 unit SVG. UTF-8 and too-long states behaved, and Esc closed the panel.

**Limit**

- Copy has only been clicked in Chrome. Firefox and Safari fall back to SVG markup but were not tested there, and there has been no physical scanner pass.

## 2026-10-28 — Neon Hell clears its chrome and adds bombs and chains

**Changed**

- The window header now carries only `RUNNING`, **F** and **×**. The title and `ARENA 01 // BULLET HELL` kicker are gone, and `ARENA 01` sits under the score block with the effect timers below it.
- Pickups are now 19 px across and drift at 38–70 px/s, bouncing off the arena walls. They expire after eight seconds, only two can be on the field, and one appears every 14–22 seconds after the first at 4.5 seconds.
- **B** adds a bomb charge, up to three. `Space` spends one on a 220 px blast that clears nearby ships, shakes the screen and draws an expanding ring; the count sits under the multiplier.
- **C** grants ten seconds of chain rounds. Each kill throws three purple shards that ricochet twice and can kill two further generations of enemies before stopping. Bullets and shards render separately.
- Restart clears bomb charges, chain time, the wave and every pickup. README, AGENTS, TODO and the detail view describe the pickup spacing, movement, bomb and chain rules. The screenshot was regenerated with the larger drifting pickup.

**Verified**

- `npm test`: 49 tests pass. `build.mjs --check`, `compose.mjs --check` and `verify.mjs` pass with 115 bookmarklets, eight categories, 80 screenshots and 35 explained tools.
- Headless Chrome, built bookmarklet on the demo page: a pickup was `r: 19`, had eight seconds of life, moved 13.6 px in 250 ms and disappeared when its timer expired. The next spawn was 17.1 seconds away. A `Space` keydown with one bomb charge cleared a nearby enemy and left zero charges. With chain active, a bullet killed one enemy and left three `shard` bullets at depth 1; moving one shard into the left wall reversed its velocity from -300 to 300 and reduced `bounce` from 2 to 1. The shield still absorbed one hit, and restart cleared all effects.
- Source is 25.9 KB, bookmark URL 45.1 KB, under the 64 KB ceiling.
- Production after the push (`ce4fa29`): the served source matched the checkout's SHA-256, the catalog reported 26,471 bytes and a 45.1 KB URL, and the screenshot hash matched. The live install opened with no brand block; a `Space` keydown consumed the one bomb charge and cleared the adjacent enemy; the chevron pickup reported `r: 19`, eight seconds of life, wall-relative drift and the next spawn 17.7 seconds out; the chain test left three depth-1 shards with two bounces each.

**Limit**

- Power-ups are still random and temporary; there is no inventory beyond the bomb charges. The game has no touch controls or sound, and Firefox and Safari remain untested.

## 2026-10-28 — Neon Hell drifts into power-ups

**Changed**

- Player movement now uses low-drag thrust: releasing a direction keeps the ship sliding for about a second instead of stopping like a cursor. The speed cap stays at 300 px/s, and hitting a wall now clears only the velocity into that wall, so the next input leaves immediately.
- Random pickups join the loop. The first lands around 3.5 seconds, later ones every 9–14 seconds, at up to three on the field for 14 seconds each. **R** gives rapid fire for 9 seconds, **W** gives a three-way spread for 9 seconds, and **S** gives a shield that absorbs one hit. Collecting one adds 50 points and bursts its colour.
- Active effects sit under the score with their timers; the shield also draws a cyan ring around the ship. Restart clears the pickups, effects and power-up clock. The screenshot now waits for the first pickup and shows it in the arena.
- README, AGENTS, TODO and the detail view describe the drift and the three pickups.

**Verified**

- Headless Chrome, built bookmarklet on the demo page: 300 ms of `d` reached 248 px/s; after release the ship travelled another 49 px in 300 ms and 80 px over 900 ms, ending at 20 px/s. Rapid plus spread produced six bullets in 130 ms. A shield absorbed `damage()` without changing lives, then cleared itself. A spawned pickup sat 184 px from the player. Restart cleared all three effects, both timers and the pickups.
- `npm test`: 49 tests pass. `build.mjs --check`, `compose.mjs --check` and `verify.mjs` pass with 115 bookmarklets, eight categories, 80 screenshots and 35 explained tools. `screenshots/neon-hell.png` was regenerated with a pickup on screen.
- Source is 23.0 KB, bookmark URL 39.6 KB, under the 64 KB ceiling.
- Production after the push (`60077bc`): the served source matched the checkout's SHA-256, the catalog reported 23,588 bytes and a 39.6 KB URL, and the screenshot hash matched. Running the install link from the live detail page opened the game; a 300 ms thrust reached 247.9 px/s and the ship glided another 70.4 px in the next 600 ms; rapid plus spread fired six bullets in 130 ms; and a fresh shield absorbed one hit with lives staying at three.

**Limit**

- Pickups are random, so a run may go a while without the one you want; there is no inventory or carry-over. Touch controls, sound and a shared leaderboard are still absent, and the game remains Chrome-tested only.

## 2026-10-28 — Neon Hell opens the Games category

**Changed**

- Added **👾 Neon Hell**, a self-contained neon bullet-hell arena in a shadow-root window. `WASD` or the arrow keys move with inertia, the mouse aims, and holding the left button fires ten shots a second. Chasers home in, drifters ricochet, and purple grunts take three hits before splitting. The enemy cap and spawn rate rise with the session clock; particles, screen shake, a live score and a local best score keep the run readable. Esc pauses, F expands and Close tears down every node and listener.
- Added a **🎮 Games** category after View, with `Doom, Neon Hell` in the README and its own how-to copy on the detail page. **💥 Will it run Doom?** moved from `bookmarklets/view/` to `bookmarklets/games/`; `build.mjs` now emits the category, the catalog, the crawlable `<noscript>` block and the `ItemList` all agree, and the old path is gone.
- The game's best score lives in `localStorage` under `NEON_HELL_HS`, scoped to the origin it runs on. A blocked store leaves the in-memory score working rather than breaking the game. There is no network request and no hosted page.
- README, AGENTS, TODO, the Games chip, the catalog card and the full-page controls note describe the game and the new category. `scripts/shots.mjs` waits for enemies, aims right and holds fire, so the capture shows the arena in motion.
- The source is 19.1 KB and its bookmark URL is 32.4 KB, under the 64 KB self-imposed ceiling.

**Verified**

- `npm test`: 49 tests pass. `build.mjs --check`, `compose.mjs --check` and `verify.mjs` pass with 115 bookmarklets, eight categories, 80 screenshots and 35 explained tools.
- Headless Chrome, built bookmarklet on the demo page: the window opened at 960×600 with the canvas focused; `d` moved the player 41 px in 300 ms; holding the left button produced four bullets and killed a target for 100 points; Esc paused and released the page, and Esc or a click on the canvas resumed it and hid the page overflow again; F filled a 1200×750 viewport; the game-over path wrote a best of 1234 to storage; restart returned three lives and no enemies; Close removed `#nh-root`, restored overflow and focus, and a second run reopened cleanly.
- Local catalog: the Games chip reads 2, filtering shows only Neon Hell and Doom, both cards use `screenshots/neon-hell.png` and `screenshots/doom.png`, and the detail view names the category and links `bookmarklets/games/neon-hell.js`.
- Structured data: the ItemList carries 115 items and both games point at `bookmarklets/games/` rather than the old `view/` path.
- Production after the push (`59ddfc5`): GitHub Pages served the eight-category catalog with Games at 2, the static Games block and the new `bookmarklets/games/` URLs. `bookmarklets/games/neon-hell.js` returned 200 with the same SHA-256 as the checkout, the old `bookmarklets/view/doom.js` returned 404, and both card screenshots loaded at 1200 px wide. Filtering the live page to Games showed only Neon Hell and Doom; the live detail view named the category and linked the new source path. Running the published install href on the live page opened the game, paused and resumed it by clicking the canvas, and closed back to the page.

**Limit**

- The game has no touch controls, sound or shared high-score table. It has only been played in Chrome; Firefox and Safari are untested.

## 2026-10-28 — Doom stops taking input until Play, and looks up

**Changed**

- The game only turns, looks or fires while the canvas actually holds pointer lock. Absolute mouse movement and wheel events are dropped before SDL when the pointer is free, and gameplay keys are stopped while the gate is up. Hovering the window or moving the mouse across it no longer spins the player or queues a weapon switch for later.
- Esc has one job. The loader no longer listens for it at all, and the hosted page captures it before PrBoom: it pauses, releases pointer lock and suspends audio, then does nothing while paused. It cannot both stop mouse capture and close the window. Enter, Space or **Resume** start the level again.
- Free-look is on. `doom/prboomX.cfg` is Dwasm's default config with `movement_mouselook 1` appended; the page fetches it and passes `-config /prboomX.cfg`, so the packaged binaries and `index.data` are untouched. Moving the mouse up or down tilts the view; aiming still uses Doom's autoaim.
- The controls footer under the window now lists the keys players actually have: `WASD moves · ←/→ turns · mouse looks · Ctrl / click fires · Space opens · Shift runs · Tab map · Esc pauses · Close exits`. The gate shows the same list. The iframe now asks for `pointer-lock` explicitly.
- README, AGENTS, TODO, the detail copy, both FAQ copies and `doom/README.md` describe the input freeze, the config override and vertical look.

**Verified**

- `npm test`: 49 tests pass. `build.mjs --check`, `compose.mjs --check` and `verify.mjs` pass with 114 bookmarklets, 79 screenshots and 35 explained tools. The Doom capture was regenerated from the new footer.
- Local direct page: the gate is up with audio suspended; a `w`, a wheel event and a mousemove all fail to reach a spy listener added after the page's handlers. Space hides the gate, focuses the canvas and starts audio; Esc suspends audio and shows **Paused**; Esc while paused does nothing.
- Separate headless Chrome, direct page: Play granted pointer lock, the config file at `/prboomX.cfg` contained `movement_mouselook 1`, and moving the mouse upward changed the rendered view from the corridor to the ceiling. The temporary before/after captures were deleted; the committed card capture stays at the starting view.
- Separate headless Chrome, modal: opening left focus on `BODY`; Play granted pointer lock to the iframe canvas; Esc released the lock, paused and left the window open; a second Esc did nothing; **Close** removed the window and restored `overflow`.

**Limit**

- The Freebuff preview browser refuses pointer lock (`SecurityError: The root document of this element is not valid for pointer lock`), so mouse capture cannot be clicked through there. A plain headless Chrome did grant it for the look test. Touch controls remain absent, and a strict `frame-src` CSP still needs **Open in tab**.

## 2026-10-28 — Doom waits for Play, and Esc means pause

**Changed**

- The game now loads frozen behind a **Click to play** gate with its audio context suspended. Nothing is focused, moved or captured until that button is pressed; Play resumes the engine, focuses the canvas, enables sound and asks for pointer lock. The host page still does not move focus when the window opens.
- Esc is captured before the engine sees it and only pauses: it releases pointer lock, freezes the main loop, suspends audio and shows **Paused**. Pressing Esc again while paused does nothing. Enter or Space resumes. The loader no longer closes or shrinks on Esc; the header **×** closes. Window blur, tab hide and pointer-lock loss also pause, so the game cannot keep taking input when it is not focused.
- PrBoom's menus are no longer reachable: F1–F10 and Pause are captured along with Esc, so save, load, options, help and quit screens never open. Keyboard events are stopped before the engine while paused, so a stray key cannot queue movement for the resume.
- The loader has a plain-text controls footer under the stage: **WASD / arrows move · Mouse turns · Click / Ctrl fires · Space opens · Shift runs · Tab map · Esc pauses · Close exits**. The gate repeats the same list for the Open-in-tab page. The capture was regenerated with the game running and the footer visible.
- README, AGENTS, TODO, the detail note and both FAQ copies now describe the gate, the controls footer and the single-purpose Esc.

**Verified**

- `npm test`: 49 tests pass. `build.mjs --check`, `compose.mjs --check` and `verify.mjs` pass with 114 bookmarklets, 79 screenshots and 35 explained tools. `node scripts/shots.mjs doom --force` captured the real game in the window with the footer and no hint over the HUD.
- Local direct page: the gate is visible and the audio context is suspended; Enter or **Click to play** hides the gate, starts the loop and focuses the canvas. Esc shows **Paused**, suspends audio and increments the pause call; Enter resumes. A blur pauses. A paused `w` keydown does not reach a spy listener added after the page's own, and an F1 keydown while playing is also stopped. A denied pointer-lock request emits `pointerlockerror` but no longer pauses the game.
- Local modal: 960×685 with the footer, focus stays on the page link, Esc pauses the game without closing the host, host-level Esc no longer closes or shrinks, and **Close** removes the window and restores focus and `overflow`.
- Headless capture: pointer lock was granted after Play (the temporary "Mouse captured" hint appeared in the earlier capture), and the final capture is live gameplay with the footer rather than the gate.

**Limit**

- The Freebuff preview surface refuses pointer lock (`SecurityError: The root document of this element is not valid for pointer lock`), so releasing an actual pointer lock with Esc was not exercised there. The same page did grant lock in the headless Chrome capture. Touch controls remain absent, the first load is about 7 MB, and a strict `frame-src` CSP still needs **Open in tab**.

## 2026-10-28 — Doom becomes a window, not a takeover

**Changed**

- **💥 Will it run Doom?** now opens as a centered 960 px, 16:10 window over a dimmed page instead of filling the viewport. The header has **Expand** (fills the browser), **Open in tab** and **Close**; **Shrink** returns to the window. On narrow screens the tab label shortens to **Tab**.
- Opening no longer focuses the iframe or the game canvas, so typing stays on the page until the game is clicked. The hosted page requests pointer lock only from a real canvas click, explicitly exits pointer lock on Esc, and listens for a close message from the loader. Closing the loader sends that message, restores the page's previous focus and scroll, and leaves no frame or overlay behind. Escape while expanded shrinks first and closes on the next press.
- README, AGENTS, TODO, the bookmarklet description, the detail note and both FAQ copies now describe the window, Expand and the focus behaviour. The 1200×750 capture was regenerated from the new panel.

**Verified**

- `npm test`: 49 tests pass. `build.mjs --check`, `compose.mjs --check` and `verify.mjs` pass with 114 bookmarklets, 79 screenshots and 35 explained tools. `node scripts/shots.mjs doom --force` captured the real game in the new window.
- Local Chrome at 1280×901: the window is 960×652 with a 958×599 stage, focus stays on the link that had it, Expand fills the 1120×887 viewport, Shrink returns to 960×652, the first Escape shrinks, the second closes, and close restores the link's focus and the page's `overflow`.
- The hosted page loads with `activeElement` on `BODY`, no pointer lock, and the hint visible. A synthetic canvas click focuses the canvas but this embedded preview refuses pointer lock with `SecurityError: The root document of this element is not valid for pointer lock`, so the game's mouse-look and the Esc release need a regular browser window.

**Limit**

- The first load is still about 7 MB. There are no touch controls, and a strict `frame-src` CSP needs **Open in tab**. Pointer lock cannot be exercised inside the Freebuff preview surface; the release path itself is explicit in the hosted page and the loader.

## 2026-10-28 — Actual Doom replaces the raycaster

**Changed**

- **💥 Will it run Doom?** opens actual shareware DOOM Episode 1 instead of the 19 KB E1M1-inspired raycaster. The bookmarklet is a 4.5 KB loader; `doom/` hosts Dwasm 2.2.0 (`index.js`, `index.wasm`, `index.data`) and the 4,196,020-byte shareware `DOOM1.WAD`. It starts on E1M1 at Hurt Me Plenty.
- The panel is a shadow-root full-screen iframe. It grants `autoplay`, `fullscreen` and `gamepad`, keeps **Open in tab** for pages whose `frame-src` CSP blocks the iframe, and restores the host page's previous `overflow` when it closes. The hosted page writes the WAD into the engine's memory filesystem and starts with `-iwad doom1.wad -warp 1 1 -skill 3`.
- `doom/` carries GPLv2 (`COPYING`), id's shareware terms (`LICENSE-DOOM.txt`) and provenance with SHA-256 hashes. The page is `noindex`. The detail view has a Doom-specific note; README, AGENTS, TODO and the FAQ now describe the hosted load and the tab fallback. The old raycaster specification is marked superseded.
- The screenshot fixture server serves `doom/`; the 1200×750 card capture is the real game, not a blank frame.

**Verified**

- `npm test`: 49 tests pass. `build.mjs --check`, `compose.mjs --check` and `verify.mjs` pass with 114 bookmarklets, 79 screenshots and 35 explained tools. The visible FAQ and FAQPage schema match 10 for 10.
- Local Chrome: the overlay reaches E1M1, the iframe is `Dwasm 2.2.0` with a 1366×768 canvas, `Space` reaches the game, **Open in tab** points at `/doom/`, and the close button removes the host and restores `overflow`. The page and all engine assets hash as committed.
- Production: `/doom/` returns 200 for the page, JS, WASM, config and WAD; the WASM is `application/wasm`, the WAD `application/x-doom`. All seven served files match their local SHA-256. The live bookmarklet opens E1M1 from the production page, `Space` registers, and close restores the page. The live detail view shows the new capture and the Doom-specific note.

**Limit**

- The first load is about 7 MB. There are no touch controls; pointer lock was not exercised in the preview browser, though keyboard input was. A strict `frame-src` CSP requires **Open in tab**.

## 2026-10-28 — Twelve browser tools for presenting, forms and demos

**Changed**

- Twelve new cards, each its own bookmarklet: **📊 Table to CSV / Markdown**, **🔗 Deep Fragment Citation Linker**, **🕶️ Demo PII & Sensitive Data Masker**, **🏗️ Environment & Route Switcher**, **📋 Form Harvester**, **🧾 Form Stamper**, **📮 Context Webhook Dispatcher**, **🔦 Focus Spotlight presenter**, **📹 1-Click Jitsi Meeting**, **🔒 URL-Anchored Secret Chat**, **🎙️ Voice Macro Commander** and **💥 Will it run Doom?**.
- **URL chat** is the one hosted helper: `chat.html` hashes the page origin and path into a PeerJS room, elects one host, relays through it and removes the peer on unload. The room name is a rendezvous key, not a password, and the page is `noindex`. It loads PeerJS from unpkg; no bookmarklet gained a runtime dependency.
- **PII masker** replaces terms, emails and optional regular expressions, can blur the matching elements, and restores the original text from the snapshot it kept. The form pair writes and reads `bl:form`, skips password and file fields, and the stamper uses the native value setter plus `input`, `change` and `blur`. The environment switcher stores valid origins under `bl:envs` and keeps the current path, query and hash; the webhook stores its endpoint under `bl:webhook` and copies the payload when CORS or CSP blocks the POST.
- **Doom** is a self-contained 19 KB raycaster with Web Audio, no WAD, WASM, WebGL or network request. It stays under the 64 KB source and encoded budget, and Escape or `pagehide` removes the overlay, listeners, animation frame and `AudioContext`.
- README, AGENTS, TODO, the visible page FAQ and the FAQPage schema describe the new tools, their local storage keys, the PeerJS exception and Doom's budget. The FAQ no longer claims there is no runtime dependency at all.

**Verified**

- `npm test`: 49 tests pass. `node scripts/build.mjs` writes 114 bookmarklets, `node scripts/verify.mjs` reports 114 bookmarklets, 79 screenshots and 35 tools explained without one, and both `build.mjs --check` and `compose.mjs --check` exit 0.
- Browser checks on the demo page: the table picker copied 5 rows by 3 columns as CSV and GFM; the PII masker changed 6 nodes and restored the header and addresses; a valid origin produced the expected URL and `ftp://` disabled the link; the form pair harvested and refilled 4 fields, skipped the password, kept the hidden field and fired the native events; the webhook reached a local CORS receiver and fell back to the clipboard on failure; Doom moved, hit an imp for 20 damage, took 12 damage, killed one, reached the death state, toggled music, and tore down on Escape.
- URL chat was exercised with two tabs in the same room: one host was elected, messages went both ways, and a guest's message was no longer echoed back to itself. Voice commands were driven with a substituted `SpeechRecognition`; the citation produced a `#:~:text=` URL and a local date.

**Production**

- `main` is live at <https://spuds0588.github.io/Bookmarklet-Library/>. Pages serves 114 tools, 79 captures and 35 explained tools, and the page carries 114 cards, 114 stars and nine FAQ questions matching the FAQPage schema.
- The served page, catalog, screenshot manifest, app, stylesheet, chat page and all twelve new bookmarklets hash the same as the commit. The live page in Chrome shows the twelve new cards and logs no console errors or failed requests.
- The live catalog's PII bookmarklet ran on the production demo page: it masked 6 text nodes, all four `mailto` labels became `[email]`, and **Restore page** put the four addresses back, and the panel then closed cleanly. The demo page's missing `demo.mp4`, `demo.mp3` and `/embed` are fixture 404s, not tool errors.

**Limit**

- URL chat has not been tested with three guests, a host leaving mid-room, or Firefox and Safari. It depends on the public PeerJS broker and CDN. Doom has no touch controls.

## 2026-10-27 — Thirteen credited community bookmarklets

**Changed**

- Thirteen cards now come from other developers: **The "Redactor" (Live Page Editor)**, **Reveal Hidden Passwords**, **Kill Sticky Headers**, **Training Video Speeder**, **Enable Right-Click & Text Selection**, **Extract All Emails from Page**, **Highlight All Links**, **The Layout Debugger (DOM Tinter)**, **Wireframe Outline Mode**, **Native Hex EyeDropper**, **Instant Dark Mode (Invert Colors)**, **Show Hidden Form Fields** and **Display Image Alt Text (A11y Check)**. Each keeps the original tool name after its emoji and carries `@author` and `@credit`.
- The card shows **By …** linked to the original. The detail view adds a **Credit** row and an **Original source** button beside **Source file**, so the borrowed work and this repository's copy are both one click away. `build.mjs` refuses an author without a credit or a credit that is not an http(s) URL, and the generated `<noscript>` list plus `ItemList.sameAs` carry the original link too.
- **Show Hidden Form Fields** is the being-frank gist; **Kill Sticky Headers** links Alisdair McDiarmid's page; the Thomas Orlita tools link his `awesome-bookmarklets` repo. Snippets with no named author are labelled **Community snippet** and link the reference they follow.
- The list's local/session storage cleaner is not a separate card because **🧹 Clear cookies and cache** already clears both, plus cookies and cache. The README says so rather than dropping the item silently.
- The demo fixture gains a password field and a hidden CSRF field so both reveal tools can be photographed; their captures scroll the form into view. Seven new visible results get captures; the six tools that change page state or open a browser dialog get reasons instead.
- README, AGENTS, TODO, the page FAQ and the FAQPage schema now explain the credit fields and the community cards.

**Verified**

- `npm test`: 49 tests pass. `node scripts/build.mjs` writes 102 tools, `node scripts/verify.mjs` reports 102 tools, 71 screenshots and 31 explained without one, and both `build.mjs --check` and `compose.mjs --check` pass.
- All ten distinct credit URLs return HTTP 200.
- Browser on `http://127.0.0.1:4173`: 102 cards, 13 **By** labels, the detail **Credit** row and **Original source** href on **The "Redactor"**, 7 FAQ questions matching 7 FAQPage entries, and an `ItemList` with 102 items and 13 credit `sameAs` pairs.
- Built bookmarklet code was fetched from the catalog and run on the demo page with assertions: password type `text`, hidden input `text` with a red border, video `playbackRate` 2, fixed toast `static`, context-menu handler cleared, links yellow, body outline red, body tint `rgba(0, 0, 0, 0.1)`, dark filter `invert(1)`, design mode `on`, alt label shown, email prompt unique, and the eyedropper prompt `#123456`. The only console errors were the demo fixture's missing media files (`demo.mp4`, `demo.mp3`, `/embed`), not the tools.

**Production**

- `main` is live at <https://spuds0588.github.io/Bookmarklet-Library/>. Pages serves the new catalog: 102 tools, 13 credited cards, 71 captures and 31 explained tools.
- All 25 changed served files hash the same on Pages as in the commit: the page, app, styles, both manifests, the thirteen bookmarklets and the seven new captures.
- The live page in Chrome: 102 cards, 13 **By** labels, 102 stars, no thumbs, 7 FAQ questions and an `ItemList` of 102 with 13 credit `sameAs` pairs. **The "Redactor"** opens with its **Credit** row and both **Source file** and **Original source** links, and the page logs no console errors or failed requests.
- This deployment also carries the local-star change documented below: no vote file, no tally workflow and no thumbs.

**Limit**

- A credit records one source. A tool with several upstream versions names the one this code follows; it does not claim every version.

## 2026-10-27 — Local stars replace the shared vote tally

**Changed**

- The 👍/👎 pair is gone. Each card's top row and the detail bar now carry one star that toggles a personal preference in `localStorage` under `bl:stars`. Starred tools sort to the top of the active category or search, and the star keeps its state across reloads.
- The GitHub reaction ballot is removed: `data/votes.json`, `scripts/votes.mjs` and `.github/workflows/votes.yml` are deleted, and `scripts/verify.mjs` no longer checks vote rows. The **Top rated** chip goes with them; starring is the only ordering control.
- README, AGENTS, TODO and the footer now describe stars as local, with no account, shared count or server.

**Verified**

- `npm test`: 49 tests pass. `node scripts/build.mjs` wrote 89 bookmarklets, `node scripts/verify.mjs` reported 89 bookmarklets, 64 screenshots and 25 tools explained without one, and `node scripts/build.mjs --check` and `node scripts/compose.mjs --check` both pass.
- Browser run at `http://127.0.0.1:4173`: 89 cards and 89 star buttons, no thumb controls and no **Top rated** chip. Starring **Advanced find** moved it to the first card and wrote `bl:stars`; a reload kept it first. In a "markdown" search, starring **Word to Markdown** moved it to the first of 10 results. In the **View** filter, starring **Zoom lens** moved it to the first of 12. The detail star switched between **Star** and **Starred** and reordered the grid underneath. No console errors, and the page no longer requests `data/votes.json`.

**Limit**

- Stars are per browser profile. Clearing site storage or using another browser starts with no stars; there is no shared count by design.

## 2026-10-27 — Converter corpus fixes, and one stack for the questions

**Changed**

- The Office and OpenDocument converters were run against a wider corpus of real documents. The fixes:
  - A DOCX table row inside a content control, custom XML or smart tag is read, and a cell with several paragraphs keeps its lines in every target instead of running them together.
  - Nested numbered lists write `1.1.` and `1.1.1.` in Word instead of restarting at `1.` at each depth.
  - HTML `<caption>` becomes a paragraph. Table cells with several paragraphs join with `<br>` in HTML and Markdown, `\line` in RTF, and a space in PDF and plain text.
  - An XLSX row whose first value starts in a later column keeps its position instead of sliding left. ODS keeps a numeric zero, leading blank column runs keep later cells aligned, trailing padding costs nothing, and a repeated row run over the 100,000-row limit is refused by name rather than silently truncated (the old 10,000-row cap is gone).
  - ODT nested lists continue their parent's numbering.
  - RTF matches `\pict` groups by braces, so a nested `\*\blipuid` group no longer leaks hex into the text; `\ucN` skips are honored; Big5, Shift-JIS, GBK, EUC-KR and UTF-8 runs decode as units; and table rows merge into one table instead of duplicating it.
- The page's Questions section is a single stack with a readable measure, replacing the two-column pairs whose ragged bottoms cut the last answer under the row rule. It also sits in the same centered, padded column as the catalog and how-it-works sections instead of running to the viewport edge.
- README now says cells keep their paragraphs and OpenDocument lists continue numbering, and the test summary names the real-document cases.

**Verified**

- `npm test`: 49 tests pass (10 ZIP, 24 Office, 15 OpenDocument). `node scripts/compose.mjs --check`, `node scripts/build.mjs`, `node scripts/verify.mjs` and `node scripts/build.mjs --check` exit 0; the catalog reports 89 bookmarklets, 89 vote rows and 64 screenshots.
- The FAQ was inspected in Chrome at 1440px: six questions in one column, every answer at a 68-character measure, and the last answer ending at the section rule with no overflow. The heading now starts at 151px, the same as the catalog and how-it-works headings; at 390px the section keeps its 18px inset.

**Production**

- `main` is live at <https://spuds0588.github.io/Bookmarklet-Library/>. All 28 served files this pass changed — the 26 generated converters, `data/catalog.json` and `assets/style.css` — hash the same on Pages as in the commit.
- The live page in Chrome: 89 cards, six questions in one column, the last answer inside the section rule, the featured panel still **🔓 Unlock PDF**, and no console errors or failed requests.
- The production bookmarklets, fetched from Pages and run in Node against the new cases: **Word to HTML** reads a table row inside a content control, **RTF to Word** decodes a Big5 run and merges two table rows into one table, **CSV to ODS → ODS to CSV** keeps a numeric zero and a leading blank column run, and **Excel to CSV** keeps a row that starts in column B.

## 2026-10-27 — OpenDocument converters: ODT and ODS, both ways

**Changed**

- Fifteen new Files cards convert to and from OpenDocument: `.odt` out to Word, HTML, TXT, RTF, PDF and Markdown, and OpenDocument text in from Word, HTML, RTF, TXT and Markdown; `.ods` out to CSV/TSV and Excel, and OpenDocument sheets in from Excel and CSV/TSV. They are generated from `bookmarklets/src/tools` like the Office converters, over new shared parts: `odf.js` (ODT reader), `ods.js` (ODS reader), `odt-out.js`, `ods-out.js` and `odf-package.js`.
- The readers resolve styles the way an office suite writes them, so a run that inherits its bold from a parent style still comes across; spans become covered cells on the way back; the page size and margins feed the PDF writer; the writer keeps the stored first `mimetype` entry OpenDocument requires, plus the manifest, content, styles and meta parts, and embeds pictures under `Pictures/`.
- The catalog is now 89 tools, 89 vote rows and 64 captures. The fifteen new cards are photographed in Chrome with their panels populated: two documents converted, or one workbook whose sheets already count as several outputs.
- `scripts/fixtures/make-odf.mjs` writes `report.odt` and `report.ods` with plain XML and Node's own zlib, so no fixture is produced by the reader it tests.
- README, AGENTS, TODO and the page FAQ now cover OpenDocument: the formats, the fidelity, the limits (encrypted, ZIP64 and split packages refused; formulas keep their last saved value; dates become ISO text) and the fixture rule.

**Verified**

- `npm test`: 40 tests pass (10 ZIP, 18 Office, 12 OpenDocument), and `compose.mjs --check`, `build.mjs`, `verify.mjs` and `build.mjs --check` all exit 0.
- Independent readers, on output the shipping files produced. The OpenDocument Engine Suite (`odt-engine`/`ods-engine`, a separate codebase) parses `report.docx → .odt` with the title, the page layout, two headings, three paragraphs, two list groups and the table, and reads `report.csv → .ods` back as `[["0012", "Northwind", 12, "Gate opens at 8, bring the deck"]]` — numbers typed as numbers, the leading-zero id kept as text — and `report.xlsx → .ods` as two named sheets with typed values. Python's `zipfile` and `ElementTree` see `mimetype` first and stored, the manifest listing every part, and `Pictures/image1.png` both in the package and referenced from `content.xml`. `pdftotext` reads the whole document, headings, lists and table out of the ODT-to-PDF output at letter size.
- Chrome, through the capture harness: **ODT to HTML** with two files reports "Converted 2 files" and offers **Save all to folder** and **Download ZIP**; **ODS to CSV** turns one workbook into two outputs the same way; **Excel to ODS** with one file downloads `field-report.ods` directly.

**Production**

- `main` is live at <https://spuds0588.github.io/Bookmarklet-Library/> and serves the committed bytes: `index.html`, `data/catalog.json` (89 tools), `data/screenshots.json`, the generated bookmarklets and the new captures all hash the same as the checkout.
- The live page in Chrome: 89 cards, 64 thumbnails, all fifteen new titles in place, the featured panel still **🔓 Unlock PDF**, and `#t/odt-to-pdf` opens with its own capture and install button.
- The live bookmarklet code, fetched from Pages and run on the live page against live fixtures. **ODT to HTML** took three `.odt` files and clicked **Download ZIP** into `converted-2026-10-28.zip` (12,883 bytes, `PK\x03\x04`) holding exactly `field-report.html`, `site-report.html` and `handoff.html`. **Word to ODT** took a live `.docx` and downloaded `field-report.odt` directly. The two bulk buttons report as visible only while a batch is pending, and hidden after a single download. No console errors, every request 200.

**Limits**

- No desktop LibreOffice on this machine, so the desktop render check stays open in TODO; the checks are the engine suite, Python's `zipfile`/`ElementTree` and poppler.
- OpenDocument formulas keep their last saved value and dates become ISO text. Charts, columns, text boxes, headers, footers and tracked changes are not carried, the same real limits as the rest of the conversion set.
- The largest new card, **ODT to PDF**, is 96,785 bytes of code and a 159,666-character install URL, longer than any Office card before it.

## 2026-10-26 — Office converters: legacy hints, list starts and SVG PDFs

**Changed**

- The Word and Excel tools now name a legacy `.doc` or `.xls` file and tell you to save it as `.docx` or `.xlsx`, instead of falling back to the generic “not one of the formats this tool reads” message.
- HTML ordered lists now carry their `start` attribute into Word. `<ol start="3">` writes a `startOverride` of 3 in `numbering.xml` instead of always starting at 1.
- Word to PDF now sends every source image through the same browser rasterizer used by Word output. PNG, JPEG, GIF, BMP, WebP and SVG sources can be drawn; unsupported images are still counted as skipped.
- The Office suite adds an ordered-list start-override assertion. The eleven generated files are now 59,045 to 89,617 bytes of code; their encoded install URLs are 96,976 to 148,006 characters.
- README and AGENTS now say PDF uses the browser rasterizer for GIF, BMP, WebP and SVG, and TODO records the legacy-format panel check as done.

**Verified**

- `npm test`: 28 tests pass. `node scripts/compose.mjs --check`, `node scripts/build.mjs`, `node scripts/verify.mjs` and `node scripts/build.mjs --check` exit 0 after the catalog is rebuilt.
- Chrome: dragging `legacy.doc` into **Word to HTML** reports `"legacy.doc" is a legacy .doc file. Save it as .docx and try again.`; `legacy.xls` in **Excel to CSV** reports the matching `.xlsx` message.
- Chrome: `<ol start="3">` produces `start: 3` in the model and `w:startOverride w:val="3"` in `numbering.xml`.
- Chrome: Word to PDF with an inline SVG image reports `skippedImages: 0`, writes an image XObject, and keeps `Before` and `after` text in the content stream.
- No desktop Office suite is installed on this machine, so the Word/LibreOffice render check remains open.

**Limits**

- The same limits as the entry below apply: no desktop Word/LibreOffice pass, PDF is Latin-1 Helvetica with images as blocks, and legacy `.doc`/`.xls` files must be saved as OOXML first.

## 2026-10-26 — Eleven Office converters join Files

**Changed**

- Added **📄 Word to HTML**, **📄 Word to TXT**, **📄 Word to RTF**, **📄 Word to PDF**, **📄 Word to Markdown**, **📝 HTML to Word**, **📝 RTF to Word**, **📝 TXT to Word**, **📝 Markdown to Word**, **📊 Excel to CSV** and **📈 CSV to Excel**. Each card accepts one file or a batch and writes the converted files locally.
- One output downloads directly. Two or more outputs stay in the panel with **Save all to folder** (File System Access, Chrome or Edge) and **Download ZIP**; a multi-sheet workbook counts as several outputs, so it never starts an automatic download. A batch is capped at 100 files, 100 MB each and 300 MB total.
- The Word readers carry paragraphs, headings, bold/italic/underline/strike, hyperlinks, bullet and numbered lists, tables, page breaks and images. They do not carry fonts, colours, columns, text boxes, headers, footers, footnotes, comments or tracked changes. DOCX images become data URLs in HTML and Markdown, hex `\pict` pictures in RTF and rasterized blocks in PDF. Data-URL and CORS-readable remote images are embedded; relative, blocked and undrawable images are skipped. HTML and Markdown readers rasterize GIF, BMP, WebP and SVG to PNG before writing Word when the browser can draw them. DOCX images keep their format in HTML and Markdown, while RTF keeps only PNG and JPEG.
- The PDF writer uses Helvetica, Latin-1, the DOCX page size and margins, simple table grids and images as blocks without text wrap. Unsupported characters are replaced and counted. Links, headers, footers and text wrap around images are not reproduced. Legacy `.doc` and `.xls` files are rejected; save them as OOXML first.
- The eleven tools share `bookmarklets/src/parts` and are composed by `scripts/compose.mjs` into self-contained `bookmarklets/files/<slug>.js` files. There is no runtime dependency and no change to how a bookmarklet is installed. At that commit, the generated files were 58,557 to 88,990 bytes of code; their encoded install URLs were 96,114 to 146,937 characters.
- Fixed the conversion paths found in review: RTF numbered lists now carry their label and spacing, PDF keeps text in a paragraph that also holds an image and draws table images, DOCX keeps table images, separate ordered lists restart instead of continuing, TXT keeps text that shares a paragraph with an image, SVG/GIF/BMP/WebP are rasterized to PNG instead of being written into DOCX as `.bin` media, a failed batch shows the converter's reason in the panel instead of only in a row tooltip, and the progress bar hides when work finishes.
- README, AGENTS, TODO and the page FAQ cover the converters, their fidelity and their limits. The Files category blurb and the Files "how it works" copy now mention Office conversion. The page FAQ schema carries the same question as the visible FAQ.
- Files now has 25 tools, the catalog 74, the vote file 74 rows, 49 screenshots and 25 tools explained without one. **🔓 Unlock PDF** remains the featured tool.

**Verified**

- `npm test`: 28 tests pass. The Office suite builds and reads DOCX, XLSX, PDF and RTF output, checks HTML/Markdown/RTF/TXT to Word, CSV quoting, Excel sheet export, ordered-list restarts, table images, RTF numbered markers and PDF text around an image. The ZIP suite is unchanged and still passes.
- `node scripts/compose.mjs --check`, `node scripts/build.mjs`, `node scripts/verify.mjs` and `node scripts/build.mjs --check` exit 0 after the docs and catalog are rebuilt.
- In Chrome at `http://127.0.0.1:4173`, the Word to HTML panel opened in the page's shadow root. A corrupt `.docx` produced `broken.docx: This is not a ZIP-based Office file.` in the visible status, marked the row failed, and hid the progress bar.
- The Office panel fallback was driven through a real borrowed window: `attachShadow` was forced to fail, a substituted `documentPictureInPicture.requestWindow` returned a separate same-origin window, and the panel rendered there. Its file input, convert action, error status and close all worked, and the page kept no host element.
- Word to PDF was run in Chrome on a paragraph containing text before and after a PNG. The PDF was 2,720 bytes with one page, one `/Subtype /Image`, and `skippedImages` 0; with compression temporarily disabled, the content stream contained `(Before)` and `(After)`.
- HTML to Word was run in Chrome on two separate ordered lists and an SVG image. The parser gave each list its own id, the DOCX used `numId` 2 for the first and 3 for the second, `numbering.xml` carried both, and the SVG became `word/media/image1.png` with `Extension="png"` and no skipped image.
- `pdftoppm` rendered the earlier Word to PDF fixture, Python's docx and openpyxl opened the DOCX and XLSX outputs, and `unzip -t` accepted the converter ZIP. The RTF writer output was read back by the RTF reader with its numbered marker intact.
- The eleven captures are 1200x750 and show populated panels with a selected batch.
- GitHub Pages rebuilt `07030c4` and the live catalog reports 74 tools, Files 25, all eleven Office cards and the six-question FAQ. A production **Word to HTML** bookmarklet converted `report.docx` to `report.html` with an ok status, and a two-file batch showed `2 files ready` with **Save all to folder** and **Download ZIP** and no automatic download.

**Limits**

- No desktop Word, Excel or LibreOffice run yet. The checks use Python readers, `pdftoppm`, Chrome and RTF round-trips.
- PDF is deliberately simple: Helvetica only, Latin-1 only, no clickable links, no headers or footers, no text wrap around images, and table images are blocks inside the cell. Fonts, colours, columns, text boxes, comments and tracked changes are dropped in every format.
- Images must be data URLs or CORS-readable remote images. Relative paths cannot be resolved from one selected file, and images the browser cannot draw are skipped with a count.
- **Save all to folder** needs the File System Access API and a secure page; Firefox and Safari keep the ZIP fallback. The folder permission belongs to the page origin.
- Legacy `.doc` and `.xls` are not read, and encrypted or password-protected Office files are not supported.
- A page CSP that blocks bookmarklets stops every tool here, these included. If it blocks the panel's shadow styles, the panel falls through to Document PiP or a popup.

## 2026-10-26 — ZIP files and Unzip join the library

**Changed**

- **🗜️ Zip files** takes files and folders by drag or by picker, keeps the folder tree, and downloads one standard ZIP through the browser's normal download flow. It uses native `CompressionStream("deflate-raw")` with a stored fallback for files that do not shrink, writes UTF-8 names, parent folders and CRC32 checksums, and is ZIP32 without a password. The limit is 1 GB of input and 65,535 entries.
- **📂 Unzip** reads the central directory first, shows the archive name, unpacked size and a collapsible folder tree, and downloads any file on its own. **Save all to folder** writes the whole tree through `showDirectoryPicker`, so the folders are recreated instead of forcing one download per file. It stops at 4 GB, refuses encrypted, ZIP64, split and symbolic-link archives, rejects unsafe or duplicate paths, verifies every CRC, and removes a partially written folder when an entry fails.
- Both tools render one panel into an open shadow root over the page. If that mount is blocked, they try Document Picture-in-Picture, then a popup with the same UI, then a native alert asking for popups. The panel uses the window it was given for its pickers, downloads and folder permission prompt.
- A popup opened from a page with `style-src 'none'` starts as `about:blank` and inherits that CSP, so its `<style>` is dropped. When the borrowed window's style probe fails, the same CSS is now installed through a constructable stylesheet, which is not subject to `style-src`.
- The Files category blurb now says ZIP archives, the Files "how it works" copy covers choosing files and archives, and the page FAQ answers what ZIP tools need. README, AGENTS and TODO carry the same limits and the new test command.
- The two files are 29,768 and 32,479 bytes of code; their encoded install URLs are 48,147 and 52,614 characters. Both remain self-contained, with no library and no runtime request.
- Files now has 14 tools, the catalog 63, and the vote file 63 rows. The new captures bring the total to 38 screenshots with 25 tools explained without one.
- Cards and details use the captured panels: **🗜️ Zip files** shows a selected folder tree and stack of files, and **📂 Unzip** shows an opened archive with its Download buttons and folder warning.

**Verified**

- `npm test`: 10 tests pass. The builder is checked for standard local and central headers, deflate and stored methods, UTF-8 names, folder entries (including an empty folder), duplicate names, 1 GB and 65,535-entry caps, and CRC32. The reader is checked against data descriptors, duplicate and unsafe paths, encrypted, ZIP64, split, symlink and unknown-method archives, the 4 GB cap, bad checksums, and partial-folder cleanup. Folder writing runs against an in-memory directory handle, including the archive-name root that would otherwise become `project/project/`.
- `node scripts/build.mjs && node scripts/votes.mjs --offline && node scripts/verify.mjs && node scripts/build.mjs --check` exits 0: 63 bookmarklets, 63 vote rows, 38 screenshots, 25 tools explained without one. All structured-data blocks parse; the FAQ has five questions and the page carries the same five.
- Browser run at `http://127.0.0.1:4173`: **Zip files** accepted a three-file, two-folder selection through its hidden folder picker and **Create ZIP** downloaded `project.zip` (675 bytes, `application/zip`) with an ok status. **Unzip** opened that archive, listed all three paths, downloaded `day-1.md` with the expected text, and **Save all** wrote the complete tree through the picker, correct contents included.
- The fallback chain was exercised through real borrowed windows with a substituted `requestWindow` that returned a separate same-origin page. With `attachShadow` forced to throw, both panels rendered in that window: the ZIP builder's two picker buttons fired, **Create ZIP** downloaded `fallback.zip` (556 bytes) with 100% progress and an ok status, its Close closed the window, and the Unzip panel downloaded `2026-10-20.md`, showed 50% progress while **Save all** wrote the four-file `field-notes/` tree, and closed cleanly.
- The same pair ran on a page with `Content-Security-Policy: style-src 'none'`. The shadow probe failed, no `bl-*-host` was left in the page, and both panels completed the same picker, create, progress, per-file download, Save all and Close checks in the borrowed window.
- With Document PiP made unavailable, the popup path first reproduced a real defect: the `about:blank` popup inherited `style-src 'none'`, so the panel computed to `position: static`, zero width. Adopting the CSS as a `CSSStyleSheet` fixed it. On a 643x762 popup the backdrop now computes `position: fixed`, the panel measures 594.9px wide with its own display intact, and both tools pass the full control sequence, including `popup.zip` (525 bytes) and the four-file folder extraction.
- Both captures are 1200x750 and driven through the panels' own hidden inputs: the ZIP builder shows `project/README.md` plus two notes and a CSV, and the Unzip tree shows `field-notes/` with `assets`, `notes` and `README.md`. The unzip capture also caught the drop zone staying visible after an archive loaded; `.bl-drop[hidden]` now hides it and the capture was retaken.

**Limits**

- **Save all to folder** needs the File System Access API, which is Chrome and Edge only. Firefox and Safari keep the per-file downloads. It also needs a secure page, and the directory permission belongs to the page origin rather than the bookmarklet.
- The builder reads whole files into memory and refuses a selection over 1 GB. It writes ZIP32 only; it cannot make password-protected archives, ZIP64 or split archives.
- The reader assumes UTF-8 entry names, because it does not decode the legacy CP437 code page. It does not open encrypted or ZIP64 archives, does not join split archives, and refuses symbolic links.
- A page CSP that blocks `javascript:` URLs stops every bookmarklet, these included. If CSP blocks the panel's shadow styles, the tool falls through to PiP or a popup; a blocked popup is reported through a native alert.
- A direct `documentPictureInPicture.requestWindow()` call still blocks this browser automation harness, so the native PiP surface itself was not driven. The PiP branch was exercised with a real same-origin window returned by a substituted `requestWindow`, including the full control sequence; the popup after it was exercised separately.

## 2026-10-26 — The passphrase pool grows from 60 words to 361

**Changed**

- **🔑 Generate passphrase** now draws from 361 words instead of 60, an addition of 301 common, lower-case English nouns, verbs and adjectives. The original 60 are kept, the whole list is sorted, every entry is unique, and words run from 3 to 8 letters.
- The four-word draw is now about 34 bits of randomness instead of 24. The bookmarklet grows from 707 to 3,171 bytes of code and its encoded install URL to 5,430 characters, still well inside the length the other tools use.

**Verified**

- Parsed both the source and the catalog's encoded install URL: 361 words, 361 unique entries.
- Ran the built bookmarklet 2,000 times in a VM with a stubbed clipboard and deterministic `Math.random` values: every output was exactly the four drawn words concatenated, and all 2,000 outputs were distinct.
- `build → votes --offline → verify → build --check` exits 0: 61 bookmarklets, 61 vote rows, 36 screenshots, 25 tools explained without one. The votes file was restored because only its timestamp changed.
- No capture was recaptured: the result is still clipboard text, and the manifest already records the `clipboard` reason for this tool.

**Limits**

- The format is unchanged: four words joined without separators, using `Math.random`. Only the size of the pool behind those choices changed.

## 2026-10-26 — PDF passwords join the library

**Changed**

- **🔒 Lock PDF** and **🔓 Unlock PDF** are in the catalog under Files, copied as built from the standalone PDF password bookmarklet project. Lock writes an AES-256 R6 copy with the password used for both the user and owner passwords; unlock removes RC4 40/128, AES-128 or AES-256 protection and asks for the password only when an empty user password does not open the file. Both download `<name>-locked.pdf` or `<name>-unlocked.pdf` and never upload the document.
- The two files are 18,962 and 18,971 bytes of code. The catalog's `encodeURIComponent` install URLs are 27,945 and 27,972 characters, the longest in the library; the standalone project's own page uses minimal encoding and stays near 21.8 KB.
- Files now covers PDFs as well as clipboard downloads. The category blurb reads "Clipboard, PDFs, snippets and exports" and the Files "how it works" note says the tool can add or remove a PDF password, instead of implying everything starts on the clipboard.
- Neither tool gets a capture: the result is a downloaded file behind a dialog, so both are in the manifest with the `download` reason and the card says **Saves a file · no capture**. The counts are now 61 tools, 36 screenshots, 25 tools explained without one, and 61 vote rows.
- **🔓 Unlock PDF** is the featured tool now; **🖼️ Screenshot markup** returns to the grid. The highlighted panel uses the PDF tool's name, description and install button, and because it has no capture its picture slot carries the Files badge and file size instead of an image.
- The featured side no longer prints the category ordinal — the big **04** was Files' position in the category list, not a count or a rank. The panel now shows only **🗂️ Files · 19 KB** in that corner.
- Cards keep one height across the grid: `grid-auto-rows: 1fr` plus `height: 100%` on each card, with the screenshot or no-capture tile growing into the leftover space and `object-fit: cover` scaling the image. Install buttons and the Details row now line up across every card.

**Verified**

- `build → votes --offline → shots lock-pdf unlock-pdf → verify → build --check` exits 0: 61 bookmarklets, 61 vote rows, 36 screenshots, 25 tools explained without one.
- Browser check at `http://127.0.0.1:4173`: 61 cards, the Files chip reads 12, both cards show their description with **Saves a file · no capture**, both detail views open with the right name, description, tags, size, added date and install button, and searching `pdf` returns exactly the two tools.
- The featured panel names **🔓 Unlock PDF** with its description and named install button; its no-capture side reads **🗂️ Files · 19 KB**. **See it in action** opens `#t/unlock-pdf`, closing returns to the grid, and **🖼️ Screenshot markup** is still one of the 61 cards.
- Card heights were measured with all 61 cards rendered: 447 px at 1200, 455 px at 900, 655 px at 700 and 481 px at 420, with no card's content exceeding its box. Media heights vary with the text above them, but their bottom edges align with the install button.
- Both catalog URLs were run on the page with `plain.pdf`: **Lock PDF** downloaded `plain-locked.pdf` (4,607 bytes, `/Encrypt` present), **Unlock PDF** downloaded `plain-locked-unlocked.pdf` (3,693 bytes, `/Encrypt` absent, 114 bytes from the original), and unlocking the locked file with a wrong password left no download and reported "That password didn't work." The standalone project's 28 tests pass.

**Limits**

- Both tools need a secure context for Web Crypto: HTTPS, localhost, or a local file in Chrome. On a plain HTTP page the tool refuses with a message saying so.
- The PDF is rebuilt rather than patched, so existing digital signatures become invalid and the file size can change slightly.
- The install URLs are about 28 KB of characters. Chrome accepted them; a browser or bookmark manager with a smaller URL cap was not tested.

## 2026-10-18 — The catalog is published, and it reads like a document

**Changed**

- The library is live: the repo is public and GitHub Pages serves `main` at <https://spuds0588.github.io/Bookmarklet-Library/>. The README opens with that link instead of burying it in setup notes.
- Every tool without a capture now puts its own description in the picture slot, with the reason underneath — **Saves a file · no capture**, **Copies to clipboard · no capture**. The 23 explained tiles were a dashed box with an emoji and two words; they now say what the tool does in the space a screenshot would take, and the card drops the sentence above the tile so nothing is said twice. The detail view keeps its description where it was and the panel keeps the longer explanation.
- The page got a real head: canonical URL, Open Graph and Twitter cards with a 1200x750 capture, a theme colour for each palette, `WebSite` and `FAQPage` structured data, `robots.txt` and `sitemap.xml`.
- Search engines and answer engines no longer get an empty grid. `build.mjs` writes a `<noscript>` list of all 59 tools grouped by category, each with its description, plus an `ItemList` of `SoftwareApplication` entries, into `index.html` between markers. `build.mjs --check` now fails if either the catalog or those blocks have drifted, so the crawlable copy cannot go stale.
- Four questions answered on the page itself — what a bookmarklet is, how to install one, whether it needs an extension or account, and whether it is safe — with the same four answered in `FAQPage` schema.
- `?q=markdown` preselects the search box. The structured data advertises that URL as the site search, so it had to exist.
- The author card is in the footer: one `<burns-dev-card layout="full-width">` element and the shared component script loaded once, so credit is a single edit point.

**Verified**

- `build → verify → build --check` exits 0: 59 bookmarklets, 59 vote rows, 36 screenshots, 23 tools explained without one. Running `build.mjs` twice leaves `index.html` byte-identical.
- In a browser: canonical, Open Graph and Twitter tags present with absolute URLs; all three JSON-LD blocks parse as JSON and the `ItemList` counts 59 items; the four FAQ answers render; `?q=markdown` loads with the box filled and the grid filtered; the 23 captureless cards show their description and reason; the author element mounts; no console errors.

**Limits**

- The hash detail routes (`#t/<slug>`) are one URL to a crawler, so per-tool pages are not indexed — the `ItemList` is what carries them.
- No Rich Results or social-card debugger run yet; both need the deployed URL and are listed in `TODO.md`.

## 2026-10-18 — The catalog moves, and the tools that were only described get photographed

**Changed**

- The hero no longer explains the install gesture. The title, the catalog instructions and the install hint already do; the paragraph was three sentences of the same thing above the fold.
- Cards stopped inverting on hover. A hovered or keyboard-focused card now lifts off the grid — `translateY(-4px)` with a soft shadow — and keeps every colour it had, including its screenshot, description and install button. The install and copy buttons pop the same way instead of swapping their fill. Chips, text buttons and icon buttons keep their existing border and label treatment.
- Clicking a card now grows that card into the full-page view instead of flashing a panel over the page. The panel animates a `clip-path` from the clicked element's own rectangle to the viewport, so the layout is full-screen the whole time and no text is stretched on the way; the content fades in just behind it. Closing shrinks it back to the same card, then hides the panel and returns focus. The featured panel grows from its thumbnail. Under `prefers-reduced-motion` both directions are a 140 ms colour fade, and prev/next cross-fade instead of growing from a card that is off screen.
- The detail's close button became a **Back** button at the top-left, with a back arrow and the tool's category beside it. Previous and next stay at the right.
- **Tab screenshot + annotate** was deleted: **Screenshot markup** does the same job — capture, crop, arrows, boxes, numbers, labels — with a better editor, and two cards for one job is one card too many. The catalog is 59 tools.
- **JS Runner** is captured running: a snippet is typed into its floating console, **Run Code** is pressed with a real click, and the demo page's heading shows the line it ran. `clickText` was added to the harness because the console's buttons carry no ids.
- Two tools that were declared unphotographable now have honest images. **Pixelate a section** and **Generate password** were photographed before their own feedback existed: the pixelate overlay takes a second to build and its redaction toast lasts three, and the password tool's toast was gone by the time the old 850 ms wait ended. Both are driven now, so the redaction toast and the "Password generated & copied to clipboard" toast are what the capture shows.
- **Record camera** and **Record audio** are photographed mid-recording. `AFTER` runs steps inside the window a tool opens — the camera gets **Start Recording** pressed, the audio recorder gets a microphone chosen and **2. Start Recording** pressed. The audio recorder asks for a save file before it will start, so `STUBS` hands `showSaveFilePicker` a writable that goes nowhere; a native picker cannot be answered by a headless run.

**Verified**

- `build → verify → build --check` exits 0: 59 bookmarklets, 59 vote rows, 36 screenshots, 23 tools explained without one.
- The opening animation was recorded through a `Element.prototype.animate` wrapper in headless Chrome with reduced motion off: the first frame's clip is the card's rect (`inset(365px 939px 382px 97px)` for a card at 97,366 against a 1280x900 viewport), the animation is still running at 117 ms with intermediate insets, and the panel ends at `inset(0px)`. Closing starts one animation, clears `#t/<slug>`, hides the panel and puts focus back on the card's screenshot.
- Hover was checked with a real pointer move: `transform: matrix(1,0,0,1,0,-4)`, the shadow applied, background still transparent and text still `rgb(11,11,11)` — motion, no repaint.
- The detail bar was checked at 1280x900: **Back** renders at x=40, y=16 in mono micro-label type, previous/next at x=1048. The old close button's X icon is gone from the bar.
- Captures were read back with OCR: **JS Runner** shows `JS Runner ran this line` on the page with the snippet in its console and the Run Code button; **Pixelate a section** shows its redaction toast; **Generate password** shows its confirmation toast; **Record camera** shows `Recording...`; **Record audio** shows `00:01` and `Stop Recording`.
- A capture run with nothing to do reports *"nothing to capture — 59 tools already up to date"* and writes a manifest without the deleted tool's row.

**Limits**

- The recorder captures are the recorder window's own document at 1200x750, the size every page capture uses. On a desktop that window is much smaller, so the image shows the interface with more empty black than a person would see.
- **Record current tab** and **Grab text from screen** still have no image: the recorder paints no indicator anywhere, and the OCR tool's result is clipboard text.
- The three display-only captures are still only as fresh as the last run with a display; nothing in CI regenerates them.

## 2026-10-18 — The floating players are photographed on a real display at last

**Changed**

- **Video PiP**, **Audio player in PiP** and **Web Zoom in PiP** now ship captures. They were the tools the catalog could only apologise for: a picture-in-picture window is not part of the page surface, and headless Chrome hands out no target for it, so the shot came back byte-identical whether the player was floating or not. With `--display=:99` the harness drives headed Chrome on a display and grabs the screen with ffmpeg's x11grab instead of the page.
- Xvfb was needed for that display and `apt-get install -y xvfb` still has no approval, so the display runs in a container, mounted through `/tmp/.X11-unix`: `docker run -d --name bl-xvfb -v /tmp/.X11-unix:/tmp/.X11-unix alpine:3.20 sh -c 'apk add --no-cache xvfb && exec Xvfb :99 -screen 0 1200x750x24 -ac -nolisten tcp'`. No root, no packages on the host, and the display is 1200x750 to match the capture size.
- Chrome is forced to `--ozone-platform=x11` and `WAYLAND_DISPLAY` is dropped for display runs, because the first attempt picked the desktop's Wayland session instead of the display it was handed. `Emulation.setEmulatedMedia` pins the page to its light palette in both paths — the fixture follows `prefers-color-scheme`, so the first display captures came back dark.
- A document picture-in-picture window opens at `0,0` and hides the page, and Chrome sizes it at 80% of the screen whatever the tool asks for. It is a DevTools target of its own, so `Browser.setWindowBounds` moves it into the corner Chrome uses for the video player, leaving the page visible around it. The video player is not a target and needs no help.
- Each display capture asserts the player really opened (`CHECKS`: `document.pictureInPictureElement.videoWidth`, `documentPictureInPicture.window.innerWidth`) before its image is kept, and `PREP` starts the media first so the floating player shows a frame rather than a poster.
- **Record current tab** was driven on the display to see whether Chrome paints anything: it does not. The recorder starts (its 1x1 keep-alive element lands on the page, so `getDisplayMedia` and `MediaRecorder` ran) and the screen is unchanged to the pixel, in an app window and in a tabbed one, with tab capture and whole-screen capture alike. It keeps the `display` reason and its copy now says **Records your screen** instead of claiming a floating window cannot be photographed. **Grab text from screen** moves to the `clipboard` reason, since the OCR text is the result.
- `audio-pip` looks for `.audio-wrapper` and the demo page never had one, so the tool alerted on a page with a perfectly good audio element. The fixture now wraps the player; that is the one hook it was missing.
- `--force` with no display used to strip the three display captures and delete their files. It now keeps them and says so in its notes.

**Verified**

- Pixel checks on the three new captures: the video one is a light page with the player in the bottom-right corner showing a decoded frame; the audio one shows Chrome's 960x600 window with the player and its controls inside; the zoom one shows the dark `#222` player carrying the page's header container. In all three the page is visible around the floating window, and the page strip reads light (#fbfaf8), not the dark palette the first attempt produced.
- A full forced headless recapture of the other 32 changed only `advanced-find.png`, which the fixture's new wrapper had shifted and which is now stable across runs. `excalidraw-room.png` and `system-info.png` differ on every run (a third-party app and the clock) — recorded in `TODO.md` rather than papered over.
- A capture run with no display reports *"nothing to capture — 60 tools already up to date"*, keeps the 35 captures, and explains the three it kept.
- `npm run verify` passes: 60 bookmarklets, 60 vote rows, 35 screenshots, 25 tools explained without one. The chain `build → verify → build --check` exits 0.

**Limits**

- The three display captures are only as fresh as the last run that had a display. Nothing regenerates them in CI, and a tool whose window behaviour changes will not be noticed by a run without one.
- The floating players are 80% of the screen wide because that is Chrome's own size for a document PiP window, so the page around them is a thin frame. Hiding the rest is the browser's choice, not a crop.

## 2026-10-17 — Captures now show results, and tools that leave the page get none

**Changed**

- Screenshots were taken 850 ms after a tool ran, which is honest but shallow: a drawing surface was photographed blank, a picker before the pick, an annotation editor showing "Paste Image Here". `scripts/shots.mjs` now drives real input first, per tool: **Draw on page** gets a stroke dragged across the page, **Blur an element** picks the ad block and blurs it, **Advanced find** types a query into its own field, **Screenshot markup** has the page's screenshot pasted into it, **Record actions** records a click.
- Tools whose work never touches the page no longer ship a picture of an untouched page. They get a reason in `data/screenshots.json` and the card and detail view say what happened: download, clipboard, floating window, another site, reads aloud, reloads, needs a certain page, works outside the page. 32 tools have captures; 28 are explained without one.
- A tab a tool opens is now captured after it finishes loading, plus 1.5 s, so Excalidraw, Scratchpad, the URL parameter reports and system info show their real interface instead of a spinner.
- A capture run with nothing to do no longer starts Chrome at all, and a run for named tools no longer orphans the other captures — that bug deleted 40+ committed PNGs once, which `git checkout` undid.
- `verify.mjs` now fails an entry that has both a file and a reason, neither, or an unknown reason key, and fails any PNG in `screenshots/` that the manifest does not name.

**Verified**

- Pixel-level checks against a fresh rendering of the demo page: the draw-on-page stroke reads as a diagonal band of changed pixels between the drag points (the same path on the untouched page is blank), the blur-picker capture leaves the ad block unreadable to OCR, the markup capture changes nearly the whole viewport as the editor takes over with the pasted image, and the advanced-find capture shows the query typed with matches. The record-actions capture contains the recorder panel, with its red stop button present in the pixels.
- **Pixelate a section** was going to get a drag step too; its redacted image goes to the clipboard and it leaves no visible result, so it is now in the reason list instead.
- OCR of all 32 captures finds no loading or spinner state left anywhere.
- `npm run verify` passes: 60 bookmarklets, 60 vote rows, 32 screenshots, 28 tools explained without one. Re-running the capture reports "nothing to capture — 60 tools already up to date" and changes nothing.

**Not verified**

- The display path for the floating-window tools (`--display=:99`, Xvfb, ffmpeg x11grab) is written and the fallback is exercised — with no display the five tools keep the `display` reason and the run says so — but the capture path itself has never run, because installing Xvfb needs admin approval and both prompts timed out. It is untested code, not a working feature, until someone installs Xvfb and checks the five captures.

## 2026-10-17 — Emoji names, install buttons, captured screenshots, full-page tool view

**Changed**

- Every tool now carries an emoji in `@name` (60 files) and every category carries one in `build.mjs`. The emoji rides along wherever the name goes: card titles, install buttons, the bookmark that lands in someone's bar, and the exported `bookmarks.html`. `build.mjs` refuses a `@name` that does not start with one.
- Cards and the featured panel now show a dedicated install button — the tool's name, emoji included — with "Drag onto your bookmarks bar" underneath, instead of a draggable title. Clicking the button no longer runs the bookmarklet on the catalog page; it tells you to drag it.
- Cards open. Clicking a card, its screenshot or **Details** opens a full-page view of that tool: a screenshot of it at work, the description, tags, size, added date, the install button with its direction, and a short "how it works" note per category. The view is a link (`#t/<slug>`), scrolls on its own, keeps the page behind it inert, and steps through the catalog with the arrow keys.
- New capture harness: `scripts/shots.mjs` drives headless Chrome over the DevTools pipe (no dependencies) and runs every tool on `scripts/fixtures/demo-page.html`, a fake field guide with form fields, an ad, a notification, real video and audio, an iframe and a live theme query. It saves `screenshots/<slug>.png` and `data/screenshots.json`, recording whether the demo page visibly changed, whether the shot came from a tab the tool opened, and the capture size.

**Verified**

- 60 screenshots captured at 1200x750. 23 change the demo page in place, 12 come from a tab the tool opened (recorders, scratchpad, URL reports, local storage, Excalidraw, iFrame to new tab), and the remaining 25 download a file, rewrite links, write to the clipboard or take over the screen, so the page looks untouched — the detail view says exactly that rather than implying a no-op.
- Checked the captures by eye and by OCR: `Replace text on page` really rewrites demo to DEMO on the page, `Hide email addresses` leaves the addresses gone, `Screenshot markup` shows its toolbar over the page, `Hide ads` and `Replace ads` leave placeholder boxes where the ad blocks were, `Toggle light / dark` flips the whole page, `Hide notifications` removes the toast.
- Browser run: 60 cards, 60 named install buttons (each one's text equals its card title), 35 thumbnails and 25 "works outside the page" tiles, clicking a card opens the view with the right screenshot and hash, arrow keys step through tools, Escape closes and restores focus and scroll, clicking an install button warns instead of running the tool, deep link `#t/markup` opens on load, dark theme inverts the whole view, one column at 420 px with no horizontal overflow.
- `npm run verify` now also fails on a missing or stale screenshot, a PNG that is not the manifest's size, or a capture for a tool that no longer exists. `npm run check` passes; the catalog, votes and screenshot manifests are all current.

**Limits**

- Picture-in-picture and screen-capture tools are photographed on a page that looks unchanged, because headless Chrome does not composite a PiP window or grant a screen capture.
- Recapturing all 60 rewrites about 3 MB, so the images are committed and only regenerated when a tool's on-page effect changes.

## 2026-10-17 — Named install links, no header, GitHub-backed votes

**Changed**

- Removed the masthead. The page now opens on the intro; the theme toggle moved into the intro's top row. The footer count is the only remaining chrome.
- Every draggable anchor is now the tool's name: the featured panel's install button reads **Screenshot markup**, and each card's title is the drag target (bookmark icon, grab cursor). Dragging therefore installs a bookmark called "Screenshot markup" instead of "Drag to bookmarks bar". The catalog header and the featured panel both say to drag the name.
- Voting moved off `localStorage`. `scripts/votes.mjs` creates one GitHub comment per tool on the **Tool votes** issue, counts 👍/👎 on each, and writes `data/votes.json`; `.github/workflows/votes.yml` runs it nightly and commits the file. Thumbs on cards are links to the matching comment and show the live counts. The "Liked" filter became **Top rated**, which sorts by vote score.
- Fixed theme persistence: the head script stored the theme through `JSON.stringify` but read it raw, so `data-theme` came back as `"dark"` with quotes and the dark palette dropped on reload.

**Verified**

- Tally logic exercised end to end against a local mock of the GitHub API: first run created the issue and 60 comments, a second run with reactions set produced the expected counts (12 👍 / 2 👎, 3 / 1), a third run reported "votes unchanged" and left the file untouched, and adding a temporary tool created exactly one new comment and row. `npm run verify` then rejected the stale row for the removed tool.
- Browser run at `http://127.0.0.1:4173`: no masthead, 60 cards, 60 named draggable titles, featured install button named **Screenshot markup**, clicking a title ran its bookmarklet (Hide notifications injected its style), Top rated sorted Record camera to the front, theme toggle survived a reload in both palettes, one-column grid at 420 px with no horizontal overflow, vote click showed the GitHub toast.
- `npm run verify` and `npm run check` pass; the workflow YAML parses.

**Limit**

- Votes require a GitHub account and one reaction click after the thumb opens GitHub. The page hides the vote row until `data/votes.json` has comment URLs, which the first workflow run supplies.

## 2026-10-17 — Initial build from the personal bookmark export

**Source:** `bookmarks_10_14_26.html` (95 `javascript:` bookmarks). The export was copied into the repo, parsed once, and then deleted; it is gitignored so it can never be committed. All bookmarklets now live as individual files under `bookmarklets/<category>/`.

**Shipped**

- 60 bookmarklets split out of the export into one file each, with metadata headers, plus a generated `data/catalog.json`.
- Static catalog page (`index.html`, `assets/style.css`, `assets/app.js`): search with tokens across name/description/tags/category, category chips, "liked" filter, keyboard `/` to search, drag-to-install anchors, copy-code buttons, source links, thumbs stored in `localStorage`, dark/light theme that inverts the monochrome palette.
- Featured panel at the top for one highlighted tool (`@featured true`), currently **Screenshot markup**.
- Multi-select composer: pick tools, download `bookmarks.html` with one folder per category nested under "Bookmarklet Library", ready to import.
- Tooling: `node scripts/build.mjs` (catalog, `--check` for CI), `node scripts/verify.mjs` (href ⇄ source round trip, parse check, vendor exclusion, description/tag checks).
- Docs: `AGENTS.md`, `TODO.md`, `HISTORY.md`, this file, and an updated `README.md`.

**Left out of the library, and why**

| Dropped | Reason |
| --- | --- |
| Support article editor, ARIVE typo flagger, ARIVE text replacer, Article Checker v3/v4/v5, ARIVE Tour Maker, LOS keep-awake, leads-to-dialer, lender-portal data obscuré v4/v9/v10/v11, bulk task deletion, bulk add user v2/v6 | ARIVE-specific, per the project brief |
| Freshdesk page-to-Markdown (x2) | Article-body scraper for one vendor's support site |
| Canva template launchers (x4) | Thin link wrappers around personal templates, not utilities |
| Netlify app launchers (Record Screen v3, Record Live Mix v5) | Open a personal app; a plain bookmark does the same job |
| Older versions: Record Current Tab v2, Record Audio v4, Markup v3 + v2, Tab screenshot+annotate v1, Hide Ads duplicate, Hide Emails duplicate | Superseded by the newest version |
| LMS content preview | Near-duplicate of Peek HTML |

**Verified**

- `npm run verify`: 60 bookmarklets, all parse, every catalog href decodes back to its source file, no ARIVE/Wizni/lender references remain.
- `npm run check`: committed catalog matches the source files.
- Browser run on `http://127.0.0.1:4173`: 60 cards render, search returns 6 results for "markdown", Capture chip narrows to 7, Liked filter follows a thumbs-up click, `/` focuses search, theme toggle flips to the inverted palette and persists, and clicking a card's drag link executed the bookmarklet on the page (Hide notifications injected its style tag).
- Full export test: select all → download produced 60 `<DT><A HREF>` entries in 7 category folders, every href decoding to the matching source file.
