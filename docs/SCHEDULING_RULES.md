# Scheduling contract
Times are local half-open intervals. Reject overlapping meetings and occupied commitments. Respect daily availability windows, fixed breaks, uninterrupted flexible breaks inside requested windows, pins, exclusions, linked sections and enabled workload limits. Free time outside campus hours satisfies flexible breaks. No transition buffer.

## Consecutive meetings
Sort academic meetings independently per day. Count each meeting once, including separate labs and same-subject meetings. Reset only on a single gap of at least 60 minutes between counted meetings. Ignore intervening personal commitments for this calculation unless marked as classes. Reject the third consecutive meeting. Two 30-minute gaps never add up.

Standard settings may increase the gap or tighten the count. A shorter positive gap requires confirmed experimental mode. Always independently check the 60-minute rule. Persist a prominent non-removable "NOT ENROLLABLE" disclaimer with day, meetings, actual gap and required gap on affected results, saved views, PNG and ICS. Offer restoration. Passing this check does not guarantee enrollment.

## Selection
Exclude full sections by default. Include TBA with unverified timing and no ranking penalty. Async adds units only. Use prerequisites only if explicitly available. Warn on uncertain eligibility.

Each course or general placeholder requests one distinct subject in its pool. Never infer eligibility from prefixes. No code may be used twice. Count only actual selected units. Unfilled placeholders automatically produce preliminary results. Missing regular subjects require opt-in. Pins and Must take choices are absolute. Ignore inactive pools.

Within each complete or preliminary tier minimize missing required classes, then missing course and general placeholders. Maximize subject count puts total curriculum coverage first. Next maximize Priority choices and then additional voluntary subjects. Report substitutions. Fewer extras never cause preliminary status. Schedule first ranks Preferred candidates after preset metrics, Balanced after the first metric, and Electives first before preset metrics. Instructor preference remains ahead of these metrics.

Show distinct enrollment combinations before equivalent assignment variants. Allow manually exchanging assignments inside each pool. Print amber preliminary notices and unresolved requirements on future exports alongside any independent enrollment warning.

## Ranking
Minimize campus days, idle minutes excluding requested breaks, workload imbalance, early starts and late dismissals in order. Allow reordering, disabling and optional weighted scoring. Preferred instructors improve scores. Exclusions are hard. Support global and subject overrides. Allow identical layouts for distinct choices. Show ten initially with more on request. Optional limits cover units, daily count, instruction, campus span, idle time and weekly days.
