# SchedNU development
Read docs/ROADMAP.md and the relevant specification before making changes. Preserve code.js as an untrusted reference only. Never execute it against a live session.
- Keep the scheduler independent of HTTP, persistence and presentation. Test boundary minutes and explain infeasible requests.
- Enforce docs/SCHEDULING_RULES.md in validation, saved views and every export.
- Collect only the two datasets in docs/MYADNU_INTEGRATION.md. No additional portal reads for enrichment. Never commit real data, credentials or browser profiles.
- Keep demo and planner offline. Use synthetic fixtures and local fonts. Run the README checks before reporting completion.
