# Check-In Prep Kit

One HTML file that turns your Workday exports into check-in prep material: a fillable worksheet with rating dropdowns, per-employee activity summaries, and a team to-do list.

**It runs offline.** Double-click `CheckIn_PrepKit.html` to open it in Edge or Chrome. It needs no install, no admin rights and no internet. The page blocks all network access, so employee data never leaves your computer.

## Quick start

1. Open `CheckIn_PrepKit.html`. Click **Try it with fictional sample data** to see how it works, or use the files in `sample_data/` to test the upload.
2. **Load** your Workday exports. Drop them all at once; the tool recognizes each by its columns.
   - Weekly activity reports for the team (required)
   - Goals and goal progress (optional)
   - Career profile completion (optional)
   - In-progress development items (optional)
3. **Team** tab: check the roster. Anyone who is in the weekly reports but in none of your Workday team reports (usually you) starts unchecked.
4. **Employees** tab: review the flags and the activity heatmap. Type or paste a summary, add up to four headline numbers, and edit the "confirm with employee" questions.
5. **Export**:
   - **Worksheet**: a fillable PDF with one page per employee. Ratings are never pre-filled.
   - **Summaries and team overview**: opens the print dialog. Choose *Save as PDF*, turn *Headers and footers* off and *Background graphics* on.
   - **CSV**, **prompt packets** and a **session file** (what you typed; no Workday data).

## Exporting from Workday

Include **every project name** in the weekly activity report filter. If someone logged time under two projects and only one is selected, their earlier or later weeks go missing. The Team tab lists the project names it found, and the flags call out a late first report.

## About the summaries

The tool does not write summaries. It cannot, because that takes reading comprehension. What it does automatically:

- weeks reported, pending and missing; EWW hours
- a keyword heatmap by category (a navigation aid, not a measurement)
- Workday flags: no goals, past-due goals, stale goals, profile gaps, open development items, EWW above a threshold or mentioning travel

For the summary text, either write it yourself or use **Copy summary prompt**: it copies that employee's reports and goals as plain text you can paste into any AI tool your company approves. Paste the result into the Summary box and check every number against the weekly reports first.

## Node counts (Wizard)

Upload the all-time **Wizard sessions** CSV into the fifth box on the Load tab. Each new upload replaces the last one. The **Nodes** tab opens even if no Workday files are loaded.

- Only rows whose status is **signed-off** count, including "signed-off (handed off to …)". The Steps column is ignored.
- The node is credited to the **Tech** (the integrator). The "handed off to" note only says which admin finished the sign-off.
- Each node falls in the Monday–Sunday week of its **sign-off date**.
- **Official counts start 23 November 2026.** Nodes signed off before then are not counted, and the Nodes tab says how many it skipped.
- Logins are matched to names as first initial + last name (`hzimmer` = Harper Zimmer). No logins are built in. Admins sign off under first names. If a login doesn't match, pair it under **Other logins**; the kit remembers that on this computer.
- **My sign-offs** counts every signed-off kit where Signed Off By is your login.
- Your Wizard login (default `manager`) and the start date are in **Settings**.

## Settings

- **Categories and keywords**: edit them for your team's work. One line each: `Name: keyword, keyword`. A keyword matches the start of a word; end it with `!` to match the whole word only.
- Rating scale, worksheet prompts, period label and flag thresholds are editable. **Export** a settings file and share it with other managers so everyone uses the same wording.

## Notes

- Use the worksheet in Adobe Acrobat, Edge or Chrome. Save it before closing; typing is not saved automatically.
- The page asks before you close it if you have unsaved notes. Use **Save session file** to keep them.
- The worksheet, summaries and session files contain personnel information. Store them as you would any performance record.
- Before sharing this tool with other managers, confirm with Leidos IT/security or HR that a self-contained tool handling Workday data is approved.

## Third-party components (embedded)

SheetJS Community Edition 0.18.5 (Apache-2.0), pdf-lib 1.17.1 (MIT), Inter variable font (SIL OFL 1.1).
