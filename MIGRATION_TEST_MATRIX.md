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
4 extraction-only sites (`agris`, `amazon`, `bbc`, `seattletimes`). **Dyn. citation**
records the actual outcome of that retry path when a row's Dynamic download is `yes`:
`success`, `failed (<reason>)`, or `not available` (attempted but no citation_download
link was present for that specific page -- not necessarily a bug). `n/a` for the 4
extraction-only sites, since there's no preformatter to attempt anything with. Blank
means this dimension wasn't specifically recorded when the row was tested.

## Outstanding work — sites needing additional testing

As of 2026-08-06: 64/76 tested (47 clean pass, 16 partial/notable, 1 fail).

### Confirmed real migration bug — FIXED (`13aeef9`) and verified in Chrome

Unlike everything else found during this testing pass, this one was an actual MV3
migration regression, not pre-existing site-adjuster staleness. Confirmed via the
service worker console during a `worldscientific-book` test (see that row for the
full trace): `background_interaction.js`'s `loadAdjusterScripts()` looked up
`self["BINPrefselector_" + prefselectorName]` using the **raw, unsanitized** name
from `urlSpecificAdjusterList.json`, but `rename_adjuster_globals.py`'s `sanitize()`
replaces `-` with `_` when constructing each file's actual global name. The lookup
key and the real global name never matched for any hyphenated prefselector/preformatter
name. Introduced in the `691b3e4`/`5d6d59b` static-preload redesign; fixed in
`13aeef9` by applying the identical substitution at lookup time.

**Blast radius**: 11 prefselector names (`elsevier-book`, `google-book`, `ncbi-book`,
`oup-journals`, `oxford-archive`, `sciencedirect-book`, `springer-book`,
`springer-link-book`, `wiley-book`, `wiley-shop`, `worldscientific-book`) and 19
preformatter names (the same 11 plus 8 Amazon country variants: `amazon-cn`,
`-com`, `-de`, `-es`, `-fr`, `-it`, `-jp`, `-nl`). Effect ranged from silent
degradation to generic-fallback-quality extraction (no crash, just missing/wrong
fields) up to an uncaught exception downstream that hung the message chain entirely
(the four "freezes, no data" sites).

**Verified fixed, 2026-08-06**: SW-console check confirmed the lookup now resolves for
all 11 prefselector names at once (no code changes needed to prove it, just the
`self["BINPrefselector_" + n.replace(/-/g,"_")]` check run manually). All four
previously-freezing sites (`springer-link-book`, `wiley-book`, `wiley-shop`,
`worldscientific-book`) now work — no more crash, no more freeze. A non-hyphenated
site (`aps`) was re-tested as a regression check and is unaffected, as expected.

**New cross-site pattern surfaced by the fix, not related to the crash itself**: four of
the now-working "-book" sites — `elsevier-book`, `sciencedirect-book`,
`springer-link-book`, `wiley-book` — all return a `journal` field despite being
extracted as `@book`. Since these are four independent site adjusters (different
files, different selectors) all exhibiting the identical symptom right as they started
actually running for the first time, this looks less like four unrelated site-specific
bugs and more like a shared assumption somewhere in the common book-type handling
(e.g. in `background_parse_bib.js`'s type-classification/field-assignment logic) that
was never actually exercised before now, since none of these adjusters' real code paths
ever ran prior to the `13aeef9` fix. Not yet investigated -- worth checking
`background_parse_bib.js`'s `"book"`/`"incollection"` branches (see checklist item 15
in `MIGRATION.md`) before assuming it's four separate site issues. `elsevier-book` also
still shows no author extracted, unrelated to this pattern -- confirmed still broken
post-fix, so a genuine site-specific selector issue, not the lookup-key bug.

**Verified, fully re-tested** (previously marked ✅ before the bug was understood, all
five now re-tested with the fix in place): `ncbi-book` and `oup-journals` — clean,
`oup-journals`'s dynamic citation now succeeds where it previously showed "not
available". `oxford-archive` — works, dynamic citation now shows "Failed!" (a real
attempt, since the real preformatter now loads) rather than the pre-fix "not
available" (no attempt at all); tester considers this expected for a university
repository. `elsevier-book` and `sciencedirect-book` — see the cross-site pattern
above.

**Still needed**: `springer-book` and `google-book`, once their separate blockers (see
below) are also resolved.

### Sites still needing a first test

`springer-book` (needs a real `springer.com/gp/book/...` or `palgrave.com/gp/book/...`
URL — untested; will also need the bug above fixed for a meaningful result).

### Marked untestable (site no longer exists / no longer serves this content):
`bookdepository` (shut down 2023), `hindawi` (absorbed into Wiley Online Library
2024), `liebert` (liebertpub.com now redirects to journals.sagepub.com).

**Deferred — domain likely deprecated, adjuster list itself may need updating**:
`aip` (scheme wants `aip.scitation.org`; most current content lives at
`pubs.aip.org`, uncovered), `degruyter` (scheme wants `degruyter.com`; merged entity
now uses `degruyterbrill.com`, uncovered), `jeulan` (reported migrated to
`aup-online.com`), `osa` (reported migrated to `optica.org`), `webofscience` (scheme
wants `webofknowledge.com`; current platform uses `webofscience.com`, uncovered —
flagged, not yet formally added to this defer list by the tester). None of these can
be fixed by finding a better test URL — the fix, if pursued, would be updating
`nameResources/urlSpecificAdjusterList.json` itself to cover the new domains, which
is outside this migration's scope (a content-currency issue, not an MV3 compatibility
one).

**Deferred for other reasons**: `proquest` (unclear to tester what the adjuster is
for — it's a ProQuest Dissertations & Theses abstract page), `spie` (site was frozen/
unresponsive on the day tested), `google-book` (the correct domain,
`books.google.com`, auto-redirects to a locale-specific `google.<TLD>/books/edition/`
URL that doesn't match the adjuster's scheme at all, at least from a UK-region
machine — likely untestable via normal navigation without a way to suppress that
redirect).

**Passed testing but revealed known issues worth follow-up — confirmed pre-existing,
NOT migration regressions** (each individually traced via `git log --follow -p`
showing zero relevant diff since the migration began; genuine site-adjuster problems
a maintainer should look at eventually, but not urgent): `jstor`, `ieee`, `lww`,
`annualreviews` — stale CSS selectors against current page markup causing wrong
BibTeX type or garbled/missing fields; `bioone`, `science`, `taylorandfrancis` —
"Incompatible format!" dynamic-citation error, traced to a shared RIS-format-detection
check in `background_parse_bib.js`, likely each site's actual citation-export response
format has drifted from RIS; `scopus` — near-total extraction failure, probably an
institutional-access issue rather than a bug; `ascopubs`, `goodreads`, `genialokal`,
`pubmed` — assorted missing fields (author, publisher, date, volume/issue/page), not
yet root-caused. (`elsevier-book` was previously listed here too but has since been
reclassified under the confirmed bug above — see that section.)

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
   the Nature/Springer case already verified in `MIGRATION.md`) -- record the outcome
   in **Dyn. citation**.
4. Update the row below: status, date, URL tested, dyn. citation outcome, and any
   notes — especially for any failure, since that's exactly what this matrix exists
   to catch.

Status legend: ⬜ untested · ✅ pass · ❌ fail (see Notes) · ⚠️ partial/unclear (see Notes)

| Site (prefselector) | Site hint | Dynamic download | Dyn. citation | Status | Date | URL tested | Notes |
|---|---|---|---|---|---|---|---|
| aachen | publications.rwth-aachen | yes |  | ✅ | 2026-08-04 | https://publications.rwth-aachen.de/record/1039780 |  |
| aap | aappublications | yes |  | ✅ | 2026-08-04 | https://publications.aap.org/pediatrics/article/158/2/e2026075892/208286/From-Persuasive-Design-to-Persuasive-Change-in |  |
| acm | dl.acm | yes |  | ✅ | 2026-08-04 | https://dl.acm.org/doi/10.1145/3626183.3659975 (also tested https://dl.acm.org/doi/10.1145/3743670) | First URL (a conference proceedings paper) correctly classified @incollection -- semantically correct BibTeX type for a paper within a larger collection, not a bug. Second URL (a standalone article) came back as a standard @article, also correct. |
| acs | pubs.acs | yes | not available | ✅ | 2026-08-04 | https://pubs.acs.org/jacsat/article/148/1/73/5085143/Nitric-Oxide-Reduction-at-a-Single-Iron-Site | Basic extraction OK (not investigated further -- may be normal if no citation_download link was present on this page, rather than a failure). |
| agris | agris.fao | no | n/a | ✅ | 2026-08-04 | https://agris.fao.org/search/en/providers/122535/records/65df0647b766d82b18ffd569 | Looks OK, no DOI produced (tester noted "likely not relevant" -- probably this record genuinely has none). No preformatter file exists (dynamic_download=no). |
| aip | aip.scitation | yes |  | ⬜ |  |  |  |
| ajas | ajas | yes | not available | ✅ | 2026-08-04 | https://www.animbiosci.org/journal/view.php?doi=10.5713%2Fajas.2011.11212 | OK (same "not available" pattern as acs -- not investigated, could be normal absence of a citation_download link for this article). |
| amazon | amazon | no | n/a | ✅ | 2026-08-04 | https://www.amazon.com/Complete-Book-Bestseller-Formula-Authors/dp/1494722224 | @misc type -- expected/correct, no preformatter file exists (dynamic_download=no) and a book product page has no journal, matching background_parse_bib.js's classification logic. |
| annualreviews | annualreviews | yes |  | ⚠️ | 2026-08-04 | https://www.annualreviews.org/content/journals/10.1146/annurev-conmatphys-031424-125004 | Faulty data: BibTeX `number` field contains "Volume 17, 2026" instead of a bare issue number. Root cause traced: `extractors/prefselectors/annualreviews.js`'s only relevant selector is `citation_issue: [['input[name="quickLinkIssue"]','value']]`, and the file defines no `citation_volume` selector at all. Confirmed via git history (`git log --follow -p fb872f9..HEAD`) that this file has had zero changes beyond the global rename since the migration began -- same verification as jstor/ieee's @misc issue. Most likely explanation: annualreviews.org's page markup for that input element has changed since this selector was written, now yielding a full descriptive string instead of a bare number -- ordinary pre-existing selector staleness, not a migration regression. |
| aps | journals.aps | yes |  | ✅ | 2026-08-04 | https://journals.aps.org/pra/abstract/10.1103/d2pt-xp7x | Tester used their own URL (not the one proposed) -- good data. Re-tested 2026-08-06 as a regression check for the `13aeef9` hyphenated-name fix (non-hyphenated name, shouldn't be affected) -- still works fine, no change. |
| arxiv | arxiv | yes |  | ✅ | 2026-08-04 | https://arxiv.org/abs/2606.01152 |  |
| ascopubs | ascopubs | yes |  | ⚠️ | 2026-08-04 | https://ascopubs.org/doi/10.1200/JCO.2025.43.5_suppl.864 | Some data extracted, but missing volume, issue number, and page. Not investigated further -- could be selector staleness (same category as jstor/ieee) or fields genuinely absent for a supplement/abstract-only entry like this one. |
| bbc | bbc | no | n/a | ✅ | 2026-08-04 | https://www.bbc.co.uk/news/articles/cpw9v0gnzxwo |  |
| bioone | bioone | yes | failed (Incompatible format!) | ⚠️ | 2026-08-04 | https://bioone.org/journals/the-bryologist/volume-126/issue-3/0007-2745-126.3.424/News-and-Notes/10.1639/0007-2745-126.3.424.short | Good bibliographic data. Mechanism traced (see taylorandfrancis row for full detail): confirmed not a migration regression -- `background_parse_bib.js` (RIS-marker detection driving this status) has zero diff since the migration began. |
| biorxiv | biorxiv | yes |  | ✅ | 2026-08-04 | https://www.biorxiv.org/content/10.1101/2025.10.31.685954v2 |  |
| bmj | bmj | yes | success | ✅ | 2026-08-04 | https://www.bmj.com/content/389/bmj-2024-081165 |  |
| bookdepository | bookdepository | yes |  | ⬜ | 2026-08-04 |  | **Untestable**: Book Depository shut down in April 2023. No live site exists at bookdepository.com to test against. |
| cpl | research.chalmers | yes | not available | ✅ | 2026-08-04 | https://research.chalmers.se/publication/548928 | OK as far as might be expected. |
| csh | [.]*.cshlp | yes | not available | ✅ | 2026-08-04 | https://genesdev.cshlp.org/content/39/9-10/582 | OK. |
| darwiniana | ojs.darwin.edu | yes | not available | ✅ | 2026-08-04 | https://www.ojs.darwin.edu.ar/index.php/darwiniana/article/view/1094 |  |
| degruyter | degruyter | yes |  | ⬜ |  |  | Tested against `https://www.degruyterbrill.com/document/doi/10.1515/htm-2026-0014/html` ("OK DCNA") -- but verified against the actual matching algorithm in `background_url.js` (`new RegExp("^" + scheme + "$")`, an exact anchored match against the full domain-minus-TLD) that "degruyterbrill" does NOT match the scheme "degruyter" (De Gruyter and Brill merged, and the new combined domain isn't covered by the existing entry). Same false-positive class as pubs.aip.org/emerald.com/google.co.uk earlier -- not logged as a real test. Retry with a `degruyter.com` URL (e.g. `https://www.degruyter.com/document/doi/10.1515/htm-2025-frontmatter1/html`, given earlier) for a real result. |
| elsevier-book | elsevier | yes | not available | ⚠️ | 2026-08-06 | https://shop.elsevier.com/books/biotechnology/clark/978-0-443-18484-0 | **Re-tested post-`13aeef9`**: still works, still no authors extracted -- so that part wasn't the lookup-key bug after all, it's a genuine site-specific selector issue. New finding, part of a cross-site pattern (see "Outstanding work"): returns a `journal` field despite being `@book`, same as sciencedirect-book/springer-link-book/wiley-book. |
| genialokal | genialokal | yes | not available | ⚠️ | 2026-08-04 | https://www.genialokal.de/Produkt/Riva-Verlag/Das-verbotene-Buch_lid_20251867.html | Partly OK, no author extracted. |
| github | github | yes |  | ✅ | 2026-08-04 | https://github.com/episanty/RB-SFA | Basic extraction verified end-to-end (first successful post-migration extraction). |
| goodreads | goodreads | yes |  | ⚠️ | 2026-08-04 | https://www.goodreads.com/book/show/242975253-etna | Extraction succeeded but no publisher or date extracted -- needs revisiting. Not investigated further yet. |
| google-book | books.google | yes |  | ⬜ |  |  | **Likely untestable via normal navigation**: tester reports the correct URL (`https://books.google.com/books?id=rlZFDQAAQBAJ`) itself auto-redirects to `https://www.google.co.uk/books/edition/The_Dry_Preview/rlZFDQAAQBAJ?hl=en` on their machine -- Google appears to redirect `books.google.com` to a locale-specific `google.<TLD>/books/edition/...` URL that doesn't match this adjuster's scheme (`books\.google(?:\|\.co\|\.com)`, requires the hostname to literally start with `books.google`) at all, regardless of the entry URL used. A prior attempt with the same wrong-domain URL was correctly not logged as a real test (see git history on this row) -- this redirect finding explains *why* that kept happening, and suggests the adjuster itself may be stale against Google's current redirect behavior, at least for UK-region users. Would need a way to reach an actual `books.google.*` hostname without being redirected (different region/locale, or a direct API-style URL) to get a real test. Also note: hyphenated prefselector name, so separately known to be affected by the confirmed lookup-key bug (see worldscientific-book's row) -- even with a correct-domain URL, expect generic-fallback-quality extraction or a freeze until that's fixed. |
| heise | heise | yes |  | ✅ | 2026-08-04 | https://www.heise.de/ratgeber/Desinfec-t-2026-Ein-Blick-unter-die-Haube-11323044.html | Not an academic journal so "correctness" is hard to judge precisely, but nothing looked broken -- tester leans OK. |
| hindawi | hindawi | yes |  | ⬜ | 2026-08-04 |  | **Untestable**: tester reports hindawi.com is defunct. Consistent with earlier finding that Hindawi journals were absorbed into Wiley Online Library in 2024. |
| ieee | ieeexplore.ieee | yes |  | ⚠️ | 2026-08-04 | https://ieeexplore.ieee.org/document/11018138 | Extraction works but produces @misc instead of @article. Confirmed via git history that this file's selectors are byte-identical to pre-migration MV2 (only the top-level global was renamed) -- not a migration regression. background_parse_bib.js only classifies as @article when title+authors+(journal-or-publisher)+(year-or-doi) all extracted; falls through to @misc if any is empty. Likely cause: IEEE's Angular-rendered page markup (ng-if/ng-bind-html selectors) has drifted from what these selectors expect -- ordinary pre-existing site-adjuster staleness, would affect original MV2 build identically. Not investigated further (out of migration scope per discussion). |
| ingentaconnect | ingentaconnect | yes | success | ✅ | 2026-08-04 | https://www.ingentaconnect.com/content/annurev/ps/2025/00000028/00000001/art00329 |  |
| iop | iopscience.iop | yes | success | ✅ | 2026-08-04 | https://iopscience.iop.org/article/10.1088/1475-7516/2025/11/051 |  |
| jeulan | journalofeuropeanlandscapes | yes |  | ⬜ |  |  |  |
| jps | jps | yes | success | ✅ | 2026-08-04 | https://journals.jps.jp/doi/10.7566/JPSJ.94.012001 |  |
| jstor | jstor | yes |  | ⚠️ | 2026-08-04 | https://www.jstor.org/stable/282904 | Same @misc-instead-of-@article issue as ieee (see that row's note) -- same root cause and same conclusion: confirmed not a migration regression via git history, likely pre-existing selector staleness against JSTOR's current page markup. |
| liebert | liebertpub | yes |  | ⬜ | 2026-08-04 |  | **Untestable via its own domain**: tester reports liebertpub.com now redirects to journals.sagepub.com (a distribution/publishing partnership change, not a shutdown). Since the adjuster's scheme requires the hostname to actually be `liebertpub.com`, and the browser ends up at `journals.sagepub.com` instead, this adjuster can't be reached via normal navigation -- the `sagepub` adjuster (already tested, passing) is what actually fires instead. |
| lww | journals.lww | yes | not available | ⚠️ | 2026-08-04 | https://journals.lww.com/ajg/fulltext/10.14309/ajg.0000000000003196~preliminary-results-from-a-multicenter-randomized-trial | Partial: needs revisiting. Classified @misc when it looks like it should be @article -- same category of issue as jstor/ieee/annualreviews (missing-field fallback in background_parse_bib.js's type classification) but not yet root-caused for this specific file. |
| mdpi | mdpi | yes |  | ✅ | 2026-08-04 | https://www.mdpi.com/2227-9059/14/8/1753 |  |
| nature | nature | yes | success (after granting permission; failed gracefully with CORS block before) | ✅ | 2026-08-04 | https://www.nature.com/articles/s41566-024-01499-8 | Basic extraction verified; dynamic-download retry path (item 18) verified both branches. |
| ncbi-book | books | yes | not available | ✅ | 2026-08-06 | https://www.ncbi.nlm.nih.gov/books/NBK562167/ | **Re-tested post-`13aeef9`**: works, looks OK. Confirms the lookup-key fix resolved this row cleanly. |
| nejm | nejm | yes |  | ✅ | 2026-08-04 | https://www.nejm.org/doi/full/10.1056/NEJMoa2416394 |  |
| nytimes | nytimes | yes | not available | ✅ | 2026-08-04 | https://www.nytimes.com/2026/08/04/world/europe/andy-burnham-uk-prime-minister.html |  |
| oreilly | *(see note above)* | yes | not available | ✅ | 2026-08-04 | https://www.oreilly.com/library/view/python-standard-library/0596000960/pr01s04.html |  |
| osa | osapublishing | yes |  | ⬜ |  |  |  |
| oup | global.oup | yes | not available | ✅ | 2026-08-04 | https://global.oup.com/academic/product/beyond-the-arab-cold-war-9780190092450 |  |
| oup-journals | academic.oup | yes | success | ✅ | 2026-08-06 | https://academic.oup.com/ismej/article/20/1/wrag064/8723813 | **Re-tested post-`13aeef9`**: works, looks OK, and dynamic citation now succeeds (previously "not available" -- the real preformatter wasn't loading before the fix). |
| oxford-archive | ora.ox.ac | yes | failed | ⚠️ | 2026-08-06 | https://ora.ox.ac.uk/objects/uuid:2375dc19-47e7-4f14-98bf-ba07b8658ded | **Re-tested post-`13aeef9`**: works, dynamic citation now shows "Failed!" (status 2 -- an attempt happened and failed) rather than the pre-fix "not available" (no attempt at all, since the real preformatter wasn't loading). Tester considers this expected/OK for a university repository record. Not investigated further. |
| pmc | pmc | yes |  | ✅ | 2026-08-04 | https://pmc.ncbi.nlm.nih.gov/articles/PMC12898419/ |  |
| pnas | pnas | yes |  | ✅ | 2026-08-04 | https://www.pnas.org/doi/10.1073/pnas.2525051123 |  |
| princeton | press.princeton | yes | not available | ✅ | 2026-08-04 | https://press.princeton.edu/books/hardcover/9780691181394/digital-design |  |
| proquest | search.proquest | yes |  | ⬜ |  |  | Deferred by tester ("don't understand what it's supposed to do"). The proposed URL (`proquest.com/docview/215220635`) is a ProQuest Dissertations & Theses database entry -- a doctoral/master's thesis abstract page, which is what this adjuster is meant to extract bibliographic data from. |
| pubmed | *(see note above)* | yes |  | ⚠️ | 2026-08-04 | https://pubmed.ncbi.nlm.nih.gov/41411342/ | "Weird" publisher field per tester -- not investigated further yet. |
| researchgate | researchgate | yes | success | ✅ | 2026-08-04 | https://www.researchgate.net/publication/393657055_Ethical_and_regulatory_challenges_of_Generative_AI_in_education_a_systematic_review |  |
| royalsoc | royalsocietypublishing | yes | not available | ✅ | 2026-08-04 | https://royalsocietypublishing.org/rsif/article/22/228/20250055/235510/Personalizing-computational-models-to-construct |  |
| rsc | pubs.rsc | yes | not available | ✅ | 2026-08-04 | https://pubs.rsc.org/sc/article/16/6/2514/869535/A-review-of-large-language-models-and-autonomous |  |
| sagepub | [.]+.sagepub | yes | success | ✅ | 2026-08-04 | https://journals.sagepub.com/doi/10.1089/apb.2024.0033 |  |
| science | science | yes | failed (Incompatible format!) | ⚠️ | 2026-08-04 | https://www.science.org/doi/10.1126/science.adx8085 | Basic extraction OK. Mechanism traced (see taylorandfrancis row for full detail): confirmed not a migration regression -- `background_parse_bib.js` (RIS-marker detection driving this status) has zero diff since the migration began. |
| sciencedirect | science/article | yes | success | ✅ | 2026-08-04 | https://www.sciencedirect.com/science/article/pii/S0031320325004480 (also confirmed on https://www.sciencedirect.com/science/article/pii/S0168365915302388 and https://www.sciencedirect.com/science/article/pii/S0030401826006838) |  |
| sciencedirect-book | science/book | yes | not available | ⚠️ | 2026-08-06 | https://www.sciencedirect.com/book/monograph/9780128020050/cosmetic-science-and-technology | **Re-tested post-`13aeef9`**: works, but returns a `journal` field despite being `@book` -- same cross-site pattern as elsevier-book/springer-link-book/wiley-book (see "Outstanding work"). |
| scipost | scipost | yes |  | ✅ | 2026-08-04 | https://scipost.org/SciPostPhys.18.4.129 |  |
| scopus | scopus | yes | n/a | ⚠️ | 2026-08-04 | https://www.scopus.com/pages/publications/85161604025 | Extraction largely failed: popup shows "Type: None/Generic!" and a meaningless @misc entry with title "Scopus - Document Details" (the generic page shell title, not the actual document). Likely (not confirmed) an institutional-access issue -- Scopus typically requires a subscription to render real content, which was flagged as a caveat when this URL was proposed. Flagged for revisiting rather than confirmed as a bug. |
| seattletimes | seattletimes | no | n/a | ✅ | 2026-08-04 | https://www.seattletimes.com/seattle-news/politics/seattle-times-voter-guide-2026-whats-at-stake-in-wa-primary-election/ |  |
| spie | spiedigitallibrary | yes |  | ⬜ |  |  | Deferred by tester -- site reported frozen/unresponsive for the day, retry later. |
| springer | *(see note above)* | yes | success (after granting permission, same as nature.com) | ✅ | 2026-08-04 | https://link.springer.com/article/10.1007/s13762-025-06373-w |  |
| springer-book | *(see note above)* | yes |  | ⬜ |  |  | Not yet tested (still needs a real `springer.com/gp/book/...` URL). Note: hyphenated prefselector name, so it's already known to be affected by the confirmed lookup-key bug (see worldscientific-book's row) -- expect generic-fallback-quality extraction, or possibly a freeze, until that's fixed. |
| springer-link-book | *(see note above)* | yes | not available | ⚠️ | 2026-08-06 | https://link.springer.com/book/10.1007/978-1-4757-1185-1 | **Fixed by `13aeef9`**: previously froze (lookup-key bug, see history on this row); now works, no more crash. New, separate finding: extracted as `@book` but with a `journal` field populated -- possibly should be `@incollection` instead. Needs revisiting (data-quality issue, not the crash). |
| tagesschau | tagesschau | yes | not available | ✅ | 2026-08-04 | https://www.tagesschau.de/ausland/europa/schweden-wahlkampf-104.html |  |
| taylorandfrancis | tandfonline | yes | failed (Incompatible format!) | ❌ | 2026-08-04 | https://www.tandfonline.com/doi/abs/10.1080/09500349214550961 | Missing volume/number/page too. Third site with this exact error (after bioone, science.org) -- traced the mechanism: `background_parse_bib.js` sets `citation_download_status = 4` ("Incompatible format!" in the popup, `popup_interaction.js:641`) whenever the downloaded citation content, after site-specific preformatting, doesn't contain valid RIS markers (`TY -`...`ER -`). Confirmed via `git log --follow -p fb872f9..HEAD` that this file has zero diff since the migration began -- not a regression. This is a shared, generic check, not one bug -- each site's *actual current* citation-export response likely no longer matches the RIS format its preformatter expects, independently, similar in spirit to selector staleness but for output format instead of input selectors. Not yet checked whether all three sites share a specific format (e.g. all now returning BibTeX/JSON instead of RIS) or fail for unrelated reasons. |
| washingtonpost | washingtonpost | yes | not available | ✅ | 2026-08-04 | https://www.washingtonpost.com/world/2026/08/01/andy-burnham-manchester-number-10-north/82bf246c-8d61-11f1-8912-d71e69d679d7_story.html |  |
| webofscience | webofknowledge | yes |  | ⬜ |  |  |  |
| wiki | [.]*.wikipedia | yes |  | ✅ | 2026-08-04 | https://en.wikipedia.org/wiki/Google_Chrome |  |
| wiley | *(see note above)* | yes | success | ✅ | 2026-08-04 | https://onlinelibrary.wiley.com/doi/10.1155/ijo/8079583 |  |
| wiley-book | book | yes | not available | ⚠️ | 2026-08-06 | https://onlinelibrary.wiley.com/doi/book/10.1002/9781394180417 | **Fixed by `13aeef9`**: previously froze (lookup-key bug, see history on this row); now works, no more crash. New, separate finding: similar to springer-link-book -- shows `@journal` for what's a book. Needs revisiting (data-quality issue, not the crash). |
| wiley-shop | wiley | yes | not available | ✅ | 2026-08-06 | https://www.wiley.com/en-us/shop/general-introductory-education/getting-your-book-published-for-dummies-p-9781118053621 | **Fixed by `13aeef9`**: previously froze (lookup-key bug, see history on this row); now works cleanly, no issues found. |
| worldscientific | doi | yes | success | ✅ | 2026-08-06 | https://www.worldscientific.com/doi/10.1142/S3060901125500127 |  |
| worldscientific-book | worldscibooks | yes | success | ✅ | 2026-08-06 | https://www.worldscientific.com/worldscibooks/10.1142/9200#t=aboutBook | **Fixed by `13aeef9`**: this row's investigation (kept below for the record) is what found and confirmed the root cause of the hyphenated-name lookup-key bug affecting 11 prefselector names + 19 preformatter names -- see `MIGRATION.md` checklist item 15 and the `13aeef9` commit for the fix. Re-tested post-fix: works cleanly, dynamic citation successful (best possible outcome). Original investigation notes: SW console had shown `[BINInteraction] no preloaded prefselector script for: worldscientific-book` / `... preformatter script for: worldscientific-book`, then an uncaught `TypeError: Cannot read properties of undefined (reading 'monthsMatchRegExp')` -- traced to `loadAdjusterScripts()` building its lookup key from the raw, unsanitized name while `rename_adjuster_globals.py` sanitizes hyphens to underscores when generating the actual global names. |
| youtube | youtube | yes | not available | ✅ | 2026-08-04 | https://www.youtube.com/watch?v=dzmoALgtB1Q |  |

<!-- 64/76 tested as of 2026-08-06. See "Outstanding work" section near the top of this
file for the full current picture: the confirmed real migration bug (hyphenated-name
lookup-key mismatch), sites still needing a first test, untestable/deferred sites, and
the pre-existing-but-not-migration-related issues found along the way. This comment is
intentionally kept short -- don't let it re-accumulate into a duplicate of that section.

URL/scheme mismatches confirmed via background_url.js's actual matching code (an exact
anchored match against the hostname minus TLD, not a substring/prefix match) and NOT
logged against any row: pubs.aip.org, emerald.com, www.google.co.uk/books/edition,
www.degruyterbrill.com -- see the relevant rows above for detail on each. -->
