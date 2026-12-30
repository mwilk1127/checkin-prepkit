# Node tracking in the Check-In Prep Kit: design

Date: 2026-12-02. Status: approved by the manager 2026-12-02.

## Why

The manager wants to see how many Software Defined Nodes each direct report integrated, week by week, and how many kits the manager signed off as an administrator, for their own records. Only the manager sees these counts. They sit next to the existing check-in prep material so the numbers are at hand during a check-in.

## Source data

The Wizard "wizard-sessions" CSV export. Columns: Login Time, Tech, Station, Node, Steps, Duration, Status, Signed Off By, Sign-off Time. Each upload is the **all-time** list, so the newest file replaces the previous one. Weekly counts are derived from the dates.

## Counting rules (decided by the manager)

- A row counts **only if Status starts with `signed-off`**. That includes `signed-off (handed off to X)`. `in-progress` and `abandoned...` rows never count.
- **Steps are ignored.** A sign-off at 6/9 or 7/9 counts the same as 9/9. (A short step count means the integrator didn't click through the wizard properly.)
- **Credit goes to the Tech** (the integrator), always. "Handed off to X" only records which admin finished the sign-off.
- The admins are manager, casey and blaine. The manager's own count is every counted row where **Signed Off By = `manager`**.

## Names (decided)

- A login is the first initial plus the last name: `hzimmer` = Harper Zimmer.
- Logins that don't follow first initial + last name are paired in the Nodes tab. No logins are built in. The manager's own integrations stay in the "You" row (admin login from Settings) and the manager is not listed as a direct report. Admins sign off under first names.
- A misspelled login (for example `dwaliace` for Drew Wallace) is paired in the Nodes tab. It must not collide with a same-surname login such as `hwallace`.

## Approaches considered

- **A. A new Nodes tab inside the Prep Kit (chosen).** It reuses the Workday roster and the Team tab checkboxes, and the counts appear on each person's Employees page.
- B. A separate tracker page. Rejected: it needs its own roster, and the counts would sit apart from the check-in material.
- C. Counts on the Employees page only. Rejected: there's no team-wide weekly view and nowhere to put the admin count.

## Design

**Load tab.** Add a fifth box, "Wizard sessions (node report)", which is optional and accepts .csv. It's detected by its header (`tech`, `signed off by`, `sign-off time`). Loading a new file replaces the old one. "Clear everything" also clears it.

**Tab unlock.** The new "Nodes" tab, placed between Employees and Export, is enabled as soon as a Wizard file is loaded, even with no Workday files. The other tabs keep their current rule (they need the weekly activity reports).

**Week.** Each node falls in the Monday–Sunday week of its **Sign-off Time** (local date), and the week is labeled by its Monday.

**Matching logins to people.**
1. For each person in the roster, the candidate logins are first initial + last name (letters only, lowercase), plus the same with the suffix appended (`tstonejr`).
2. A stored alias (paired in the Nodes tab) maps a login to a roster person.
3. Logins still unmatched are listed under "Other logins" on the Nodes tab. Each has a dropdown to pair it with a roster person, and the pairing is remembered on this computer.
4. Without Workday files there's no roster, so the table shows every Tech login as-is.

**Nodes tab contents.**
- **My sign-offs card:** all-time total plus a per-week row, for the admin login from Settings (default `manager`).
- **Team table:** one row per included person (Team tab checkboxes), one column per week from oldest to newest, and an all-time total. The manager's own integrations get a separate "You" row, kept out of the team total.
- **Other logins:** a collapsed section with counts for logins that aren't on the roster (other admins, non-direct reports, unpaired logins), plus the pairing dropdowns.
- The file name, row count and date range of the loaded export.

**Official start date (decided).** The Nodes tab's team table and each person's Employees card show the note: "Official counts start 23 November 2026. Nodes completed before this date are not included." The date is a Settings field defaulting to 2026-11-23. *Builder's call:* rows signed off before that date are left out of every count, and the tab says how many were skipped, so the numbers always agree with the note.

**Employees page.** A small "Nodes completed" card showing that person's per-week counts and all-time total.

**Prompt packet.** A `=== NODES COMPLETED (Wizard sign-offs) ===` section listing per-week counts and the total, added only when a Wizard file is loaded.

**Team overview PDF and CSV.** Add a "Nodes" total column, only when a Wizard file is loaded.

**Unchanged.** The worksheet PDF and the session file. The session file still stores only what the user typed, never Wizard data.

## Goals / non-goals / anti-goals

- Goals: correct per-person weekly counts, the manager's sign-off count, and no change to how the existing features behave.
- Non-goals: per-node detail views, duration or quality analysis, other admins' sign-off counts, merging several partial exports, fictional sample Wizard data.
- Anti-goals: crediting a node to the admin instead of the Tech; counting unsigned rows; any network access (the page's existing Content Security Policy stays as it is).

## Builder's calls (flagged for the manager to check)

- Parse the CSV with a small built-in parser, not SheetJS, so dates like `12/2/2026, 10:10:56 AM` aren't reinterpreted.
- Store the login-to-person pairings in browser storage under their own key. Leave them out of the shareable settings export, since they hold names.
- The admin login (`manager`) is a Settings field, so another manager could use their own.
- Before editing, back up the original `CheckIn_PrepKit.html` as `CheckIn_PrepKit.backup-2026-12-02.html`. Update the README.

## Acceptance check (against wizard-sessions-2026-12-02.csv, 11:25 AM pull)

- My sign-offs: **29** total; week of 11/23 = 15, week of 11/30 = 14.
- dbaker 4 / 12 (16); dcarter 6 / 6 (12); mreed 2 / 9 (11); rdavis 1 / 8 (9); dlowell 3 / 6 (9); mmoore 4 / 5 (9); hzimmer 0 / 7; Drew Wallace (`dwaliace`) 0 / 6; slane 6 / 0; manager's own integrations 2 / 6 (8).
- The existing sample-data flow, worksheet export and print views still work.
