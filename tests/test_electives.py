"""Fictional single-section fixtures for the elective workflow."""
import unittest
from backend.scheduler import solve, replacements


def option(code, kind='course', preference='Neutral', **kw):
    return dict(code=code, kind=kind, preference=preference, **kw)


def course(code, start, day='M', section='A'):
    return dict(code=code, section=section, slots=20, units=3, meetings=[
        dict(day=day, start=start, end=start+60, instructor=None)])


class ElectiveTests(unittest.TestCase):
    def setUp(self):
        self.catalog={c:[course(c,480+i*120)] for i,c in enumerate('RABCDEGH')}
        self.plan=dict(entries=[option('R','required'),*[option(c) for c in 'ABCDE'],
                                option('G','general'),option('H','general')],
                       slots={'course':['CSEC002','CSEC003'],'general':['CSGE001']})

    def test_distinct_before_permutations(self):
        data=solve(self.catalog,dict(self.plan,limit=50))
        page=data['full']
        self.assertEqual((page['distinct'],page['count']),(20,40))
        self.assertEqual(len({tuple(r['picks']) for r in page['results'][:20]}),20)
        self.assertEqual(len({tuple(r['assignments'].items()) for r in page['results']}),40)
        self.assertTrue(data['preliminary']['count'])
        for r in page['results']:
            self.assertEqual(len(r['selected']['course']),2)
            self.assertEqual(len(r['selected']['general']),1)
            self.assertEqual(r['metrics']['units'],12)
            self.assertEqual(len(set(r['assignments'].values())),3)

    def test_unannounced(self):
        p=dict(self.plan,entries=self.plan['entries'][:1])
        data=solve(self.catalog,p)
        self.assertEqual(data['full']['count'],0)
        self.assertEqual(data['preliminary']['results'][0]['picks'],{'R':'A'})
        p['entries'].append(option('UNKNOWN'))
        self.assertEqual(solve(self.catalog,p)['results'][0]['metrics']['units'],3)

    def test_partial_assignment(self):
        data=solve(self.catalog,dict(self.plan,entries=self.plan['entries'][:2]))
        self.assertEqual(data['preliminary']['count'],2)
        self.assertEqual({next(iter(r['assignments'])) for r in data['results']},{'CSEC002','CSEC003'})

    def test_priority_fallback(self):
        for e in self.plan['entries'][1:4]:
            e['preference']='Priority'
        full=solve(self.catalog,self.plan)['full']
        self.assertEqual(full['distinct'],6)
        for c in 'AB':
            self.catalog[c]=[course(c,480)]
        full=solve(self.catalog,self.plan)['full']
        for r in full['results']:
            self.assertIn('C',r['picks'])
            self.assertEqual(len(r['substitutions'][0]['replacements']),1)
        self.catalog['C']=[course('C',480)]
        result=solve(self.catalog,self.plan)['full']['results'][0]
        self.assertEqual(set(result['selected']['course']),{'D','E'})
        self.assertEqual(len(result['substitutions'][0]['replacements']),2)

    def test_pins_and_overpin(self):
        for e in self.plan['entries'][1:4]:
            e['preference']='Priority'
        self.plan['entries'][4]['pin']='A'
        for result in solve(self.catalog,self.plan)['full']['results']:
            self.assertIn('D',result['picks'])
        self.plan['entries'][4]['pin']='missing'
        self.assertFalse(solve(self.catalog,self.plan)['count'])
        for e in self.plan['entries'][1:3]:
            e['pin']='A'
        with self.assertRaises(ValueError):
            solve(self.catalog,self.plan)

    def test_dormant_pool(self):
        self.plan['slots']['course']=[]
        self.plan['entries'][1]['pin']='missing'
        self.assertEqual(solve(self.catalog,self.plan)['full']['distinct'],2)

    def test_unique_codes(self):
        for c in ['CSEC002','A','R']:
            with self.assertRaises(ValueError):
                solve(self.catalog,dict(self.plan,entries=self.plan['entries']+[option(c,'general')]))

    def test_required_first_and_maximize(self):
        p=dict(self.plan,partial=True,entries=[option('R','required'),option('A'),option('G','general')])
        self.catalog['R'][0]['meetings'].append(self.catalog['G'][0]['meetings'][0])
        self.catalog['A']=[course('A',480)]
        self.assertEqual(list(solve(self.catalog,p)['results'][0]['picks']),['R'])
        self.assertEqual(set(solve(self.catalog,dict(p,maximize=True))['results'][0]['picks']),{'A','G'})
        del self.catalog['R']
        self.assertFalse(solve(self.catalog,dict(p,partial=False))['count'])

    def test_course_before_general(self):
        self.catalog['G']=[course('G',600)]
        p=dict(self.plan,entries=[option('A'),option('G','general')])
        self.assertEqual(list(solve(self.catalog,p)['results'][0]['picks']),['A'])

    def test_extras_optional(self):
        p=dict(self.plan,extra={'course':1,'general':1})
        self.assertEqual(solve(self.catalog,p)['results'][0]['metrics']['units'],18)
        p['limits']={'units':12}
        self.assertTrue(solve(self.catalog,p)['full']['count'])

    def test_strength(self):
        self.catalog['B']=[course('B',570,day='T')]
        p=dict(entries=[option('R','required'),option('A'),option('B',preference='Preferred')],
               slots=dict(course=['X'],general=[]))
        for mode,winner in [('Schedule first','A'),('Electives first','B'),('Balanced','A')]:
            r=solve(self.catalog,dict(p,strength=mode))['results'][0]
            self.assertIn(winner,r['picks'])

    def test_swap(self):
        self.catalog['C']=[course('C',480)]
        self.catalog['R'].append(course('R',480,'T','B'))
        picks=dict(R='A',A='A',B='A',G='A')
        choices=replacements(self.catalog,self.plan,'A',picks)
        self.assertEqual(choices['C'],'Requires rearrangement')
        self.assertEqual(choices['D'],'Fits now')
        self.assertNotIn('H',choices)
        self.plan['entries'][0]['pin']='A'
        self.assertEqual(replacements(self.catalog,self.plan,'A',picks)['C'],'No compatible section')
