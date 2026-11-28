"""The v2 prior's input parsers on lines cut from the real files."""

import csv
import io

import build_pi_v2 as B

MUNICH = "﻿vorname,anzahl,geschlecht\nFelix,89,m\nEmma,81,w\nAaliyah,5 oder weniger,w\n"
LEIPZIG = "1\t!\t9657\n100\tthe\t900000\n101\tThe\t100000\n102\tMarket\t4000\n103\t2023\t50\n"
ELF = (
    '"ELF Code","Country of formation","Country Code (ISO 3166-1)","Jurisdiction of formation",'
    '"Country sub-division code (ISO 3166-2)","Entity Legal Form name Local name","Language",'
    '"Language Code (ISO 639-1)","Entity Legal Form name Transliterated name (per ISO 01-140-10)",'
    '"Abbreviations Local language","Abbreviations transliterated"\n'
    '"2HBR","Germany","DE","","","Gesellschaft mit beschränkter Haftung","German","de",'
    '"Gesellschaft mit beschränkter Haftung","GmbH",""\n'
    '"RBHP","Poland","PL","","","spółka z ograniczoną odpowiedzialnością","Polish","pl",'
    '"spolka z ograniczona odpowiedzialnoscia","Sp. z o.o.",""\n'
)
GLEIF_HEADER = [
    "LEI",
    "Entity.LegalName",
    "Entity.LegalAddress.Country",
    "Entity.LegalForm.EntityLegalFormCode",
]


def test_munich_counts_small_names_too_so_rare_german_given_names_still_get_a_prior():
    assert B.munich_counts(MUNICH) == {"felix": 89, "emma": 81, "aaliyah": B.SMALL_COUNT}


def test_leipzig_words_are_lowercased_and_summed_so_capitalised_uses_count_as_the_same_word():
    counts, total = B.leipzig_counts(io.StringIO(LEIPZIG), {"the", "market"})
    assert counts == {"the": 1000000, "market": 4000}
    assert total == 1004000


def test_legal_form_words_are_not_firm_evidence_so_polish_z_and_o_stay_ordinary_words():
    forms = B.legal_form_tokens(csv.DictReader(io.StringIO(ELF)))
    rows = iter(
        [
            GLEIF_HEADER,
            ["1", "Corner Market Sp. z o.o.", "PL", "RBHP"],
            ["2", "Bäckerei Studio GmbH", "DE", "8888"],
        ]
    )
    out = B.firm_counts(rows, {"corner", "market", "z", "o", "sp", "studio", "gmbh"}, forms)
    assert out["pl"] == ({"corner": 1, "market": 1}, 2)
    assert out["de"] == ({"studio": 1}, 2)
