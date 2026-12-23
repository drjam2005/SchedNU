# Local model
- Manual drafts store actual entries with kind required, course or general, per-pool placeholder lists and additional counts. An entry has a preference, optional hard inclusion, section pin, excluded sections, color and paused flag. Results contain selected codes by pool, placeholder assignments, missing regular codes and substitutions. Assignments belong to generated results. Inactive pools retain their candidates.
- Term snapshot has term, source, fetched time, completeness and permitted raw offering rows. Keep the latest complete snapshot per scope and term.
- Subject has code, title, units and optional explicit prerequisite or elective metadata. Upcoming selections are profile-scoped. Unknown fields remain null.
- Offering has term-scoped ID, subject code, section, instructor, capacity, enrollment, slots, meeting status and optional explicit linked offering IDs. Do not infer lecture pairings by similar names.
- Meeting has weekday, start and end in local integer minutes, room and kind. Expand recurring days. Preserve separate meetings on the same day. TBA and asynchronous are distinct.
- Profile owns plans, preferences and optional session reference. Plan has subjects, priorities, choose-N groups, availability, breaks, custom commitments, pins, exclusions and ranking configuration.
- Saved result captures offering IDs, meeting snapshot, validation, metrics and omissions. Revalidate on changes and flag outdated results. Never overwrite a bookmark during regeneration.
- Demo fixtures use compact weekday strings M T W R F S U with R for Thursday. Demo identifiers are fictional.
