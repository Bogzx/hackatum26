"""The prior's input parsers on lines cut from the real files, and the no-evidence default."""

import build_pi as B

CENSUS_LINES = "MARY           2.629  2.629      1\nPATRICIA       1.073  3.702      2\n"
PESEL_FIRST = "IMIĘ_PIERWSZE,PŁEĆ,LICZBA_WYSTĄPIEŃ\nPIOTR,MĘŻCZYZNA,682516\nKRZYSZTOF,MĘŻCZYZNA,631898\n"
PESEL_LAST = "Nazwisko aktualne,Liczba\nNOWAK,98387\nKOWALSKI,66589\n"


def test_census_name_file_gives_each_name_its_share_so_common_names_get_a_high_prior():
    shares = B.census_shares(CENSUS_LINES)
    assert abs(shares["mary"] - 0.02629) < 1e-12
    assert abs(shares["patricia"] - 0.01073) < 1e-12


def test_pesel_csvs_of_both_layouts_give_counts_so_polish_names_get_a_prior():
    assert B.pesel_counts(PESEL_FIRST) == {"piotr": 682516, "krzysztof": 631898}
    assert B.pesel_counts(PESEL_LAST) == {"nowak": 98387, "kowalski": 66589}


def test_a_word_with_no_evidence_gets_the_default_so_unknown_words_are_not_pushed_towards_readable():
    assert B.prior(0.0, 0.0) == B.DEFAULT
    assert B.prior(1e-3, 1e-5) > 0 > B.prior(0.0, 1e-3)
