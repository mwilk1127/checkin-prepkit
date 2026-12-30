# Node Tracking Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Load the Wizard sessions CSV into the Check-In Prep Kit and show each direct report's signed-off nodes by week, plus the manager's own admin sign-offs.

**Architecture:** All counting lives in one self-contained, DOM-free block of `CheckIn_PrepKit.html`, delimited by `/* ---------- nodes ---------- */` and `/* ---------- end nodes ---------- */`. A Node test script extracts that block and runs it in `node:vm`. The UI (Load box, Nodes tab, Employees card, packet, overview, settings) calls `nodeStats()` at render time. Nothing is cached, because the files are only a few hundred rows.

**Tech Stack:** Plain JS in the existing single HTML file (no new libraries). Node 25 (`node --test`) for logic tests. Headless Google Chrome for a rendered check.

**Spec:** `/Users/example/Documents/CheckIn_PrepKit/docs/2026-12-02-node-tracking-design.md`

**Kit folder:** `/Users/example/Documents/CheckIn_PrepKit` (all paths below are relative to it). It is **not a git repo**, so the "commit" steps are replaced by the backup in Task 1 plus passing tests. Do not run `git init` there.

## Global Constraints

- A row counts only if `Status` starts with `signed-off` (this includes `signed-off (handed off to X)`). `Steps` is ignored. Credit goes to `Tech`.
- Week = the Monday–Sunday week of the **Sign-off Time** local date, labeled by its Monday (ISO `YYYY-MM-DD`).
- Admin login setting `adminLogin`, default `manager`. Count start setting `nodeStart`, default `2026-11-23`. Rows signed off before `nodeStart` are excluded and counted as `skipped`.
- Exact note copy: `Official counts start 23 November 2026. Nodes completed before this date are not included.` The date part is rendered from `nodeStart` as `D Month YYYY`.
- No built-in aliases. Stored aliases map a login to a roster person. A misspelled login must not match `hwallace`.
- Login-to-person pairings are stored in `localStorage` key `ckpk.nodeAliases.v1` and never in the settings export or the session file.
- Do not change the Content Security Policy `<meta>` or add any network access. Do not touch the worksheet PDF builder or `sessionJson()`.
- A new Wizard upload **replaces** the previous one.

## Review Focus

1. Logins with odd case or whitespace (`" DBaker "`) must match `dbaker`. Test in Task 1.
2. Two roster people with the same initial + last name: neither is auto-matched, both stay pairable, and no node is counted twice. Test in Task 1.
3. A CSV with a BOM, CRLF line endings, or a quoted comma (`"12/2/2026, 10:10:56 AM"`) parses correctly. Test in Task 1.
4. Uploading a second Wizard file replaces the first; it never doubles the counts. Checked in Task 3, step 4.
5. With only the Wizard file loaded (no Workday files), the Nodes tab works and Team/Employees/Export stay locked. Checked in Task 3, step 4.

---

### Task 1: Node logic block + tests

**Files:**
- Modify: `CheckIn_PrepKit.html`. Insert the nodes block just before `/* ---------- analysis ---------- */` (after the names helpers).
- Create: `tests/nodes.test.mjs`
- Create: `CheckIn_PrepKit.backup-2026-12-02.html` (a byte-for-byte copy made before any edit)

**Interfaces (Produces):**
- `ndParseCsv(text: string) -> string[][]`: RFC-4180 quoting, strips a leading BOM, accepts CRLF/LF, drops blank lines.
- `ndIsWizardHeader(row: string[]) -> boolean`: true when the lowercased, trimmed cells include `tech`, `signed off by` and `sign-off time`.
- `ndParseWizard(text: string) -> {rows: WizRow[], total: number} | null`: `null` if no header in the first 5 lines. `WizRow = {tech: string /*lowercased, trimmed*/, signedBy: string /*lowercased*/, status: string, node: string, signedOff: boolean, signISO: string|null}`. `signISO` is parsed from `M/D/YYYY, h:mm:ss AM`.
- `ndWeekOf(iso: string) -> string`: the Monday of that week.
- `ndLoginCandidates(p: {fname: string, last: string, suf?: string}) -> string[]`: `[i+last]`, plus `i+last+suf` when `suf` is set; letters only, lowercase.
- `ND_BUILTIN_ALIAS = {}`
- `nodeStats(rows: WizRow[], opt: {adminLogin: string, startISO: string, roster: {key, fname, last, suf, name}[], aliases: {[login]: personKey}}) -> NodeStats`, where:
  - `NodeStats = {weeks: string[] /*sorted Mondays that have any counted row*/, byKey: Map<personKey, Tally>, me: {integrated: Tally, signed: Tally}, other: Map<login, Tally>, skipped: number, first: string|null, last: string|null}`
  - `Tally = {weeks: {[mondayISO]: number}, total: number}`
- Matching order for a row's tech: (1) apply `ND_BUILTIN_ALIAS`; (2) if it equals `adminLogin`, it goes to `me.integrated`; (3) a stored alias in `opt.aliases`; (4) a unique roster candidate match; (5) otherwise it goes to `other`. A candidate login shared by two or more roster people is never auto-matched.
- `me.signed` counts every counted row whose `signedBy === adminLogin`, regardless of tech.

- [ ] **Step 1: Back up the HTML**

Run: `cp -p CheckIn_PrepKit.html CheckIn_PrepKit.backup-2026-12-02.html && cmp CheckIn_PrepKit.html CheckIn_PrepKit.backup-2026-12-02.html && echo SAME`
Expected: `SAME`

- [ ] **Step 2: Write the failing tests** in `tests/nodes.test.mjs`

The harness reads `../CheckIn_PrepKit.html`, slices between the two marker comments, and runs that text in `vm.createContext({})`, reading the functions from the context (declare them with `var`/`function`, not `const`, so they land on the context). The tests:

- `parses the real export`: `ndParseWizard(readFileSync('../wizard-sessions-2026-12-02.csv'))` gives `total === 117`.
- `acceptance counts`: with `adminLogin:'manager'`, `startISO:'2026-11-23'`, `aliases:{}`, and a roster of `{fname,last}` pairs built from `dbaker, dcarter, mreed, rdavis, dlowell, mmoore, hzimmer, slane` plus `{fname:'Drew',last:'Wallace'}` and `{fname:'Tyler',last:'Stone',suf:'Jr'}` (key = login):
  - `me.signed.total === 29`, `me.signed.weeks['2026-11-23'] === 15`, `me.signed.weeks['2026-11-30'] === 14`
  - `me.integrated.total === 8` (weeks 2 / 6)
  - `byKey` totals: dbaker 16 (4/12), dcarter 12 (6/6), mreed 11 (2/9), rdavis 9 (1/8), dlowell 9, mmoore 9, hzimmer 7, slane 6, Drew Wallace 6, Tyler Stone 3
  - `other` contains `rio`, `ivan`, `abell`, `hwallace`; `hwallace.total === 1`
  - `skipped === 0`; `weeks` deep-equals `['2026-11-23','2026-11-30']`
- `only signed-off rows count`: a 3-row CSV with statuses `in-progress`, `abandoned (handed off to manager)` and `signed-off (handed off to casey)` gives a tech total of 1.
- `start date skips earlier rows`: one row signed off `11/20/2026` and one on `11/23/2026` give a total of 1 and `skipped === 1`.
- `week boundary`: `ndWeekOf('2026-11-29') === '2026-11-23'`, `ndWeekOf('2026-11-30') === '2026-11-30'`.
- `case and whitespace`: tech `" DBaker "` counts to the roster person `dbaker`.
- `ambiguous roster`: a roster with two people named `D Wallace` and a row by `dwallace` gives `other.get('dwallace').total === 1` and neither `byKey` entry has anything.
- `stored alias wins`: `aliases:{cmoney:'mmoore'}` moves cmoney's row onto mmoore.
- `csv quirks`: `ndParseCsv('﻿"a","b, c"\r\n"1","2"\r\n\r\n')` deep-equals `[['a','b, c'],['1','2']]`.

- [ ] **Step 3: Run the tests and confirm they fail**

Run: `cd tests && node --test nodes.test.mjs`
Expected: FAIL (the markers aren't found or the functions are undefined)

- [ ] **Step 4: Implement the nodes block** between the two marker comments, with the signatures above. It must be self-contained: define its own date helper, and don't use `$`, `S` or any DOM.

- [ ] **Step 5: Run the tests and confirm they pass**

Run: `cd tests && node --test nodes.test.mjs`
Expected: all pass, 0 fail

---

### Task 2: Wizard upload, state, Nodes tab

**Files:** Modify `CheckIn_PrepKit.html`: the `S` state, `SLOT`, `ingestFile`, `handleFiles`, `chip`, `viewLoad`, `VIEWS`, nav `<nav class="tabs">`, `render`, the `clear` action, `analyze` (add `p.suf=n.suf`), `DEFAULTS`, `openSettings`, `applySettings`, and the `change` listener.

**Interfaces:**
- Consumes: everything from Task 1.
- Produces:
  - `S.wiz: {name: string, rows: WizRow[], total: number} | null`
  - `S.files.wiz` (same `{name, rows}` shape as the other slots)
  - `nodesNow() -> NodeStats | null`: builds `roster` from `S.people.filter(isIncluded)` and aliases from `loadNodeAliases()`
  - `loadNodeAliases() -> object`
  - `saveNodeAlias(login: string, key: string | '')`: an empty string removes the pairing
  - `nodeNote() -> string`: the exact note copy
  - `viewNodes() -> string`

- [ ] **Step 1: Load box.** Add `SLOT.wiz = {label:'Wizard sessions (node report)', col:'"Tech", "Signed Off By" and "Sign-off Time"'}` and a fifth `chip('wiz','Wizard sessions (node report)',false,'Optional · all-time CSV from the Wizard')`. In `ingestFile`, when `want==='wiz'`, read `file.text()` and call `ndParseWizard` (no SheetJS). A `null` result returns `{type:null}`, and success sets `S.wiz`/`S.files.wiz` (replacing). `clear` sets both back to null.
- [ ] **Step 2: Tabs.** Change the nav to `1 Load · 2 Team · 3 Employees · 4 Nodes · 5 Export`, with `data-v="nodes"`, and set `VIEWS = ['load','team','emp','nodes','export']`. In `render()`, set `b.disabled = v!=='load' && !(has || (v==='nodes' && S.wiz))`. After loading a Wizard file with no Workday data, the Load screen shows a "Continue to Nodes" button.
- [ ] **Step 3: `viewNodes()`.** Use the existing `.card` and `table.t` styles and show, in order:
  - a "My sign-offs" card: big total, then a one-row per-week table
  - a "Direct reports" card: `nodeNote()` in a `.notice info`, then a table with one row per included person (or per login when there's no roster), week columns labeled `fmtS(monday)`, and a `Total` column; a "You" row last, visually separated and not in the team total
  - a collapsed `<details>` "Other logins (n)": each login with its total and a `<select data-act="alias" data-login>`, listing roster people plus "(not mine)"
  - a source line: file name, `total` rows, signed-off date range, and "`skipped` rows before the start date" when that's above 0

  Handle the select in the existing `change` listener: `saveNodeAlias`, then `render()`.
- [ ] **Step 4: Settings.** Add to `DEFAULTS`: `adminLogin:'manager', nodeStart:'2026-11-23'`. Add a "Your Wizard login" text field and a "Node counts start" date field to `openSettings`, and read them in `applySettings`.
- [ ] **Step 5: Run the Task 1 tests again.** `cd tests && node --test nodes.test.mjs` should still all pass.

---

### Task 3: Employees card, packet, team overview, README, rendered check

**Files:** Modify `CheckIn_PrepKit.html` (`viewEmp`, `packetText`, `teamPage`, `csvOverview`) and `README.md`. Create a throwaway harness in the session scratchpad: `$SCRATCH/render-check.html`.

**Interfaces:** Consumes `nodesNow()`, `nodeNote()` and `S.wiz` from Task 2.

- [ ] **Step 1: Employees card.** When `S.wiz` is set, `viewEmp` adds a "Nodes completed" card for the selected person: the per-week table, total, and `nodeNote()`. A person with no matched rows shows `0` and "No signed-off nodes in the Wizard file."
- [ ] **Step 2: Packet and overview.** When `S.wiz` is set:
  - `packetText` appends `=== NODES COMPLETED (Wizard sign-offs) ===`, one line `Week of <fmt(monday)>: <n>` per week, `Total: <n>`, and the note.
  - `teamPage` and `csvOverview` add a `Nodes` total column.

  Nothing changes when `S.wiz` is null.
- [ ] **Step 3: README.** Add a short "Node counts (Wizard)" section covering: where to upload, signed-off only and steps ignored, the Tech gets credit, sign-off week, the start-date note, pairing unmatched logins, and that the admin login and start date are in Settings.
- [ ] **Step 4: Rendered check (headless Chrome).** Copy the HTML to `$SCRATCH/render-check.html` and append a `<script>` that embeds the CSV text. It must:
  - (a) call `handleFiles([new File([csv],'w.csv')],'wiz')`, then `setView('nodes')`
  - (b) `console.log` a JSON of `nodesNow().me.signed.total`, the tab disabled states, and the `#v` text
  - (c) call `handleFiles` again with the same file and log `me.signed.total` again
  - (d) call `loadSample()`, then log that `viewEmp`, `teamPage()`, `csvOverview()` and `packetText(S.people[0])` run without throwing

  Run: `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --enable-logging=stderr --v=0 --virtual-time-budget=5000 --dump-dom file://$SCRATCH/render-check.html 2>&1 | grep -E 'CONSOLE|signed'`

  Expected:
  - signed total `29` both times (a re-upload replaces, it doesn't double)
  - `team`, `emp` and `export` disabled before the sample loads; `nodes` enabled
  - `#v` text contains `Official counts start 23 November 2026`
  - step (d) logs `ok`

  Also take one `--screenshot` of the Nodes tab and look at it.
- [ ] **Step 5: Final test run.** Run `cd tests && node --test nodes.test.mjs`; expected: all pass. Then `ls -la CheckIn_PrepKit.backup-2026-12-02.html` to confirm the backup is still there.
