"""Pure local section search. Times are integer minutes, intervals half-open."""
from bisect import insort
from collections import Counter, defaultdict
from time import monotonic
from itertools import permutations
from math import perm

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
    legacy = 'slots' not in config
    if legacy:
        # Existing non-UI clients can still submit one choose-N list.
        n = sum(bool(e.get('elective')) for e in entries)
        target = config.get('choose') or n
        if not 0 <= target <= n:
            raise ValueError('Choose a valid number of electives.')
        entries = [dict(e, kind='course' if e.get('elective') else 'required') for e in entries]
        slots = dict(course=[f'#{i}' for i in range(target)], general=[])
    else:
        slots = config['slots']
    pools = ('course', 'general')
    required = [e['code'] for e in entries if e.get('kind','required') == 'required']
    placeholders = [code for k in pools for code in slots[k]]
    codes = [e['code'] for e in entries] + placeholders
    if not 1 <= len(required)+len(placeholders) <= 40 or len(entries)>800:
        raise ValueError('Choose 1–40 requirements and up to 800 candidate subjects.')
    if len(set(codes)) != len(codes) or any(not c.strip() for c in codes):
        raise ValueError('Each code must belong to only one category.')
    if any(e.get('kind','required') not in ('required', *pools) for e in entries):
        raise ValueError('Unknown subject type.')
    targets = {}
    for k in pools:
        extra = config.get('extra', {}).get(k, 0)
        if type(extra) is not int or not 0 <= extra <= 40:
            raise ValueError('Additional electives must be whole numbers from 0 to 40.')
        targets[k] = len(slots[k])+extra if slots[k] else 0
        if targets[k] and sum(bool(e.get('pin') or e.get('must')) for e in entries if e.get('kind') == k) > targets[k]:
            raise ValueError(f'Too many pinned {k} subjects. Unpin a section or raise the target.')
    entries = [e for e in entries if e.get('kind','required')=='required' or targets[e['kind']]]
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
    limit = min(100, max(1, config.get('limit', 10)))
    deadline = monotonic() + seconds
    reasons = Counter()
    groups = []
    preferred = set(config.get('preferred', []))
    excluded = set(config.get('excluded', []))
    for entry in entries:
        code = entry['code']
        options = []
        for s in ([] if entry.get('paused') else catalog.get(code, [])):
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
    def category(e):
        return e.get('kind', 'required')

    def mandatory(e):
        return e.get('pin') or e.get('must') or (category(e)=='required' and not partial)

    partial = config.get('partial', False)
    groups.sort(key=lambda pair: (not bool(mandatory(pair[0])),
                                 ('required', *pools).index(category(pair[0])),
                                 pair[0].get('preference') != 'Priority', len(pair[1])))
    buckets = {kind: Ranking(limit) for kind in ('complete', 'preliminary')}
    chosen = []
    selected = {k: [] for k in pools}
    meta = {e['code']: e for e in entries}
    priority = {k: [e['code'] for e in entries if category(e)==k and e.get('preference')=='Priority']
                for k in pools}
    stopped = False
    order = PRESETS[config.get('preset', 'Balanced')]

    def record():
        missing = [c for c in required if not any(s['code']==c for s in chosen)]
        deficits = [max(0, len(slots[k])-len(selected[k])) for k in pools]
        if legacy and deficits[0] and (not partial or config.get('choose')):
            return
        if not chosen and (legacy or not placeholders):
            return
        incomplete = bool(missing or any(deficits))
        priority_count = sum(c in priority[k] for k in pools for c in selected[k])
        coverage = (len(missing), *deficits)
        if config.get('maximize'):
            coverage = (sum(coverage), *coverage)
        extra_count = sum(max(0, len(selected[k])-len(slots[k])) for k in pools)
        coverage += (-priority_count, -extra_count)
        bucket = buckets['preliminary' if incomplete else 'complete']
        if bucket.best is not None and coverage > bucket.best:
            return
        failure, result = inspect_plan(chosen, config, True)
        if failure:
            reasons[failure] += 1
            return
        picks = {s['code']: s['section'] for s in chosen}
        soft = sum(meta[c].get('preference')=='Preferred' for c in picks)
        teachers = sum(bool(preferred & {m['instructor'] for m in s['meetings']}) for s in chosen)
        metrics = tuple(result['metrics'][key] for key in order)
        pos = {'Schedule first':len(metrics), 'Balanced':1, 'Electives first':0}[config.get('strength','Balanced')]
        score = (-teachers, *metrics[:pos], -soft, *metrics[pos:])
        substitutions = []
        for k in pools:
            unused = [c for c in priority[k] if c not in picks]
            others = [c for c in selected[k] if c not in priority[k]]
            if unused and others:
                substitutions.append(dict(kind=k, unused=unused, replacements=others[:len(unused)]))
        result.update(picks=picks, omitted=missing, selected={k:list(v) for k,v in selected.items()},
                      substitutions=substitutions, preliminary=incomplete)
        if legacy:
            result['omitted'] = [c for c in meta if c not in picks]
        multiplicity = 1
        if not legacy:
            for k in pools:
                a, b = len(slots[k]), len(selected[k])
                multiplicity *= perm(max(a,b), min(a,b))
        bucket.add(coverage, score, result, multiplicity)

    def visit(i):
        nonlocal stopped
        if monotonic() >= deadline:
            stopped = True
            return
        # Skip an entire filled pool without branching over its unused alternatives.
        while i < len(groups):
            e, options = groups[i]
            k = category(e)
            if k=='required' or len(selected[k]) < targets[k]:
                break
            if mandatory(e):
                return
            i += 1
        if i == len(groups):
            record()
            return
        for section in options:
            chosen.append(section)
            if k in pools:
                selected[k].append(e['code'])
            failure, _ = inspect_plan(chosen, config)
            if failure:
                reasons[failure] += 1
            else:
                visit(i+1)
            chosen.pop()
            if k in pools:
                selected[k].pop()
            if stopped or (first_only and any(b.count for b in buckets.values())):
                return
        if not mandatory(e):
            visit(i+1)

    if not any(not options and mandatory(e) for e,options in groups):
        visit(0)
    suggestions = []
    if not first_only and not any(b.count for b in buckets.values()) and not stopped:
        for i, r in enumerate(config.get('rules', [])):
            if monotonic() >= deadline or len(suggestions) >= 3:
                break
            trial = dict(config, rules=config['rules'][:i]+config['rules'][i+1:])
            if solve(catalog, trial, min(.15, deadline-monotonic()), first_only=True)['count']:
                suggestions.append(i)
    full = buckets['complete'].page(slots, legacy)
    prelim = buckets['preliminary'].page(slots, legacy)
    return dict(**(full if full['count'] else prelim), complete=not stopped, full=full,
                preliminary=prelim, suggestions=suggestions,
                reasons=[reason for reason, _ in reasons.most_common(6)])


def assignments(labels, codes):
    # A missing slot is distinguishable, but missing choices are not.
    if len(codes) >= len(labels):
        for subjects in permutations(codes, len(labels)):
            yield dict(zip(labels, subjects))
    else:
        for places in permutations(labels, len(codes)):
            yield dict(zip(places, codes))


class Ranking:
    """Keep the best coverage tier. Expand permutations only for the visible page."""
    def __init__(self, limit):
        self.limit, self.best, self.count, self.items = limit, None, 0, []

    def add(self, coverage, score, result, multiplicity):
        if self.best != coverage:
            self.best, self.count, self.items = coverage, 0, []
            self.total = 0
        self.count += 1
        self.total += multiplicity
        insort(self.items, (score, self.count, result))
        if len(self.items) > self.limit:
            self.items.pop()

    def page(self, slots, legacy):
        results, variants = [], []
        for _, _, result in self.items:
            def expand(item):
                for a in assignments(slots['course'], item['selected']['course']):
                    for b in assignments(slots['general'], item['selected']['general']):
                        yield dict(item, assignments={**a, **b})
            iterator = expand(result)
            results.append(next(iterator))
            variants.append(iterator)
        if not legacy:
            for iterator in variants:
                while len(results) < self.limit:
                    more = next(iterator, None)
                    if more is None:
                        break
                    results.append(more)
        return dict(results=results, count=self.total if self.count else 0, distinct=self.count)


def replacements(catalog, plan, old, picks):
    """Verify candidates with the selected sections frozen, then allow section changes."""
    entries = {e['code']: e for e in plan['entries']}
    pool = entries[old]['kind']
    if pool == 'required' or entries[old].get('pin') or old not in picks:
        raise ValueError('Choose an unpinned elective.')
    others = [entries[c] for c in picks if c != old]
    statuses = {}
    deadline = monotonic()+3
    for code, candidate in entries.items():
        if candidate['kind'] != pool or code in picks:
            continue
        statuses[code] = 'Unchecked'
        if not catalog.get(code):
            statuses[code] = 'Awaiting offering'
            continue
        for freeze in (True, False):
            if monotonic() >= deadline:
                break
            locked = [dict(e, pin=picks[e['code']]) for e in others] if freeze else others
            trial = dict(plan, entries=[dict(e, kind='required', paused=False) for e in
                                        [*locked, candidate]], partial=False,
                         slots=dict(course=[], general=[]), extra={})
            check = solve(catalog, trial, min(.2, deadline-monotonic()), first_only=True)
            if check['count']:
                statuses[code] = 'Fits now' if freeze else 'Requires rearrangement'
                break
            if not freeze and check['complete']:
                statuses[code] = 'No compatible section'
    return statuses
