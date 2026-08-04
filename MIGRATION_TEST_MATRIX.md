# MV3 Migration — Manual Site Test Matrix

Companion to [MIGRATION.md](MIGRATION.md). This extension has no automated test
suite, so per-site correctness after the migration can only be confirmed by
manually loading the unpacked extension and running it against a live page for
each site adjuster.

Site list is the 76 unique `prefselector` values in
`fullSource/BibItNowChrome/nameResources/urlSpecificAdjusterList.json` (the
canonical URL→adjuster mapping — extracted by recursively walking the whole JSON
structure, since `prefselector`/`preformatter` pairs are nested inconsistently across
entries, e.g. under `top` for country variants, under `path` for URL-path-dependent
cases), matching 1:1 against the 76 files in `extractors/prefselectors/`, as of
2026-08-04. If that JSON file changes, regenerate this list rather than hand-editing it
out of sync -- but see this script's own module docstring first: regeneration does
NOT preserve manually-filled-in test results.

**Dynamic download** marks the 72 sites that also have a matching file in
`background/preformatters/` — these exercise the citation-download retry path
(`background_interaction.js`'s `validateCitationDownload()`, checklist item 18) in
addition to plain extraction, so are higher-value/higher-risk to check than the
4 extraction-only sites (`agris`, `amazon`, `bbc`, `seattletimes`).

## How to test a row

1. Load the unpacked extension (post-migration state) in Chrome.
2. Visit a representative URL matched by that site's `scheme`/`top` entry in
   `urlSpecificAdjusterList.json` — the **Site hint** column is a rough, 
   auto-extracted starting point (a fragment of the matching regex), not a
   guaranteed working URL; some are blank where the JSON's nesting made this hard
   to extract automatically (e.g. `springer`, `wiley`, `pubmed`, `oreilly` — these
   are well-known enough domains to find manually).
3. Trigger the popup (Alt+C) and confirm the extracted bibliographic fields look
   correct. For **Dynamic download** = yes rows, also confirm the citation-download
   attempt succeeds (or fails gracefully with the expected permission-prompt UI, per
   the Nature/Springer case already verified in `MIGRATION.md`).
4. Update the row below: status, date, URL tested, and any notes — especially for
   any failure, since that's exactly what this matrix exists to catch.

Status legend: ⬜ untested · ✅ pass · ❌ fail (see Notes) · ⚠️ partial/unclear (see Notes)

| Site (prefselector) | Site hint | Dynamic download | Status | Date | URL tested | Notes |
|---|---|---|---|---|---|---|
| aachen | publications.rwth-aachen | yes | ⬜ |  |  |  |
| aap | aappublications | yes | ⬜ |  |  |  |
| acm | dl.acm | yes | ⬜ |  |  |  |
| acs | pubs.acs | yes | ⬜ |  |  |  |
| agris | agris.fao | no | ⬜ |  |  |  |
| aip | aip.scitation | yes | ⬜ |  |  |  |
| ajas | ajas | yes | ⬜ |  |  |  |
| amazon | amazon | no | ⬜ |  |  |  |
| annualreviews | annualreviews | yes | ⬜ |  |  |  |
| aps | journals.aps | yes | ⬜ |  |  |  |
| arxiv | arxiv | yes | ⬜ |  |  |  |
| ascopubs | ascopubs | yes | ⬜ |  |  |  |
| bbc | bbc | no | ⬜ |  |  |  |
| bioone | bioone | yes | ⬜ |  |  |  |
| biorxiv | biorxiv | yes | ⬜ |  |  |  |
| bmj | bmj | yes | ⬜ |  |  |  |
| bookdepository | bookdepository | yes | ⬜ |  |  |  |
| cpl | research.chalmers | yes | ⬜ |  |  |  |
| csh | [.]*.cshlp | yes | ⬜ |  |  |  |
| darwiniana | ojs.darwin.edu | yes | ⬜ |  |  |  |
| degruyter | degruyter | yes | ⬜ |  |  |  |
| elsevier-book | elsevier | yes | ⬜ |  |  |  |
| genialokal | genialokal | yes | ⬜ |  |  |  |
| github | github | yes | ✅ | 2026-08-04 | https://github.com/episanty/RB-SFA | Basic extraction verified end-to-end (first successful post-migration extraction). |
| goodreads | goodreads | yes | ⬜ |  |  |  |
| google-book | books.google | yes | ⬜ |  |  |  |
| heise | heise | yes | ⬜ |  |  |  |
| hindawi | hindawi | yes | ⬜ |  |  |  |
| ieee | ieeexplore.ieee | yes | ⬜ |  |  |  |
| ingentaconnect | ingentaconnect | yes | ⬜ |  |  |  |
| iop | iopscience.iop | yes | ⬜ |  |  |  |
| jeulan | journalofeuropeanlandscapes | yes | ⬜ |  |  |  |
| jps | jps | yes | ⬜ |  |  |  |
| jstor | jstor | yes | ⬜ |  |  |  |
| liebert | liebertpub | yes | ⬜ |  |  |  |
| lww | journals.lww | yes | ⬜ |  |  |  |
| mdpi | mdpi | yes | ⬜ |  |  |  |
| nature | nature | yes | ✅ | 2026-08-04 | https://www.nature.com/articles/s41566-024-01499-8 | Basic extraction verified; dynamic-download retry path (item 18) also verified both branches (CORS-blocked before permission, successful after). |
| ncbi-book | books | yes | ⬜ |  |  |  |
| nejm | nejm | yes | ⬜ |  |  |  |
| nytimes | nytimes | yes | ⬜ |  |  |  |
| oreilly | *(see note above)* | yes | ⬜ |  |  |  |
| osa | osapublishing | yes | ⬜ |  |  |  |
| oup | global.oup | yes | ⬜ |  |  |  |
| oup-journals | academic.oup | yes | ⬜ |  |  |  |
| oxford-archive | ora.ox.ac | yes | ⬜ |  |  |  |
| pmc | pmc | yes | ⬜ |  |  |  |
| pnas | pnas | yes | ⬜ |  |  |  |
| princeton | press.princeton | yes | ⬜ |  |  |  |
| proquest | search.proquest | yes | ⬜ |  |  |  |
| pubmed | *(see note above)* | yes | ⬜ |  |  |  |
| researchgate | researchgate | yes | ⬜ |  |  |  |
| royalsoc | royalsocietypublishing | yes | ⬜ |  |  |  |
| rsc | pubs.rsc | yes | ⬜ |  |  |  |
| sagepub | [.]+.sagepub | yes | ⬜ |  |  |  |
| science | science | yes | ⬜ |  |  |  |
| sciencedirect | science/article | yes | ⬜ |  |  |  |
| sciencedirect-book | science/book | yes | ⬜ |  |  |  |
| scipost | scipost | yes | ⬜ |  |  |  |
| scopus | scopus | yes | ⬜ |  |  |  |
| seattletimes | seattletimes | no | ⬜ |  |  |  |
| spie | spiedigitallibrary | yes | ⬜ |  |  |  |
| springer | *(see note above)* | yes | ⬜ |  |  |  |
| springer-book | *(see note above)* | yes | ⬜ |  |  |  |
| springer-link-book | *(see note above)* | yes | ⬜ |  |  |  |
| tagesschau | tagesschau | yes | ⬜ |  |  |  |
| taylorandfrancis | tandfonline | yes | ⬜ |  |  |  |
| washingtonpost | washingtonpost | yes | ⬜ |  |  |  |
| webofscience | webofknowledge | yes | ⬜ |  |  |  |
| wiki | [.]*.wikipedia | yes | ⬜ |  |  |  |
| wiley | *(see note above)* | yes | ⬜ |  |  |  |
| wiley-book | book | yes | ⬜ |  |  |  |
| wiley-shop | wiley | yes | ⬜ |  |  |  |
| worldscientific | doi | yes | ⬜ |  |  |  |
| worldscientific-book | worldscibooks | yes | ⬜ |  |  |  |
| youtube | youtube | yes | ⬜ |  |  |  |

<!-- 2/76 tested as of 2026-08-04 -->
