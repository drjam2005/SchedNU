# SchedNU
Independent local semester planner for AdNU students. Generate ranked weekly schedules from a local offerings export or the built-in fictional demo. No portal connection or sign-in is used. Saving plans and exporting images are future milestones.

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
2. Add codes as Required or Elective. By default all are included. Set an exact elective count to choose a subset. Partial schedules are opt-in and prioritize required subjects. Pin or mark a subject must-include to prevent its omission.
3. Click a subject or meeting to see times, instructors, colors and section controls. Add time rules from the sidebar or drag across a day. Use Ctrl+Z and Ctrl+Y or Ctrl+Shift+Z outside text fields.
4. Live generation waits 300 ms after edits. Turn it off to generate on demand. Choose a ranked result, or extend an unfinished search. The count covers matching combinations at the best subject coverage found. Results initially show ten and can expand to 100.
5. Verify TBA meetings and bracketed units. Standard mode requires a 60-minute reset. Shorter gaps require experimental mode and affected schedules display an enrollment warning. The rule is student-reported and does not guarantee enrollment.

Plans reset on reload or dataset switch. The local CSV and its normalized cache `private-offerings.sqlite` are ignored by Git. Remove both to clear offering data. A refreshed CSV requires reloading the page. Do not serve the app publicly. Production assets require the accompanying local worker middleware, available with `npm.cmd exec vite preview` after building.

## Project references
Start with [requirements](docs/PRD.md), [roadmap](docs/ROADMAP.md), [rules](docs/SCHEDULING_RULES.md) and [privacy boundaries](docs/MYADNU_INTEGRATION.md). The original code.js is reference material only. Never commit personal data.
