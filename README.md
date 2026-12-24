# SchedNU
Independent local semester planner for AdNU students. Generate ranked weekly schedules from a local offerings export or the built-in fictional demo. No portal connection or sign-in is used.

## Run on Windows
Use Node 24 or newer with npm. Python 3.10+ is only needed for the reference tests. From the repository root run

```powershell
python -m unittest discover -s tests
Set-Location frontend
npm.cmd install
npm.cmd test
npm.cmd run build
node scripts/check-site.mjs
npm.cmd run dev
```

Open the loopback URL printed by Vite. If dependencies are already installed, skip the install step. The initial lockfile was assembled from locally cached Windows x64 packages. Use npm install to resolve missing optional platform dependencies. Offline npm ci is currently unsupported.

## Optional manual offerings updater
From the repository root, install once and run locally with Python 3.10+.

```powershell
python -m pip install playwright
python -m playwright install chromium
python update_offerings.py
```

Sign in through the browser, open Offerings in the same tab and choose the semester. Press Enter in the terminal. Check All subjects, no filters, 100 rows and page 1. Adjust manually if necessary. Type `yes` and leave the tab untouched. Ctrl+C cancels collection. The updater requires a visible “Showing 1 to 100 of …” count and Next control. It validates the complete CSV before replacing the root file. Review changes locally. No Git operations run.

Use `python update_offerings.py --remember` on each run to reuse the portal session. After collection, the updater writes `SCHEDNU_PORTAL_COOKIES` to the Git-ignored root `.env`. Base64 is reversible and offers no encryption. Keep this file private. The default command uses a temporary profile and ignores saved cookies. Sign out through the portal to end the server session and use `python update_offerings.py --forget` to remove the local entry. Never paste cookies or Google credentials into the terminal.

## Guided practice
Choose **Add first subject** and search for a real class from your credited subjects. Selecting **Course elective** or **General elective** opens an inline explanation the first time. Set the total you need in each category and use **Manage options** to add eligible subjects. These changes are saved in your plan.

Subject tips appear once per tab session and can be disabled in Settings. **Help → Tutorials** also provides optional practice lessons in a separate workspace. Practice changes are discarded except for a ranking preference you explicitly choose to keep. Sample PNGs are labeled.

For optional browser checks, start the Vite development server at `http://127.0.0.1:5173/` and run `python frontend/tests/guide_browser.py` from the repository root with Playwright and Chromium installed. The checks intercept the CSV request with synthetic offerings.

## Plan a week
Choose your degree program on first use or select **I’ll choose my own subjects** to see all sections. For required subjects, the picker and scheduler include sections starting with your program code and open sections beginning with N. Electives always use the full catalog. Confirm elective eligibility with your department. Change the saved browser preference in Subjects or Settings. A change preserves your existing plan and flags required subjects outside the filter.

1. Start with the bundled semester offerings or import a personal CSV to override them in your browser. See [download instructions](docs/MYADNU_INTEGRATION.md).
2. Press Ctrl+K or choose Add subject. Search by title or code, or paste codes separated by commas or new lines. Add regular codes as Required. Choose Course elective or General elective and save the number required for that category. Editing a count replaces the previous total. Use Manage options for each group to search or paste approved codes. An unannounced elective yields a preliminary schedule. Missing regular classes require explicit opt-in.
3. Click a subject or meeting to see times, instructors, colors and section controls. Add time rules from the sidebar or drag across a day. Use Ctrl+Z and Ctrl+Y or Ctrl+Shift+Z outside text fields.
4. Live generation waits 300 ms after edits. Turn it off to generate on demand. Choose a ranked result, or extend an unfinished search. The count covers matching combinations at the best subject coverage found. Results initially show ten and can expand to 100.
5. Verify TBA meetings and bracketed units. Standard mode requires a 60-minute reset. Shorter gaps require experimental mode and affected schedules display an enrollment warning. The rule is student-reported and does not guarantee enrollment.

## Workspace controls
Hover over a schedule or focus its row to preview it without changing the weekly calendar. Click to select it. Press F to toggle focus mode. Use the plan name menu for previous plans, duplication and the demo. Adjust density under Settings. On a phone, switch between Subjects, Calendar and Results using the bottom bar.

Earliest start and Latest end cover all timed subject meetings in the previewed week. Any TBA meetings make that range provisional. Select a meeting to reveal the matching section in the drawer.

## Export a schedule
Select the schedule, then press PNG beside the calendar zoom controls. Choose a template, orientation, title, optional name and visible fields. Wallpaper leaves space above the schedule for a phone clock. Check the preview before downloading. Personal commitments stay visible, and preliminary, TBA and enrollment warnings are always included. Rendering and downloading happen locally in the browser.

## Elective choices
Priority candidates are tried before substitutes. Preferred is a softer ranking preference. A pinned section or Must take choice cannot be dropped. Click an unpinned elective and choose Change elective to check replacements. A confirmed replacement pauses the old code and marks the new one Must take. Resume paused subjects under Manage options. Sections & extras also allows voluntary additional subjects and swapping elective assignments. Verify eligibility with your department.

## Local storage
Demo and CSV drafts are separate in browser storage for the current host and port. New plan keeps the previous draft under Previous plans. Clear saved drafts removes both sets. Personal CSV imports stay in IndexedDB on this browser when available. Return to the default offerings to remove the override. The service worker caches the published app and shared data for offline use.

## GitHub Pages
The published site at drjam2005.github.io/SchedNU/ counts visits through drjam.goatcounter.com. Enable public visitor counts in GoatCounter to show the footer total. To disable tracking, set the Actions repository variable `GOATCOUNTER_CODE` to `off` and redeploy. To switch accounts, set it to the new site code. The browser requests a tracking pixel for the fixed path / without cookies or referrer. GoatCounter receives normal network metadata including IP and browser information. No plans or CSV content are sent.

Select GitHub Actions as the Pages source. Push to main or run SchedNU Pages manually. Actions tests and builds the frontend and deploys only `frontend/dist`. Use `npm.cmd run preview` after building to test locally.

The root `offerings.csv` is the shared dataset. The repository and deployed site include instructor names. Review the export before publishing. To update the site, replace this file and push it to main. Actions uses the last commit that changed the CSV for the update time. Local builds use the file modification time. Personal imports remain on the device.

## Project references
Start with [requirements](docs/PRD.md), [roadmap](docs/ROADMAP.md), [rules](docs/SCHEDULING_RULES.md) and [privacy boundaries](docs/MYADNU_INTEGRATION.md). The original code.js is reference material only. Never commit personal data.
