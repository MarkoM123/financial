import unittest

from engine import ASSETS, compute, parse, path, weights


def run(op, **kwargs):
    return compute(dict(op=op, inputs=kwargs))


class Laboratory(unittest.TestCase):
    def test_month_end(self):
        raw = {'r'+k:0 for k in ASSETS}
        b = run('portfolio', years=2, initial=100, monthly=10, fee=0, raiseBy=10,
                inflation=5, **raw)['base']
        self.assertAlmostEqual(b['liquid'][-1],352)
        self.assertAlmostEqual(b['real'][-1],352/1.05**2)

    def test_growth(self):
        d = run('portfolio', years=1, monthly=0, fee=1, rSP=10)
        self.assertAlmostEqual(d['assets']['SP'][-1],10000*1.1*.99)

    def test_weights(self):
        self.assertAlmostEqual(sum(weights(parse({'wSP':99})).values()),1)
        with self.assertRaises(ValueError):
            run('portfolio',**{'w'+k:0 for k in ASSETS})

    def test_simultaneous_events(self):
        p = parse(dict(initial=100,cash=20,monthly=10,drop=50,crashAt=1,jobAt=1,
                       duration=1, costAt=1,cost=60,living=20,rSP=0,fee=0))
        d = path(p,{'SP':1},['cost','job','crash'])
        self.assertEqual(d['loss'],50)
        self.assertEqual(d['sold'],50)
        self.assertEqual(d['missing'][:4],[0,10,0,0])
        self.assertEqual(d['net'][:4],[120,-10,0,10])
        self.assertEqual(d['skipped'],10)

    def test_bank(self):
        p = parse(dict(drop=100,crashAt=1))
        self.assertEqual(path(p,{'BANK':1},['crash'])['loss'],0)
        self.assertEqual(path(p,{'BANK':.4,'SP':.6},['crash'])['loss'],6000)

    def test_reserve(self):
        d = run('stress',years=1,cash=300,cost=200,costAt=2)
        self.assertEqual(d['all']['sold'],0)
        self.assertEqual(d['all']['reserve'][-1],100)
        self.assertEqual(d['job']['net'],d['base']['net'])

    def test_history(self):
        d = run('history', start=2006, monthly=0)
        self.assertNotIn('Mix',d['series'])
        self.assertEqual(len(d['series']['USA']['balance']),21)
        self.assertAlmostEqual(d['series']['WTI']['index'][-1],100*57.97/59.41)
        self.assertAlmostEqual(d['series']['SP']['drawdown'][3],-37)
        self.assertAlmostEqual(d['series']['USA']['index'][-1],100*327.041/180.11)

    def test_one_year(self):
        d = run('history',start=2022,end=2022,initial=100,monthly=10)['series']
        self.assertAlmostEqual(d['SP']['balance'][-1],201.89)
        self.assertEqual(len(d['Mix']['rates']),1)
        self.assertAlmostEqual(d['Mix']['rates'][0],sum(
            weights(parse({}))[k]*d[k]['rates'][0] for k in weights(parse({}))))

    def test_property(self):
        d = run('property',price=120000,down=0,interest=0,term=10,years=10,
                buy=0,sale=2,maintenance=0,rent=0,growth=0)
        self.assertEqual(d['installment'],1000)
        self.assertEqual(d['extra'],120000)
        self.assertEqual(d['loan'][-1],0)
        self.assertEqual(d['exit'],117600)

    def test_full_cash(self):
        d = run('property',down=100,years=1,maintenance=0,vacancy=12,growth=0)
        self.assertEqual(d['installment'],0)
        self.assertEqual(d['equity'][-1],120000)

    def test_invalid(self):
        for args in ({'start':2025,'end':2019},{'wSP':-1},{'years':2.5},
                     {'monthly':float('inf')},{'rSP':None},{'duration':-1}):
            with self.assertRaises(ValueError):
                run('portfolio',**args)
