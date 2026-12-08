from pac.planner import pac_amounts, split_contribution

T = {"WORLD": 0.7, "NDX": 0.2, "NDX2X": 0.1}


def total(buys):
    return round(sum(b.amount for b in buys), 2)


def test_empty_portfolio_follows_targets():
    b = {x.key: x.amount for x in split_contribution({}, T, 150)}
    assert b == {"WORLD": 105.0, "NDX": 30.0, "NDX2X": 15.0}


def test_contribution_goes_to_underweight():
    # NDX2X è crollato: tutto il versamento deve andare a chi è sotto, nessuno sopra riceve
    values = {"WORLD": 700, "NDX": 200, "NDX2X": 20}
    b = {x.key: x.amount for x in split_contribution(values, T, 50)}
    assert set(b) == {"NDX2X"} and b["NDX2X"] == 50


def test_amount_is_preserved_to_the_cent():
    for amount in (1, 33.33, 50, 77.77, 1000):
        assert total(split_contribution({"WORLD": 123.45, "NDX": 67.8}, T, amount)) == round(amount, 2)


def test_small_buys_are_merged():
    b = split_contribution({}, T, 5, min_buy=1.0)  # NDX2X sarebbe 0,50 €
    assert {x.key for x in b} == {"WORLD", "NDX"} and total(b) == 5


def test_never_negative_and_no_sell():
    b = split_contribution({"WORLD": 10_000, "NDX": 0, "NDX2X": 0}, T, 50)
    assert all(x.amount > 0 for x in b)


def test_pac_amounts():
    assert pac_amounts(T, 50) == {"WORLD": 35.0, "NDX": 10.0, "NDX2X": 5.0}
    assert sum(pac_amounts(T, 33).values()) == 33
