# Scheduling contract
Times are local half-open intervals. Reject overlapping meetings and occupied commitments. Respect daily availability windows, fixed breaks, uninterrupted flexible breaks inside requested windows, pins, exclusions, linked sections and enabled workload limits. Free time outside campus hours satisfies flexible breaks. No transition buffer.

## Consecutive meetings
Sort academic meetings independently per day. Count each meeting once, including separate labs and same-subject meetings. Reset only on a single gap of at least 60 minutes between counted meetings. Ignore intervening personal commitments for this calculation unless marked as classes. Reject the third consecutive meeting. Two 30-minute gaps never add up.

Standard settings may increase the gap or tighten the count. A shorter positive gap requires confirmed experimental mode. Always independently check the 60-minute rule. Persist a prominent non-removable "NOT ENROLLABLE" disclaimer with day, meetings, actual gap and required gap on affected results, saved views, PNG and ICS. Offer restoration. Passing this check does not guarantee enrollment.

## Selection
Exclude full sections by default. Include TBA with unverified timing and no ranking penalty. Async adds units only. Enforce explicit choose-N groups. Explain infeasibility with verified alternatives. Partial results require opt-in. Never drop mandatory subjects. Maximize upcoming subjects, then manual, then optional, with user overrides. Use prerequisites only if explicitly available. Warn on uncertain eligibility.

## Ranking
Minimize campus days, idle minutes excluding requested breaks, workload imbalance, early starts and late dismissals in order. Allow reordering, disabling and optional weighted scoring. Preferred instructors improve scores. Exclusions are hard. Support global and subject overrides. Allow identical layouts for distinct choices. Show ten initially with more on request. Optional limits cover units, daily count, instruction, campus span, idle time and weekly days.
