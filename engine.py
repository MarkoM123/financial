"""General investment laboratory. Money is in the selected scenario's units."""
from math import isfinite
from costs import Orders
from model import HISTORY, payment


def changes(prices):
    return [100 * (b/a - 1) for a, b in zip(prices, prices[1:])]


# December monthly observations, 2005–2025. Sources linked in the UI.
oil = changes([59.41,61.96,91.69,41.12,74.47,89.15,98.56,87.86,97.63,59.29,
               37.19,51.97,57.88,49.52,59.88,47.02,71.71,76.44,71.90,70.12,57.97])
houses = changes([180.110,183.228,173.337,152.543,146.666,140.622,135.155,
                  143.859,159.277,166.447,175.088,184.375,195.809,204.664,
                  212.194,234.308,278.508,294.181,310.850,323.273,327.041])
fund = 'https://www.ishares.com/us/products/'
# Name, assumed return, historical series, source
ASSETS = {
    'SP': ('S&P 500',7,HISTORY['S&P 500'],'https://www.slickcharts.com/sp500/returns/details'),
    'ACWI': ('Globalne akcije',6,HISTORY['ACWI'],fund+'239600/ishares-msci-acwi-etf'),
    'EEM': ('Tržišta u razvoju',6,[-3.72,-20.55,8.90,6.94,33.34],fund+'239637/ishares-msci-emerging-markets-etf'),
    'AGG': ('Obveznice',3,HISTORY['AGG'],fund+'239458/ishares-core-u-s-aggregate-bond-etf-agg'),
    'IAU': ('Zlato · IAU',4,HISTORY['IAU'],fund+'239561/ishares-gold-trust-fund'),
    'SLV': ('Srebro · SLV',3,[-13.25,3.19,-1.14,20.89,147.86],fund+'239855/ishares-silver-trust-fund'),
    'WTI': ('WTI spot',2,oil,'https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=RWTC&f=M'),
    'IYR': ('Fond nekretnina',5,[38.69,-25.46,11.86,4.48,3.38],fund+'239520/ishares-us-real-estate-etf'),
    'USA': ('Kuće SAD · indeks',3,houses,'https://fred.stlouisfed.org/series/CSUSHPINSA'),
    'BANK': ('Depozit',2,[],None),
    'X': ('Sopstveni instrument',5,[],None),
}
# default, lower bound, upper bound
FIELDS = {
    'ter': (0,0,10), 'commission': (0,0,10), 'minimum': (0,0,1e6), 'fx': (0,0,10),
    'resetYear': (0,0,50), 'renewal': (2,-90,60),
    'initial': (10000,0,1e9), 'monthly': (250,0,1e7), 'years': (15,1,50),
    'inflation': (2,-10,30), 'fee': (0.2,0,10), 'raiseBy': (0,-20,25),
    'cash': (3000,0,1e9), 'drop': (35,0,100), 'crashAt': (25,1,600),
    'jobAt': (30,1,600), 'duration': (6,0,120), 'living': (900,0,1e7),
    'costAt': (36,1,600), 'cost': (4000,0,1e9),
    'start': (2021,2006,2025), 'end': (2025,2006,2025),
    'price': (120000,1,1e9), 'down': (25,0,100), 'term': (20,1,50),
    'interest': (4,0,40), 'rent': (650,0,1e7), 'vacancy': (1,0,12),
    'maintenance': (1,0,30), 'growth': (3,-30,30), 'tax': (10,0,100),
    'buy': (3,0,30), 'sale': (2,0,30)
}
for key, (_, rate, _, _) in ASSETS.items():
    FIELDS['w'+key] = ({'ACWI':50,'AGG':20,'IAU':15,'IYR':10,'WTI':5}.get(key,0),0,100)
    FIELDS['r'+key] = (rate,-90,60)
DEFAULTS = {k:v[0] for k,v in FIELDS.items()}


def parse(raw):
    if not isinstance(raw,dict) or raw.keys()-FIELDS.keys():
        raise ValueError('Nepoznat format plana.')
    p = DEFAULTS | raw
    for k,x in p.items():
        _,lo,hi = FIELDS[k]
        if type(x) not in (int,float) or not lo<=x<=hi or not isfinite(x):
            raise ValueError(f'{k} • unesi vrednost između {lo} i {hi}.')
    for k in 'resetYear years term start end crashAt jobAt duration costAt vacancy'.split():
        if int(p[k]) != p[k]:
            raise ValueError('Za mesece i godine koristi cele brojeve.')
        p[k] = int(p[k])
    if p['start']>p['end']:
        raise ValueError('Početak perioda mora biti pre kraja ili u istoj godini.')
    return p


def weights(p):
    total = sum(p['w'+k] for k in ASSETS)
    if total < 1e-10:
        raise ValueError('Dodaj bar jedan instrument u portfolio.')
    return {k:p['w'+k]/total for k in ASSETS if p['w'+k]}


def orders(p,w):
    return Orders(tuple(v for k,v in w.items() if k!='BANK'),
                  p['commission'],p['minimum'],p['fx'])


def factors(p,w,m):
    """Gross, after TER, after platform. Reset occurs at start of the year."""
    renewal = p['resetYear'] and m > (p['resetYear']-1)*12
    bank = w.get('BANK',0)*(1+p['renewal' if renewal else 'rBANK']/100)**(1/12)
    other = sum(v*(1+p['r'+k]/100)**(1/12) for k,v in w.items() if k!='BANK')
    after_ter = bank + other*(1-p['ter']/100)**(1/12)
    return bank+other, after_ter, after_ter*(1-p['fee']/100)**(1/12)


def factor(p,w):
    return factors(p,w,1)[2]


def contribution(p,m):
    return p['monthly']*(1+p['raiseBy']/100)**((m-1)//12)


def path(p,w,events=()):
    trade = orders(p,w)
    paid = p['initial']
    fund_value = trade.buy(paid)
    trading = paid-fund_value
    ter = platform = 0
    cash, gap, sold, loss, skipped = p['cash'], 0, 0, 0, 0
    net, liquid, reserve, missing, invested = [fund_value+cash],[fund_value],[cash],[0],[paid]
    for m in range(1,12*p['years']+1):
        if 'crash' in events and m == p['crashAt']:
            loss = fund_value*(1-w.get('BANK',0))*p['drop']/100
            fund_value -= loss
        gross, adjusted, rate = factors(p,w,m)
        ter += fund_value*(gross-adjusted)
        platform += fund_value*(adjusted-rate)
        fund_value *= rate
        job = 'job' in events and 0<=m-p['jobAt']<p['duration']
        bill = p['living'] if job else 0
        if 'cost' in events and m==p['costAt']:
            bill += p['cost']
        use = min(cash,bill)
        cash -= use
        bill -= use
        withdraw, charge = trade.sale(fund_value,bill)
        trading += charge
        fund_value -= withdraw
        sold += withdraw
        gap += max(0,bill-(withdraw-charge))
        amount = contribution(p,m)
        if job:
            skipped += amount
        else:
            paid += amount
            repay = min(gap,amount)
            gap -= repay
            order = amount-repay
            charge = trade.fee(order)
            trading += charge
            fund_value += max(0,order-charge)
        net.append(fund_value+cash-gap)
        liquid.append(fund_value)
        reserve.append(cash)
        missing.append(gap)
        invested.append(paid)
    return dict(net=net,liquid=liquid,reserve=reserve,missing=missing,invested=invested,
                loss=loss,sold=sold,skipped=skipped,trading=trading,ter=ter,
                platform=platform,exitFee=trade.fee(fund_value))


def history(p,w):
    start,end = p['start'],p['end']
    rates = {k:a[2][start-(2026-len(a[2])):end-2025+len(a[2])] for k,a in ASSETS.items()
             if len(a[2])>=2026-start}
    excluded = [k for k in w if k not in rates]
    if not excluded:
        rates['Mix'] = [sum(w[k]*rates[k][i] for k in w) for i in range(end-start+1)]
    series = {}
    for k,values in rates.items():
        balance = [p['initial']]
        index = [100]
        for r in values:
            balance.append(balance[-1]*(1+r/100)+12*p['monthly'])
            index.append(index[-1]*(1+r/100))
        peak = 100
        drawdown = []
        for level in index:
            peak = max(level, peak)
            drawdown.append(100*(level/peak-1))
        series[k] = dict(balance=balance,index=index,rates=values,drawdown=drawdown,
                         cagr=100*((index[-1]/100)**(1/len(values))-1),
                         mean=sum(values)/len(values))
    return dict(series=series,excluded=excluded)


def property_plan(p,w):
    price = p['price']
    debt = price*(1-p['down']/100)
    seed = price-debt+price*p['buy']/100
    months = p['term']*12
    installment = payment(debt,p['interest'],months)
    trade = orders(p,w)
    equity, loan, alternative, flows = [price-debt],[debt],[trade.buy(seed)],[0]
    rent = p['rent']*(1-p['vacancy']/12)*(1-p['tax']/100)
    side = 0
    extra = 0
    for m in range(1,12*p['years']+1):
        due = installment if m<=months else 0
        debt = max(0,debt*(1+p['interest']/1200)-due) if m<months else 0
        flow = rent-price*p['maintenance']/1200-due
        rate = factors(p,w,m)[2]
        side = side*rate+trade.buy(max(0,flow))
        extra += max(0,-flow)
        alternative.append(alternative[-1]*rate+trade.buy(max(0,-flow)))
        price *= (1+p['growth']/100)**(1/12)
        equity.append(price-debt+side)
        loan.append(debt)
        flows.append(flow)
    return dict(equity=equity,loan=loan,alternative=alternative,flows=flows,seed=seed,
                installment=installment,extra=extra,
                alternativeExit=alternative[-1]-trade.fee(alternative[-1]),
                exit=equity[-1]-price*p['sale']/100-trade.fee(side))


def compute(data):
    p = parse(data.get('inputs',{}))
    w = weights(p)
    op = data.get('op')
    if op=='history':
        return history(p,w)
    if op=='property':
        return property_plan(p,w)
    if op=='stress':
        return {k:path(p,w,events) for k,events in {
            'base':(), 'crash':['crash'], 'job':['job'], 'cost':['cost'],
            'all':['crash','job','cost']}.items()}
    if op=='portfolio':
        base = path(p,w)
        base['real'] = [x/(1+p['inflation']/100)**(m/12) for m,x in enumerate(base['liquid'])]
        return dict(base=base,rate=100*(factor(p,w)**12-1),weights=w,
                    assets={k:path(p,{k:1})['liquid'] for k in ASSETS})
    raise ValueError('Nepoznat prikaz.')
