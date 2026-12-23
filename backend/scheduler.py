"""Pure local section search. Times are integer minutes, intervals half-open."""
from bisect import insort
from collections import Counter, defaultdict
from time import monotonic

DAYS = 'MTWRFSU'
LABELS = dict(zip(DAYS, 'Mon Tue Wed Thu Fri Sat Sun'.split()))
PRESETS = {
    'Balanced': ['days', 'idle', 'imbalance', 'early', 'late'],
    'Early Bird': ['start', 'late', 'idle', 'days'],
    'Night Owl': ['early', 'idle', 'days', 'late'],
    'Compact': ['idle', 'days', 'imbalance'],
    'Fewer Campus Days': ['days', 'imbalance', 'idle'],
}


def clock(t):
    return f'{t//60:02}:{t%60:02}'


def consecutive(day, events, gap, maximum=2):
    run = []
    for start, end, code in events:
        if run and start - run[-1][1] >= gap:
            run.clear()
        run.append((start, end, code))
        if len(run) > maximum:
            chain = ', '.join(f'{c} {clock(a)}–{clock(b)}' for a, b, c in run)
            gaps = '/'.join(str(y[0]-x[1]) for x, y in zip(run, run[1:]))
            return f'{LABELS[day]} · {chain}. Gaps {gaps} min. Need {gap} min after {maximum} classes.'


def free_intervals(start, end, occupied):
    for a, b in sorted(occupied):
        if a > start:
            yield start, min(end, a)
        start = max(start, b)
        if start >= end:
            return
    if start < end:
        yield start, end


def inspect_plan(chosen, config, final=False):
    """Only monotone failures prune the tree. Idle time can shrink as classes are added."""
    days = defaultdict(list)
    limits = config.get('limits', {})
    units = sum(s['units'] for s in chosen)
    if 'units' in limits and units > limits['units']:
        return 'Unit limit exceeded', None
    for s in chosen:
        for m in s['meetings']:
            if m['start'] is not None:
                days[m['day']].append((m['start'], m['end'], s['code']))
    if 'days' in limits and len(days) > limits['days']:
        return 'Campus day limit exceeded', None
    idle = 0
    warnings, loads, starts, ends, breaks = [], [], [], [], []
    for day in DAYS:
        events = sorted(days.get(day, []))
        rules = [r for r in config.get('rules', []) if day in r['days']]
        windows = [(r['start'], r['end']) for r in rules if r['type'] == 'Available']
        occupied = [(a, b) for a, b, _ in events]
        fixed, flex = [], []
        for r in rules:
            a, b = r['start'], r['end']
            if r['type'] == 'Flexible':
                flex.append(r)
            elif r['type'] != 'Available':
                fixed.append((a, b))
                if r['type'] == 'Class':
                    events.append((a, b, r['name']))
        events.sort()
        for i, (a, b, code) in enumerate(events):
            if i and a < events[i-1][1]:
                return f"{LABELS[day]} · {events[i-1][2]} overlaps {code}", None
        for a, b, code in days.get(day, []):
            if windows and not any(x <= a and b <= y for x, y in windows):
                return f'{code} outside {LABELS[day]} availability', None
            for r in rules:
                if r['type'] not in ('Available', 'Flexible') and a < r['end'] and b > r['start']:
                    return f"{code} conflicts with {r['name']} on {LABELS[day]}", None
        failure = consecutive(day, events, config.get('gap', 60), config.get('maxRun', 2))
        if failure:
            return failure, None
        if final and (issue := consecutive(day, events, 60)):
            warnings.append(issue)
        reserved = fixed.copy()
        for r in flex:
            # Flexible breaks may share free time. Prefer an internal gap for display.
            duration = r['duration']
            options = list(free_intervals(r['start'], r['end'], occupied + fixed))
            valid = [a for a, b in options if b-a >= duration]
            if not valid:
                return f"No {duration}-minute {r['name']} on {LABELS[day]}", None
            a = next((a for a in valid if events and events[0][0] <= a < events[-1][1]), valid[0])
            breaks.append(dict(day=day, start=a, end=a+duration, name=r['name'], index=config['rules'].index(r)))
            reserved.append((a, a+duration))
        if not occupied:
            continue
        first, last = min(occupied)[0], max(occupied)[1]
        load = sum(b-a for a, b in occupied)
        lost = sum(b-a for a, b in free_intervals(first, last, occupied+reserved))
        for key, value in [('classes', len(occupied)), ('minutes', load), ('span', last-first),
                           ('idle', lost if final else 0)]:
            if key in limits and value > limits[key]:
                return f'{LABELS[day]} exceeds daily {key} limit', None
        starts.append(first)
        ends.append(last)
        loads.append(load)
        idle += lost
    if not final:
        return None, None
    metrics = dict(days=len(loads), units=units, idle=idle, minutes=sum(loads),
                   imbalance=max(loads, default=0)-min(loads, default=0),
                   early=sum(1440-x for x in starts), start=sum(starts), late=sum(ends))
    return None, dict(metrics=metrics, warnings=warnings, breaks=breaks)


def solve(catalog, config, seconds=3, *, first_only=False):
    entries = config['entries']
    if any(v < 0 for v in config.get('limits', {}).values()):
        raise ValueError('Use nonnegative workload limits.')
    if not 1 <= len(entries) <= 40 or len({e['code'] for e in entries}) != len(entries):
        raise ValueError('Choose 1–40 different subject codes.')
    gap = config.get('gap', 60)
    if not 1 <= gap <= 1440 or (gap < 60 and not config.get('experimental')):
        raise ValueError('Confirm experimental mode for shorter breaks.')
    if config.get('maxRun', 2) not in (1, 2):
        raise ValueError('Choose one or two consecutive meetings.')
    for r in config.get('rules', []):
        if not (r['days'] and set(r['days']) <= set(DAYS) and
                0 <= r['start'] < r['end'] <= 1440 and
                r['type'] in ('Available','Fixed','Flexible','Commitment','Class')):
            raise ValueError('Check the days and times of each rule.')
        if r['type'] == 'Flexible' and not 0 < r['duration'] <= r['end']-r['start']:
            raise ValueError('Flexible break must fit inside its window.')
    target = config.get('choose', 0)
    electives_count = sum(bool(e.get('elective')) for e in entries)
    if not 0 <= target <= electives_count:
        raise ValueError('Choose a valid number of electives.')
    limit = min(100, max(1, config.get('limit', 10)))
    deadline = monotonic() + seconds
    reasons = Counter()
    groups = []
    preferred = set(config.get('preferred', []))
    excluded = set(config.get('excluded', []))
    for entry in entries:
        code = entry['code']
        options = []
        for s in catalog.get(code, []):
            if entry.get('pin') and s['section'] != entry['pin']:
                continue
            if s['section'] in entry.get('omit', []) or (not s['slots'] and not config.get('full')):
                continue
            teachers = {m['instructor'] for m in s['meetings']}
            if teachers & excluded:
                continue
            failure, _ = inspect_plan([s], config)
            if failure:
                reasons[failure] += 1
            else:
                options.append(s)
        if not options:
            if not catalog.get(code):
                reasons[f'{code} · no offerings found'] += 1
            elif not any(code in reason for reason in reasons):
                reasons[f'{code} · check slots, pin and exclusions'] += 1
        groups.append((entry, options))
    groups.sort(key=lambda pair: (bool(pair[0].get('elective')), len(pair[1])))
    ranked = []
    found = 0
    stopped = False
    chosen = []
    order = PRESETS[config.get('preset', 'Balanced')]
    partial = config.get('partial', False)
    best_coverage = None

    def visit(i, missing, electives):
        nonlocal found, stopped, best_coverage
        if monotonic() >= deadline:
            stopped = True
            return
        if best_coverage and missing > best_coverage[0]:
            return
        if target and (electives > target or electives+len(groups)-i < target):
            return
        if i == len(groups):
            if not chosen:
                return
            failure, result = inspect_plan(chosen, config, True)
            if failure:
                reasons[failure] += 1
                return
            coverage = (missing, -electives)
            if best_coverage is None or coverage < best_coverage:
                best_coverage = coverage
                ranked.clear()
                found = 0
            if coverage != best_coverage:
                return
            found += 1
            picks = {s['code']: s['section'] for s in chosen}
            result.update(picks=picks, omitted=[e['code'] for e in entries if e['code'] not in picks])
            matches = sum(bool(preferred & {m['instructor'] for m in s['meetings']}) for s in chosen)
            score = (-matches, *(result['metrics'][k] for k in order))
            insort(ranked, (score, found, result))
            if len(ranked) > limit:
                ranked.pop()
            return
        entry, options = groups[i]
        elective = bool(entry.get('elective'))
        if not (elective and target and electives == target):
            for section in options:
                chosen.append(section)
                failure, _ = inspect_plan(chosen, config)
                if failure:
                    reasons[failure] += 1
                else:
                    visit(i+1, missing, electives+elective)
                chosen.pop()
                if first_only and found:
                    return
                if stopped or monotonic() >= deadline:
                    stopped = True
                    return
        if not (entry.get('must') or entry.get('pin')) and (partial or (elective and target)):
            visit(i+1, missing + (not elective), electives)

    impossible = any(not options and (e.get('must') or e.get('pin') or
                     (not partial and not (e.get('elective') and target))) for e, options in groups)
    if not impossible:
        visit(0, 0, 0)
    if not found and target and not stopped:
        reasons[f'Cannot fill {target} elective slots with these constraints'] += 1
    suggestions = []
    if not first_only and not found and not stopped:
        for i, r in enumerate(config.get('rules', [])):
            if monotonic() >= deadline or len(suggestions) >= 3:
                break
            trial = dict(config, rules=config['rules'][:i]+config['rules'][i+1:])
            if solve(catalog, trial, min(.15, deadline-monotonic()), first_only=True)['count']:
                suggestions.append(i)
    return dict(results=[x[2] for x in ranked], count=found, complete=not stopped,
                suggestions=suggestions, reasons=[reason for reason, _ in reasons.most_common(6)])
