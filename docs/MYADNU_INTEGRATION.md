# Portal contract
Base URL https://services.adnu.edu.ph/myadnu/index.php/

| Route | Permitted collection |
|---|---|
| myCreditedSubjects | Upcoming semester subject rows only, minimal scheduling fields |
| offerings | All accessible offering rows for the selected term |

Use interactive Google login solely for authentication. Remember sessions only by opt-in in a dedicated profile. Support logout and clearing. Never log passwords, cookies, page bodies or personal records. No extra academic routes, profile scraping, enrollment actions or background polling. Never retain raw credited HTML. If the upcoming term cannot be identified, stop personal import. A manual term selection cannot expand this boundary.

## Manual CSV download with code.js
Students can supply upcoming subject codes manually as Required or Elective, skipping personal portal access entirely.

The observed export has eight fields in backend/offerings.py. Pass an open UTF-8 stream with BOM handling and newline='' to read_offerings. Group by subject code and section within a term. Preserve instructors per meeting and bracketed units without presuming credit policy. Day ranges M-TH and M-F are provisionally inclusive. Unknown times remain unverified.

1. Sign in to myAdNU and open Offerings for the intended semester.
2. Select **All subjects**, clear any search filters and set **Show 100 rows per page**.
3. Return to **page 1** and wait for the table to finish loading. The script starts at the current page and only advances forward. It does not set these controls.
4. Review the local code.js before using it in a signed-in browser. Open the browser developer console on the Offerings page, paste the reviewed script and run it once. Leave the table and controls untouched while it runs.
5. Wait for DONE and the download named `myadnu_all_offerings_YYYY-MM-DD.csv`. Compare the reported row count with the portal total. If they differ, discard the incomplete export and retry from page 1. A matching count alone cannot rule out duplicate pages.

The filename records the UTC download date. Confirm the semester independently on import. Read the header and quoted fields with a CSV parser that preserves embedded commas, doubled quotes and multiline meetings. Only import offering fields.

## Planned in-app sync
Confirm term, clear offering filters and start on page one. Reacquire the table on every page. Verify page advancement, headers, row identity and reported totals when available. Detect repeats, timeouts and partial loads. Stage permitted raw offering rows and parse locally. Atomically publish only complete validated snapshots. Keep prior data on cancellation, expired login, outage, missing table or parse errors. Distinguish a verified empty result from failure.

Show progress, cancellation, last sync time and affected saved plans. Suggest refresh after 24 hours. Refresh slots without losing pins. CSV import/export contains offering fields only. Validate headers, quoting, term, times and duplicates. Protect spreadsheet exports against formula interpretation. Verify actual fields with sanitized fixtures before enabling sync.
