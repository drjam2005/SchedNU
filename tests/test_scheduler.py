import itertools
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from backend.planner import main, snapshot
from backend.offerings import HEADERS
from backend.scheduler import solve


def section(code, start=None, end=None, day='M', name='A', slots=2, teacher='One'):
    m = dict(day=day, start=start, end=end, instructor=teacher)
    return dict(code=code, section=name, units=3, slots=slots, meetings=[m])


def rule(start, end, kind='Fixed', days='M', duration=60):
    return dict(type=kind, name='Lunch', days=days, start=start, end=end, duration=duration)


def run(*rows, entries=None, **cfg):
    catalog = {}
    for s in rows:
        catalog.setdefault(s['code'], []).append(s)
    return solve(catalog, dict(entries=entries or [dict(code=c) for c in catalog], **cfg))


class ScheduleTests(unittest.TestCase):
    def setUp(self):
        self.a = section('A', 480, 540)
        self.b = section('B', 540, 600)
        self.c = section('C', 660, 720)

    def test_gap(self):
        self.assertEqual(run(self.a, self.b, self.c)['count'], 1)
        self.assertEqual(run(self.a, self.b, section('C', 659, 720))['count'], 0)
        self.assertEqual(run(self.a, section('B', 570, 630), self.c)['count'], 0)
        self.assertEqual(run(self.a, self.b, self.c, gap=61)['count'], 0)
        self.assertEqual(run(self.a, self.b, maxRun=1)['count'], 0)

    def test_occupied_rest_and_day_reset(self):
        self.assertTrue(run(self.a,self.b,self.c,rules=[rule(600,660,'Commitment')])['count'])
        self.assertFalse(run(self.a,self.b,self.c,rules=[rule(600,660,'Class')])['count'])
        self.assertTrue(run(self.a,self.b,section('C',480,540,'T'))['count'])

    def test_experimental(self):
        with self.assertRaises(ValueError):
            run(self.a, gap=30)
        result = run(self.a,self.b,section('C',630,720),gap=30,experimental=True)
        self.assertIn('60 min',result['results'][0]['warnings'][0])
        self.assertFalse(run(self.a,self.b,self.c,gap=30,experimental=True)['results'][0]['warnings'])

    def test_lab(self):
        self.a['meetings'] += self.b['meetings']
        self.assertFalse(run(self.a,section('C',600,660))['count'])
        self.assertFalse(run(self.a,self.b)['count'])

    def test_breaks(self):
        self.assertFalse(run(self.a,rules=[rule(510,570)])['count'])
        self.assertEqual(run(self.a,rules=[rule(510,570),rule(900,960)])['suggestions'],[0])
        self.assertTrue(run(self.a,rules=[rule(540,600)])['count'])
        self.assertFalse(run(self.a,rules=[rule(450,570,'Flexible')])['count'])
        self.assertTrue(run(self.a,rules=[rule(660,840,'Flexible')])['count'])
        self.assertFalse(run(self.a,rules=[rule(510,600,'Available')])['count'])
        self.assertEqual(run(self.a,self.c,rules=[rule(540,660,'Flexible')])['results'][0]['metrics']['idle'],60)

    def test_workload(self):
        for key,val in [('units',5),('classes',1),('minutes',119),('span',239),('idle',119)]:
            self.assertFalse(run(self.a,self.c,limits={key:val})['count'])
        self.assertTrue(run(self.a,self.c,self.b,limits={'idle':60})['count'])

    def test_identical_layout_and_instructors(self):
        a2=section('A',480,540,name='B',teacher='Two')
        self.assertEqual(run(self.a,a2)['count'],2)
        self.assertEqual(run(self.a,a2,preferred=['Two'])['results'][0]['picks']['A'],'B')
        self.assertEqual(run(self.a,a2,excluded=['One'])['count'],1)
        self.assertFalse(run(self.a,a2,entries=[dict(code='A',pin='B',omit=['B'])])['count'])
        self.assertEqual(run(self.a,a2,entries=[dict(code='A',pin='B')])['count'],1)

    def test_priority(self):
        choices=[dict(code='A'),dict(code='B',elective=True)]
        b=section('B',480,540)
        self.assertFalse(run(self.a,b,entries=choices)['count'])
        self.assertEqual(run(self.a,b,entries=choices,partial=True)['results'][0]['omitted'],['B'])
        choices[1]['must']=True
        self.assertEqual(run(self.a,b,entries=choices,partial=True)['results'][0]['omitted'],['A'])
        choices[0]['must']=True
        self.assertFalse(run(self.a,b,entries=choices,partial=True)['count'])

    def test_electives_and_slots(self):
        choices=[dict(code=c,elective=True) for c in 'ABC']
        self.assertEqual(run(self.a,self.b,self.c,entries=choices,choose=2)['count'],3)
        self.assertFalse(run(section('X',slots=0))['count'])
        self.assertTrue(run(section('X',slots=0),full=True)['count'])

    def test_ranking(self):
        late=section('A',780,840,name='Z')
        for preset,winner in [('Early Bird','A'),('Night Owl','Z')]:
            self.assertEqual(run(self.a,late,preset=preset)['results'][0]['picks']['A'],winner)
        self.assertEqual(run(self.a,late,self.b,preset='Compact')['results'][0]['metrics']['idle'],0)

    def test_against_product(self):
        rows=[[section(c,t,t+60,name=str(t)) for t in range(480,781,60)] for c in 'ABC']
        expected=0
        for combo in itertools.product(*rows):
            starts=sorted(s['meetings'][0]['start'] for s in combo)
            if len(set(starts))==3 and starts[-1]-starts[0]>120:
                expected+=1
        self.assertEqual(run(*sum(rows,[]))['count'],expected)
        self.assertFalse(solve({'A':[self.a]},dict(entries=[dict(code='A')]),0)['complete'])

    def test_demo(self):
        catalog=main({'demo':True})['catalog']
        entries=[dict(code=c) for c,v in catalog.items() if v[0]['sample']]
        self.assertTrue(solve(catalog,dict(entries=entries))['count'])

    def test_cache_refresh(self):
        with TemporaryDirectory() as folder:
            path=Path(folder)/'offerings.csv'
            src=','.join(HEADERS)+'\nX,Test,3,A,---,---,---,4'
            path.write_text(src)
            self.assertEqual(snapshot(path.parent),snapshot(path.parent))
            _, revision = snapshot(path.parent)
            path.write_text(src[:-1]+'2')
            with self.assertRaisesRegex(ValueError,'Offerings changed'):
                snapshot(path.parent, revision)
            self.assertEqual(snapshot(path.parent)[0][0]['slots'],2)
            path.write_text('bad')
            with self.assertRaises(ValueError):
                snapshot(path.parent)
