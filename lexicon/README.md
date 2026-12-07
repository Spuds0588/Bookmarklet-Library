# Lexicon

A browser edition of **Liddell–Scott–Jones, _A Greek–English Lexicon_, 9th edition (1940), with the 1968 supplement** — the standard scholarly dictionary of ancient Greek. The page reads the whole lexicon from data files beside it; the Ancient Greek lookup bookmarklet frames it with the selected word.

## Where the text comes from

- The text is the Perseus Digital Library's digitisation, published by [PerseusDL/lexica](https://github.com/PerseusDL/lexica) under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Perseus asks that reuse credit the library in a bibliographic form with a link and identify the source repository: both are in the page's colophon.
- The XML used here is [Giuseppe Celano's Unicode conversion](https://github.com/gcelano/LSJ_GreekUnicode) of the Perseus files (the originals are in Beta Code).
- The LSJ itself is public domain; the electronic edition carries the Perseus licence. The derived files under `data/` are offered under the same CC BY-SA 4.0.

## What the data is, and is not

The build keeps each entry whole: the headword, its article or gender, its part of speech, the lead note, every sense at its own depth, the Greek quotations and the references that support them. Removing the quotations was tried and rejected — the LSJ's punctuation hangs on them, so a sense read `account of money handled,;` with the evidence gone.

What the data does **not** carry is a link on each individual reference. There are 551,331 of them; the URNs alone were most of the file size, and the Perseus entry link on every page opens the same entry with each citation hyperlinked. The page prints the bibliographic citation for the entry, and every entry links to Logeion (LSJ, Middle Liddell and the other classical lexica) and lsj.gr.

The page explains how to read an entry: Roman numerals are the main sense divisions, arabic numerals and letters the finer ones, indentation follows that order, and the small grammatical abbreviations are listed in a legend.

## Data files

```
data/meta.json            counts, letters, source and licence for the colophon
data/index/<letter>.json  [[lemma, homograph, perseus id, article], …] for one letter
data/e/<prefix>.json      full entries whose headword starts with that prefix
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

`lv` is the sense depth, `n` the number the LSJ prints, `g` the article or gender, `p` the part of speech, `d` a dialect label, `e` an etymology.

## Rebuilding

The source XML is about 228 MB and is not committed. Download the 27 files from
`https://github.com/gcelano/LSJ_GreekUnicode` (`grc.lsj.perseus-eng1.xml` … `eng27.xml`), then:

```sh
node scripts/build-lexicon.mjs --source=/path/to/the/xml
```

That writes `data/` (about 41 MB of entries and 4 MB of indexes) and `meta.json`. The script is deterministic apart from `meta.json`'s build date, which the page prints.

## Licence and attribution

> Text provided by the Perseus Digital Library, with funding from the National Endowment for the Humanities. Original version available at <https://www.perseus.tufts.edu/>. Unicode text from Giuseppe Celano's conversion of the Perseus edition. Reused under CC BY-SA 4.0.
