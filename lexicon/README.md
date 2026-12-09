# Lexicon

A browser edition of two classical Greek lexica:

- **Liddell–Scott–Jones, _A Greek–English Lexicon_, 9th edition (1940), with the 1968 supplement** — the full scholarly dictionary, 116,501 entries, for depth and for the history of a word's use.
- **Liddell & Scott, _An Intermediate Greek–English Lexicon_ (1889), "Middle Liddell"** — 36,490 entries, the shorter account a reader usually wants first.
- **Abbott-Smith, _A Manual Greek Lexicon of the New Testament_ (1922)** — 5,896 entries, the lexicon a reader of the New Testament wants, with the New Testament references beside each sense.

The page reads all three from data files beside it, quotes the first sense of each under a headword, and switches between them for the same headword. The Ancient Greek lookup bookmarklet frames the page with the selected word.

## Where the text comes from

- Both texts are the Perseus Digital Library's digitisation. The LSJ is published by [PerseusDL/lexica](https://github.com/PerseusDL/lexica) under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); Middle Liddell is Perseus text `1999.04.0058`, published by [blinskey/middle-liddell](https://github.com/blinskey/middle-liddell) under [CC BY-SA 3.0 US](https://creativecommons.org/licenses/by-sa/3.0/us/). Perseus asks that reuse credit the library in a bibliographic form with a link and identify the source repository: both are in the page's colophon.
- The LSJ XML used here is [Giuseppe Celano's Unicode conversion](https://github.com/gcelano/LSJ_GreekUnicode) of the Perseus files. Middle Liddell is kept in Perseus's Beta Code, and the build converts it: `lo/gos` → `λόγος`, `o(` → `ὁ` (the parenthesis is the rough breathing, not the smooth one). Only text marked `lang="greek"` is converted, because the Latin glosses in the same entry (`oratio`, `ratio`) would otherwise turn into nonsense.
- Both lexica themselves are public domain; the electronic editions carry the Perseus licences. The derived files under `data/` are offered under the same licences as their sources.
- Abbott-Smith is the [translatable-exegetical-tools TEI edition](https://github.com/translatable-exegetical-tools/Abbott-Smith) of the 1922 Scribner text, in the public domain. Its Greek is already Unicode, and its senses carry the meanings in `<gloss>` beside the New Testament references, so the build keeps both. The entry id also holds the Strong’s number (`λόγος|G3056`); the headword is what is stored. Perseus’s Autenrieth (Homeric) lexicon is not included: its file states no licence, and this page ships only texts whose reuse is clear.

## What the data is, and is not

The build keeps each entry whole: the headword, its article or gender, its part of speech, the lead note, every sense at its own depth, the Greek quotations and the references that support them. Removing the quotations was tried and rejected — the LSJ's punctuation hangs on them, so a sense read `account of money handled,;` with the evidence gone. Middle Liddell's senses are numbered by the `level` attribute it prints, so its (A)/(B) divisions and their roman numerals keep their shape.

What the data does **not** carry is a link on each individual reference. There are 551,331 of them in the LSJ; the URNs alone were most of the file size, and the Perseus entry link on every page opens the same entry with each citation hyperlinked.

Each of those links opens in a new tab and carries the same small arrow, so the frame keeps the entry that is being read. Otherwise, each entry carries the links a scholar would open next: its own entry at Perseus (the LSJ by Perseus id, Middle Liddell by Beta Code key), the Perseus Word Study Tool for an inflected form, [Logeion](https://logeion.uchicago.edu/) (which adds Autenrieth for Homer, Abbott-Smith for the New Testament and Bailly), [lsj.gr](https://lsj.gr/) and a Scaife corpus search. The page prints the bibliographic citation for the entry it is showing, naming the lexicon actually being read.

The page explains how to read an entry: Roman numerals are the main sense divisions, arabic numerals and letters the finer ones, indentation follows that order, and the small grammatical abbreviations are listed in a legend.

## A sentence, read word by word

Selecting a whole sentence gives a reading, not a translation. The bookmarklet sends the sentence as `?phrase=…`; the page keeps its words in order with their punctuation, looks each word up in both lexica, and prints one row per word: the headword it found, the number of senses, and the first sense as a short excerpt. A click on a headword opens its full entry.

A word in the accusative or the aorist is usually not a headword, so a miss falls back to **a guess**: the page trims the ending and keeps headwords that start with what is left (`λόγου` reaches `λόγος`, `ἔλεξα` is out of reach). A guessed row is marked **guessed form** and prints the guessed headword’s first sense under **If this is μῆνις:**, because a beginner needs a meaning and the label keeps it honest — Πηληϊάδεω reaches πήληξ, which is wrong. Every row ends with the Perseus word study tool, which parses the form, and Logeion; a row with no headword in any lexicon says so and keeps those links. The passage header adds the Scaife corpus search and a **Google Translate** link, which the page calls machine translation and never the meaning of the passage. A selection longer than 40 words is read to the fortieth and says so.

## Try it on a sample page

`lexicon/test.html` is a page of real text — Iliad 1.1–5, Plato's *Apology* 38a, John 1.1 and six single words — to select from and run the bookmarklet on. The tool's detail view links it as **Test page**, through the `@demo` line in `bookmarklets/text/greek-word-lookup.js`. The page is `noindex`, holds no copy of the lexicon, and is there only because a bookmarklet needs something to read.

## Data files

```
data/meta.json               counts, lexica (name, citation, licence, data path), source
data/index/<letter>.json     [[lemma, homograph, perseus id, article], …] for one letter
data/e/<prefix>.json         LSJ entries whose headword starts with that prefix
data/ml/index/<letter>.json  the same index for Middle Liddell
data/ml/e/<prefix>.json      Middle Liddell entries
data/as/index/<letter>.json  the same index for Abbott-Smith
data/as/e/<prefix>.json      Abbott-Smith entries
```

`<letter>` is one Latin letter from the table in the build script (α a, β b, γ g, δ d, ε e, ζ z, η h, θ q, ι i, κ k, λ l, μ m, ν n, ξ c, ο o, π p, ρ r, σ s, τ t, υ u, φ f, χ x, ψ y, ω w). `<prefix>` is the same table applied to the first two letters of the folded headword (`λόγος` → `lo`, `ἄνθρωπος` → `an`); a one-letter headword uses one letter (`a.json`). Anything that does not start with a Greek letter is in `other.json`.

The page and the builder must agree on that prefix. `tests/lexicon.test.mjs` samples every letter's index and asserts the chunk file exists, which is what catches a change to the folding rule on one side only.

An entry looks like this:

```json
{
  "l": "λόγος", "h": 1, "id": "n63772", "g": "ὁ",
  "t": "λόγος, ὁ, verbal noun of λέγω (B) …",
  "s": [
    { "lv": 1, "n": "I", "t": "computation, reckoning (cf. λέγω (B) II)." },
    { "lv": 2, "n": "1", "t": "account of money handled, σανίδες … IG 12.374.191; … Hdt. 3.142 …" }
  ]
}
```

`lv` is the sense depth, `n` the number the lexicon prints, `g` the article or gender, `p` the part of speech, `d` a dialect label, `e` an etymology. Middle Liddell's entries use the same keys; its article and headword arrive in `t` ("λόγος, ὁ") because that is how Perseus stores them.

The page fetches a lexicon's letter index to see whether it has a headword at all, so a source that lacks the word is offered disabled rather than silently dropped, and a word the requested source lacks is answered from the other one.

## Rebuilding

The source XML is not committed: the LSJ is about 228 MB in 27 files, Middle Liddell one 23 MB file. Download the LSJ files from `https://github.com/gcelano/LSJ_GreekUnicode` (`grc.lsj.perseus-eng1.xml` … `eng27.xml`) and Middle Liddell's `Perseus_text_1999.04.0058.xml` from `https://github.com/blinskey/middle-liddell`, then:

```sh
node --max-old-space-size=4096 scripts/build-lexicon.mjs --source=/path/to/the/lsj/xml --ml=/path/to/Perseus_text_1999.04.0058.xml
```

That writes `data/` (41 MB of LSJ entries and 4 MB of indexes) and `data/ml/` (9 MB of entries and 1 MB of indexes), then `meta.json`. Leaving out `--ml` leaves the existing Middle Liddell files as they are. The script is deterministic apart from `meta.json`'s build date.

## Licence and attribution

> Text provided by the Perseus Digital Library, with funding from the National Endowment for the Humanities. Original version available at <https://www.perseus.tufts.edu/>. LSJ Unicode text from Giuseppe Celano's conversion of the Perseus edition, reused under CC BY-SA 4.0. Middle Liddell text from Perseus (`1999.04.0058`), reused under CC BY-SA 3.0 US.
