# SchedNU
Independent local semester planner for AdNU students. Generate ranked weekly schedules from a local offerings export or the built-in fictional demo. No portal connection or sign-in is used.

## Run on Windows
Use Python 3.10+ with SQLite, Node 26 and npm. The Python worker uses only standard library modules. Set SCHEDNU_PYTHON to the Python executable if it isn't available as python. From the repository root run

```powershell
python -m unittest discover -s tests
Set-Location frontend
npm.cmd install
npm.cmd test
npm.cmd run build
npm.cmd run dev
```

Open the loopback URL printed by Vite. If dependencies are already installed, skip the install step. The initial lockfile was assembled from locally cached Windows x64 packages. Use npm install to resolve missing optional platform dependencies. Offline npm ci is currently unsupported.

## Plan a week
1. Place a single semester's export at `offerings.csv` beside this README. Without it the planner starts with sample data. See [download instructions](docs/MYADNU_INTEGRATION.md).
2. Press Ctrl+K or choose Add subject. Search by title or code, or paste codes separated by commas or new lines. Add regular codes as Required. Add each curriculum placeholder as Course elective or General elective. For example, two course placeholders and one general placeholder request two different course subjects and one general subject. Use Manage options for each group to search or paste approved codes. An unannounced elective yields a preliminary schedule. Missing regular classes require explicit opt-in.
3. Click a subject or meeting to see times, instructors, colors and section controls. Add time rules from the sidebar or drag across a day. Use Ctrl+Z and Ctrl+Y or Ctrl+Shift+Z outside text fields.
4. Live generation waits 300 ms after edits. Turn it off to generate on demand. Choose a ranked result, or extend an unfinished search. The count covers matching combinations at the best subject coverage found. Results initially show ten and can expand to 100.
5. Verify TBA meetings and bracketed units. Standard mode requires a 60-minute reset. Shorter gaps require experimental mode and affected schedules display an enrollment warning. The rule is student-reported and does not guarantee enrollment.

## Workspace controls
Hover over a schedule or focus its row to preview it without changing the weekly calendar. Click to select it. Press F to toggle focus mode. Use the plan name menu for previous plans, duplication and the demo. Adjust density under Settings. On a phone, switch between Subjects, Calendar and Results using the bottom bar.

Earliest start and Latest end cover all timed subject meetings in the previewed week. Any TBA meetings make that range provisional. Select a meeting to reveal the matching section in the drawer.

## Export a schedule
Select the schedule, then press PNG beside the calendar zoom controls. Choose a template, orientation, title, optional name and visible fields. Wallpaper leaves space above the schedule for a phone clock. Check the preview before downloading. Personal commitments stay visible, and preliminary, TBA and enrollment warnings are always included. Rendering and downloading happen locally in the browser.

## Elective choices
Priority candidates are tried before substitutes. Preferred is a softer ranking preference. A pinned section or Must take choice cannot be dropped. Click an unpinned elective and choose Change elective to check replacements. A confirmed replacement pauses the old code and marks the new one Must take. Resume paused subjects under Manage options. Sections & extras also allows voluntary additional subjects and swapping placeholder assignments. Verify eligibility with your department.

## Local storage
Demo and CSV drafts are separate in browser storage for the current host and port. New plan keeps the previous draft under Previous plans. Clear saved drafts removes both sets. Replace the file and click Reload CSV to revalidate without resetting selections. The CSV and normalized cache `private-offerings.sqlite` are ignored by Git. Remove both to clear offering data. Do not serve the app publicly. Production assets require the accompanying local worker middleware, available with `npm.cmd exec vite preview` after building.

## Project references
Start with [requirements](docs/PRD.md), [roadmap](docs/ROADMAP.md), [rules](docs/SCHEDULING_RULES.md) and [privacy boundaries](docs/MYADNU_INTEGRATION.md). The original code.js is reference material only. Never commit personal data.
