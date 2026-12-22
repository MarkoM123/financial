"""Mesečna simulacija u EUR. Svi ulazni procenti su u procentnim poenima."""
from costs import Orders
from math import isfinite, prod, expm1, log1p
from dataclasses import dataclass, asdict, replace


@dataclass(frozen=True)
class Inputs:
    years: int = 20
    budget: float = 1500
    saved: float = 30000
    old: float = 90000
    new: float = 180000
    rent: float = 450
    lease: float = 600
    interest: float = 5
    term: int = 20
    reserve: float = 15000
    budget_growth: float = 0
    growth: float = 2
    new_growth: float = 2
    rents: float = 2
    leases: float = 2
    vacancy: int = 1
    costs: float = .8
    tax_rent: float = 15
    sale: float = 0
    buy: float = 0
    sale_tax: float = 0
    ltv: float = 80
    inflation: float = 2
    equity: float = 8
    world: float = 7
    bond: float = 3
    gold: float = 4
    deposit: float = 2
    resetYear: int = 0
    renewal: float = 2
    weight: float = 60
    fee: float = 0
    ter: float = .07
    commission: float = .05
    minimum: float = 1.25
    fx: float = 0
    capital: float = 15
    exempt: int = 10
    asset: int = 0
    shock: int = 5
    loss: float = 30
    expense: float = 10000
    job: int = 6
    living: float = 0


NAMES = {'A':'Prodaja i zakup', 'B':'Izdavanje i zakup', 'BR':'Izdavanje uz rezervu',
         'C':'Dva stana', 'D':'Kupovina posle prodaje', 'DR':'Kupovina uz rezervu',
         'E':'Ostanak u stanu', 'F':'Izdavanje uz deo štednje'}
ASSETS = ['S&P 500','Globalne akcije','Obveznice','Zlato','Depozit','Akcije + obveznice']
SP = [15.79,5.49,-37,26.46,15.06,2.11,16,32.39,13.69,1.38,11.96,21.83,
      -4.38,31.49,18.4,28.71,-18.11,26.29,25.02,17.88]
HISTORY = {'S&P 500':SP, 'ACWI':[18.38,-18.27,22.22,17.41,22.43],
           'AGG':[-1.67,-13.06,5.58,1.37,7.19], 'IAU':[-3.99,-.69,13.52,26.28,64.60]}


def parse(raw):
    if not isinstance(raw,dict):
        raise ValueError('Proveri ulazne podatke.')
    defaults = asdict(Inputs())
    for k,x in raw.items():
        if k not in defaults or type(x) not in (int,float) or not isfinite(x):
            raise ValueError('Nedozvoljen unos.')
        if type(defaults[k]) is int:
            if x != int(x):
                raise ValueError('Za trajanje koristi cele brojeve.')
            x = int(x)
        lo,hi=0,100
        if k in ('old','new','saved','rent','lease','budget','reserve','minimum','sale_tax','expense','living'):
            hi=1e9
        if k in ('old','new'): lo=1
        if k in ('years','term','shock'): lo,hi=1,50
        if k in ('growth','new_growth','rents','leases','equity','world','bond','gold','deposit','renewal','budget_growth','inflation'):
            lo,hi=-30,40
        if k=='resetYear': hi=50
        if k=='asset': hi=5
        if k=='vacancy': hi=12
        if k=='job': hi=60
        if k in ('commission','fx','ter','fee'): hi=10
        if not lo<=x<=hi: raise ValueError(f'{k} mora biti u rasponu {lo} do {hi}.')
        defaults[k]=x
    p=Inputs(**defaults)
    if p.reserve>p.saved or p.sale_tax>p.old*(1-p.sale/100):
        raise ValueError('Proveri visinu rezerve i porez pri prodaji.')
    return p


def payment(P,rate,months):
    i=rate/1200
    return P*i/(-expm1(-months*log1p(i))) if i and i*P else P/months


def portfolio(p):
    w=p.weight/100
    mixed = w*(1+p.equity/100)**(1/12)+(1-w)*(1+p.bond/100)**(1/12)
    deposit = p.renewal if p.resetYear==1 else p.deposit
    return [p.equity,p.world,p.bond,p.gold,deposit,100*(mixed**12-1)][p.asset]


def simulate(p,key,stress='',detail=False):
    sold=key in ('A','D','DR')
    buying=key in ('C','D','DR')
    letting=not sold and key!='E'
    renting=not buying and key!='E'
    cash=p.saved if key in ('A','BR','DR','E') else p.reserve if key=='F' else 0
    old=0 if sold else p.old
    new=p.new if buying else 0
    sale_cost=(p.sale_tax+p.old*p.sale/100) if sold else 0
    purchase=new*p.buy/100
    available=p.saved-cash+(p.old if sold else 0)-sale_cost
    loan=balance=max(0,new+purchase-available)
    upfront=max(0,available-new-purchase)
    ann=payment(loan,p.interest,p.term*12)
    leverage=100*loan/new if new else 0
    depo=p.asset==4
    shares = (p.weight/100,1-p.weight/100) if p.asset==5 else (1,)
    orders = Orders(() if depo else shares,p.commission,p.minimum,p.fx)
    fee = orders.fee
    fees=fee(upfront)
    fund=upfront-fees
    # Mesec kupovine, nabavna vrednost, broj jedinica
    price=1.
    lots=[[0,fund,fund]] if fund else []
    peak_gap=gap=withdraw=paid=received=interest=principal=charges=installments=0
    invested=upfront
    data=[]
    annual=[]
    longest=0
    inc=(1+p.growth/100)**(1/12)
    inc2=(1+p.new_growth/100)**(1/12)
    R=portfolio(p)
    shock=12*min(p.shock,p.years)
    end=12*p.years
    def point(t):
        net=fund+old+new+cash-balance-gap
        return [t//12,net,net/(1+p.inflation/100)**(t/12),fund,old+new,balance,cash,gap]
    annual.append(point(0))
    for m in range(1,end+1):
        y=(m-1)//12
        income=p.budget*(1+p.budget_growth/100)**y
        if stress in ('job','combo') and shock<=m<shock+p.job:
            income=-p.living
        if stress in ('bill','combo','forced') and m==shock: income-=p.expense
        c=(old+new)*p.costs/1200
        if stress=='property' and m>shock:
            old*=1.01**(1/12)
            new*=1.01**(1/12)
        else:
            old*=inc
            new*=inc2
        if stress=='property' and m==shock:
            old*=.85
            new*=.85
        lease=p.lease*(1+(.05 if stress=='fast' else p.leases/100))**y if renting else 0
        vacant=max(6,p.vacancy) if stress=='empty' and y==shock//12-1 else p.vacancy
        gross=p.rent*(1+p.rents/100)**y*(1-vacant/12) if letting else 0
        if stress=='rentcut': gross*=.8
        tax=gross*p.tax_rent/100
        it=balance*p.interest/1200
        due=min(balance+it,ann) if m<p.term*12 else balance+it
        balance=max(0,balance-(due-it))
        paid+=lease
        received+=gross
        charges+=tax+c
        interest+=it
        principal+=due-it
        installments+=due
        flow=income+gross-tax-lease-c-due
        if m==1:first=flow
        if m<=12:longest+=flow
        rate = p.renewal if depo and p.resetYear and y+1>=p.resetYear else R
        if stress=='low' and y<10:
            raw = 1.02**(1/12)
        elif p.asset==5:
            w = p.weight/100
            raw = w*(1+p.equity/100)**(1/12)+(1-w)*(1+p.bond/100)**(1/12)
        else:
            raw = (1+rate/100)**(1/12)
        growth=raw if depo else raw*(1-p.ter/100)**(1/12)
        growth*=(1-p.fee/100)**(1/12)
        if not depo and ((stress in ('crash','combo','forced') and m==shock)
                         or (stress=='crash10' and m==120) or (stress=='crash5' and m==60)):
            growth*=1-p.loss/100
        if growth==0:
            # A total loss cancels existing units. Later purchases start afresh.
            lots.clear()
            price=1.
        else:
            price*=growth
        fund*=growth
        buy=sell=comm=0
        if flow>=0:
            repay=min(flow,gap)
            gap-=repay
            buy=flow-repay
            comm=fee(buy)
            invested+=buy
            fund+=buy-comm
            if detail and buy>comm:lots.append([m,buy-comm,(buy-comm)/price])
        else:
            use=min(cash,-flow)
            cash-=use
            need=-flow-use
            if need>0:
                # Bruto prodaja pokriva i izlaznu proviziju.
                sell,comm=orders.sale(fund,need)
                gap+=max(0,need-sell+comm)
                if detail:
                    units=sell/price
                    while units>1e-10 and lots:
                        _,base,num=lots[0]
                        if units>=num:
                            lots.pop(0)
                            units-=num
                        else:
                            lots[0][1]=base*(1-units/num)
                            lots[0][2]-=units
                            break
                fund-=sell
                withdraw+=sell
        peak_gap=max(peak_gap,gap)
        fees+=comm
        if detail:
            data.append([m,income,lease,gross,tax,c,due,it,due-it,balance,flow,buy,sell,comm,
                         fund,old,new,cash,gap,point(m)[1]])
        if m%12==0:annual.append(point(m))
    net=annual[-1][1]
    est_tax=0
    if detail and not depo:
        est_tax=sum(max(0,num*price-base)*p.capital/100 for date,base,num in lots
                    if not p.exempt or end-date<12*p.exempt)
    return dict(key=key,net=net,real=annual[-1][2],fund=fund,cash=cash,old=old,new=new,
                debt=balance,loan=loan,down=(p.new if buying else 0)+purchase-loan,ltv=leverage,limit=leverage>p.ltv+1e-7,
                missing=max(0,loan-p.ltv*p.new/100),fees=fees,init=upfront,first=first,year1=longest,
                paid=paid,received=received,interest=interest,principal=principal,charges=charges,
                ann=ann,invested=invested,gap=gap,peak_gap=peak_gap,withdraw=withdraw,annual=annual,rows=data,
                costs=sale_cost+purchase,tax=est_tax,liquidated=net-est_tax-fee(fund))


def matrix(p,mode):
    def row(label,q,stress=''):
        return [label]+[simulate(q,k,stress)['net'] for k in NAMES]
    if mode=='stress':
        tests=[row('Bez šoka',p)]
        for code,label in [('crash','Pad portfolija'),('crash5','Pad u 5. godini'),('crash10','Pad u 10. godini'),
          ('low','Prvih 10 g. po 2%'),('property','Stanovi −15%, zatim +1%'),
          ('empty','6 praznih meseci'),('rentcut','Prihod od zakupa −20%'),('fast','Lični zakup +5% godišnje'),
          ('bill','Vanredni izdatak'),('job','Gubitak prihoda'),('forced','Pad i izdatak'),('combo','Pad, izdatak i gubitak prihoda')]:
            if code in ('crash5','crash10') and p.years<int(code[5:]): continue
            tests.append(row(label,p,code))
        return tests
    if mode=='assets':
        return [row(name,replace(p,asset=i)) for i,name in enumerate(ASSETS)]
    if mode=='rates':
        return [row(f'{x}% godišnje',replace(p,asset=0,equity=x)) for x in (4,6,8,10,10.9)]
    if mode=='property':
        return [row(f'Stan {g}% · Kirije {h}%',replace(p,growth=g,new_growth=g,rents=h,leases=h))
                for g in (0,1,2,3) for h in (0,2,3)]
    if mode=='vacancy':
        return [row(f'Prazno {v} mes.',replace(p,vacancy=v)) for v in (0,1,2,6)]
    raise ValueError('Nepoznata matrica.')


def thresholds(p):
    def solve(a,b,field,hi):
        def diff(x):
            q=replace(p,**{field:x})
            return simulate(q,a)['net']-simulate(q,b)['net']
        lo=0
        start=diff(0)
        stop=diff(hi)
        if abs(start)<.00001 and abs(stop)<.00001:return None
        if start*stop>0:return None
        if abs(start)<.00001:return 0
        for _ in range(25):
            mid=(lo+hi)/2
            if diff(mid)*start>0:lo=mid
            else:hi=mid
        return (lo+hi)/2
    return [[a+' / '+b,solve(a,b,field,hi),field] for a,b,field,hi in [
      ('A','D','equity',30),('A','B','equity',30),('A','BR','equity',30),('B','C','equity',30),
      ('BR','A','rent',max(3000,p.old/50)),('C','D','rent',max(3000,p.old/50))]]
