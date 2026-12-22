import unittest
from model import Inputs, NAMES, simulate, parse, payment, thresholds, HISTORY, prod
from app import calculate


class TestModel(unittest.TestCase):
    def test_reference(self):
        for k,target in zip(NAMES,[897325,914722,806907,798497,810507,728828,969634,860815]):
            d=simulate(Inputs(),k,detail=True)
            self.assertEqual(round(d['net']),target)
            self.assertAlmostEqual(d['annual'][0][1],120000-{'A':45,'B':15,'F':7.5}.get(k,0))
            self.assertAlmostEqual(d['debt'],0)
            self.assertEqual(len(d['rows']),240)

    def test_basic(self):
        p=Inputs(vacancy=0,growth=0,new_growth=0,rents=0,leases=0,commission=0,
                 tax_rent=0,costs=0,minimum=0,ter=0)
        for k,target in zip(NAMES,[961585,997977,888149,816277,808190]):
            self.assertEqual(round(simulate(p,k)['net']),target)
        monthly=1.08**(1/12)-1
        self.assertAlmostEqual(simulate(p,'A')['fund'],90000*1.08**20+900*(1.08**20-1)/monthly)

    def test_mortgages(self):
        for P,k in [(150000,'C'),(60000,'D')]:
            a=payment(P,5,240)
            self.assertAlmostEqual(sum(a/(1+.05/12)**i for i in range(1,241)),P)
            d=simulate(Inputs(years=5),k)
            self.assertAlmostEqual(d['debt']+d['principal'],P)
            self.assertAlmostEqual(a*60,d['principal']+d['interest'])
        self.assertEqual(payment(120000,0,120),1000)
        self.assertEqual(simulate(Inputs(term=5),'D')['debt'],0)

    def test_thresholds(self):
        roots=thresholds(Inputs())
        self.assertAlmostEqual(roots[0][1],6.55,2)
        self.assertAlmostEqual(roots[4][1],627.83,2)

    def test_stress(self):
        stressed=simulate(Inputs(expense=60000),'C','combo',detail=True)
        self.assertGreater(stressed['peak_gap'],9900)
        self.assertEqual(stressed['peak_gap'],max(row[18] for row in stressed['rows']))
        self.assertEqual(stressed['gap'],0)
        self.assertEqual(simulate(Inputs(),'BR','combo')['withdraw'],0)
        self.assertGreater(simulate(Inputs(),'B','combo')['withdraw'],0)
        self.assertEqual(simulate(Inputs(asset=4),'A','crash')['net'],simulate(Inputs(asset=4),'A')['net'])

    def test_fees(self):
        p=Inputs(sale=2,buy=3)
        self.assertAlmostEqual(simulate(p,'D')['loan'],67200)
        self.assertAlmostEqual(simulate(p,'C')['missing'],11400)
        self.assertAlmostEqual(simulate(p,'A')['init'],88200)
        self.assertGreater(simulate(Inputs(exempt=0),'A',detail=True)['tax'],
                           simulate(Inputs(),'A',detail=True)['tax'])

    def test_history(self):
        self.assertAlmostEqual(prod(1+r/100 for r in HISTORY['S&P 500'])**.05-1,.11,4)

    def test_api(self):
        for op in ('assets','stress','rates','property','vacancy','combo'):
            self.assertTrue(calculate({'op':op}))
        for bad in ({'years':0},{'years':1.5},{'rent':-10},{'budget':float('nan')},
                    {'vacancy':13},{'asset':6},{'extra':'x'}):
            with self.assertRaises(ValueError):parse(bad)


if __name__=='__main__':unittest.main()
