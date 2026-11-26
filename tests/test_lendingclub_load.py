import csv
import importlib.util
from pathlib import Path

import pytest

LOADER = (
    Path(__file__).resolve().parent.parent
    / "projects"
    / "fintech"
    / "lendingclub-grade-returns"
    / "python"
    / "load.py"
)

HEADER = (
    "id,member_id,loan_amnt,funded_amnt,funded_amnt_inv,term,int_rate,installment,grade,sub_grade,"
    "emp_title,emp_length,home_ownership,annual_inc,verification_status,issue_d,loan_status,url,"
    "desc,purpose,title,zip_code,addr_state,dti,delinq_2yrs,earliest_cr_line,inq_last_6mths,"
    "mths_since_last_delinq,mths_since_last_record,open_acc,pub_rec,revol_bal,revol_util,total_acc,"
    "out_prncp,out_prncp_inv,total_pymnt,total_pymnt_inv,total_rec_prncp,total_rec_int,"
    "total_rec_late_fee,recoveries,collection_recovery_fee,last_pymnt_d,last_pymnt_amnt,"
    "last_credit_pull_d,pub_rec_bankruptcies"
).split(",")


def load_module():
    spec = importlib.util.spec_from_file_location("lc_load", LOADER)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def write_csv(path: Path, header: list[str], rows: list[dict]) -> None:
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=header)
        writer.writeheader()
        writer.writerows(rows)


def row(loan_id: str, **overrides) -> dict:
    base = {name: "x" for name in HEADER}
    base.update(id=loan_id, desc="line one, with comma\nand a newline", grade="C")
    base.update(overrides)
    return base


def test_slim_csv_drops_identifying_columns(tmp_path):
    lc = load_module()
    src, dest = tmp_path / "in.csv", tmp_path / "out.csv"
    write_csv(src, HEADER, [row("1"), row("2", grade="A")])

    assert lc.slim_csv(src, dest) == 2

    with dest.open(newline="", encoding="utf-8") as handle:
        out = list(csv.DictReader(handle))
    assert len(out) == 2
    assert not set(lc.EXCLUDED_COLUMNS) & set(out[0].keys())
    assert len(out[0]) == 41
    assert [r["id"] for r in out] == ["1", "2"]
    assert out[1]["grade"] == "A"


def test_slim_csv_missing_column_raises(tmp_path):
    lc = load_module()
    src = tmp_path / "in.csv"
    header = [name for name in HEADER if name != "desc"]
    write_csv(src, header, [{name: "x" for name in header}])

    with pytest.raises(ValueError, match="desc"):
        lc.slim_csv(src, tmp_path / "out.csv")
