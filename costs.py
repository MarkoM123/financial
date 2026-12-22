"""Order costs for a fixed target mix. Cash amounts include trading costs."""
from dataclasses import dataclass


@dataclass(frozen=True)
class Orders:
    shares: tuple
    commission: float
    minimum: float
    fx: float

    def fee(self, amount):
        if amount <= 0 or not (self.minimum or self.commission or self.fx):
            return 0.0
        return sum(min(x, max(self.minimum, x*self.commission/100) + x*self.fx/100)
                   for share in self.shares if (x := share*amount) > 0)

    def buy(self, amount):
        return max(0, amount-self.fee(amount))

    def sale(self, balance, need):
        """Smallest proportional gross sale sufficient for the net cash need."""
        if need <= 0 or balance <= 0:
            return 0.0, 0.0
        if balance-self.fee(balance) <= need:
            gross = balance
        elif self.fee(need) == 0:
            gross = need
        else:
            # Different instruments can cross the minimum at different sizes.
            upper = (need + len(self.shares)*self.minimum)/(1-(self.commission+self.fx)/100)
            low, gross = need, min(balance,upper)
            for _ in range(64):
                mid = (low+gross)/2
                if mid-self.fee(mid) < need:
                    low = mid
                else:
                    gross = mid
        return gross, self.fee(gross)
