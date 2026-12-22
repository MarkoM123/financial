"""Independent reference calculations for charges, returns and exceptional flows."""
import unittest

from costs import Orders
from engine import ASSETS, compute, parse, path, property_plan
from model import Inputs, simulate


class Audit(unittest.TestCase):
    def test_minimum_per_order_and_fx(self):
        orders = Orders((.6,.4),1,5,2)
        self.assertAlmostEqual(orders.fee(1000),6+5+20)
        self.assertAlmostEqual(orders.fee(100),5+5+2)
        self.assertEqual(orders.buy(1),0)
        self.assertEqual(orders.fee(0),0)
        gross,charge=orders.sale(10,20)
        self.assertEqual(gross,10)
        self.assertAlmostEqual(charge,4+5+6*.02)
        self.assertEqual(orders.sale(10,0),(0,0))

    def test_net_sale(self):
        for shares in [(1,),(.2,.8),(.1,.2)]:
            order=Orders(shares,1,3,.5)
            for need in [1,100,500,3000]:
                gross,charge=order.sale(10000,need)
                self.assertAlmostEqual(gross-charge,need)
                self.assertAlmostEqual(charge,order.fee(gross))

    def test_charges_reconcile(self):
        p=parse(dict(initial=1000,monthly=100,commission=.1,minimum=2,fx=1,
                     rSP=0,ter=1,fee=2,years=1))
        d=path(p,{'SP':1})
        self.assertAlmostEqual(d['trading'],12+12*3)
        self.assertAlmostEqual(d['liquid'][-1]+d['platform']+d['ter']+d['trading'],2200)
        self.assertAlmostEqual(d['exitFee'],d['liquid'][-1]*.011)

    def test_same_monthly_cash_flows(self):
        # Strategy A invests the old property proceeds and the available monthly budget.
        a=simulate(Inputs(old=10000,saved=0,reserve=0,budget=100,lease=0,
                          equity=7,fee=.3,commission=.2,minimum=1,fx=.5,ter=.4,years=2),'A')
        b=path(parse(dict(initial=10000,monthly=100,rSP=7,fee=.3,commission=.2,
                          minimum=1,fx=.5,ter=.4,years=2)),{'SP':1})
        self.assertAlmostEqual(a['fund'],b['liquid'][-1])
        self.assertAlmostEqual(a['fees'],b['trading'])

    def test_deposit_reset_both_modules(self):
        p=parse(dict(years=2,monthly=0,rBANK=5,resetYear=2,renewal=1,ter=3,
                     fx=3,commission=5,minimum=90,fee=0))
        d=path(p,{'BANK':1})
        self.assertAlmostEqual(d['liquid'][12],10500)
        self.assertAlmostEqual(d['liquid'][24],10605)
        self.assertEqual(d['trading']+d['ter']+d['exitFee'],0)
        a=simulate(Inputs(old=10000,asset=4,years=2,deposit=5,resetYear=2,
                          renewal=1,budget=0,lease=0),'A')
        self.assertAlmostEqual(a['fund'],10605)

    def test_property_entry_and_exit(self):
        p=parse(dict(years=1,price=10000,down=100,fee=0,rSP=0,rent=0,buy=0,
                     sale=0,growth=0,maintenance=0,commission=1,fx=1))
        d=property_plan(p,{'SP':1})
        self.assertAlmostEqual(d['alternativeExit'],10000*.98**2)
        self.assertEqual(d['exit'],10000)

    def test_shortfall_includes_exit_charge(self):
        p=parse(dict(initial=100,monthly=0,years=1,cash=0,fee=0,rSP=0,
                     minimum=5,costAt=1,cost=120))
        d=path(p,{'SP':1},['cost'])
        self.assertEqual(d['sold'],95)
        self.assertEqual(d['trading'],10)
        self.assertEqual(d['missing'][-1],30)

    def test_total_loss_then_new_units(self):
        d=simulate(Inputs(years=2,shock=1,loss=100,lease=0,budget=100,ter=0,
                          equity=0,minimum=0,commission=0),'A','crash',True)
        self.assertEqual(d['fund'],1300)
        self.assertEqual(d['tax'],0)

    def test_statistics_exclude_investor_cash_flows(self):
        d=compute(dict(op='history',inputs=dict(start=2007,end=2008,monthly=900,
                       fx=5,ter=5,fee=5,minimum=40)))
        s=d['series']['SP']
        self.assertAlmostEqual(s['mean'],(5.49-37)/2)
        self.assertAlmostEqual(s['cagr'],100*((1.0549*.63)**.5-1))
        self.assertEqual(sum(len(a[2]) for a in ASSETS.values()),90)
        self.assertNotIn('Mix',d['series'])

    def test_old_inputs_and_new_ranges(self):
        self.assertEqual(parse({})['resetYear'],0)
        for bad in ({'resetYear':2.5},{'commission':-1},{'minimum':-1},
                    {'fx':11},{'ter':float('nan')},{'renewal':-100}):
            with self.assertRaises(ValueError):
                parse(bad)
