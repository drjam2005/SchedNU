# Verification plan
Run tests/test_electives.py through unittest discovery for independent pools, exact assignment permutations, priority fallback, unavailable choices, swaps, partial coverage, extras and hard pins. The frontend API test also covers pending and fulfilled demo placeholders.
Use synthetic data only. Run README checks for each milestone.
- M1 validate unique IDs, references, times, rooms, multiple meetings, TBA, async and full sections. Build with strict TypeScript.
- M2 compare small solver results with exhaustive fixtures. Test adjacent intervals, overlaps, 59/60 minutes, two 30-minute gaps, intervening commitments, daily reset, same-subject labs, experimental validation, flexible lunch, pins, groups, workload, partial results, rankings and identical layouts. Benchmark first result under 1 s, ten under 3 s and extended search up to 15 s as targets.
- M3–5 exercise keyboard and touch, theme, narrow widths, stale worker responses, CSV escaping, incomplete data, persistence and visible export warnings.
- M6 simulate changed headers, expired sessions, slow or repeated pages, cancellation, empty terms and interrupted transactions. Assert data boundaries and absence of personal HTML in storage and logs.
- M7–10 test profile isolation, recommendations without extra requests, comparison, backup round trips, recurring events, tutorial and clean Windows install offline.
