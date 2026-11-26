from pathlib import Path

import pytest

from shared import projects

TEMPLATE = Path(__file__).resolve().parent.parent / "templates" / "project-template"

VALID_YAML = """
title: T
status: draft
summary: S
tools: [SQL]
dataset: {name: N, source_url: "https://x", license: L}
charts:
  - {id: a, title: A, data: outputs/a.json, type: line, x: m, y: v}
"""


def make_project(root: Path, category="retail", slug="demo", yaml_text=VALID_YAML, case=True):
    folder = root / category / slug
    folder.mkdir(parents=True)
    (folder / "project.yaml").write_text(yaml_text, encoding="utf-8")
    if case:
        (folder / "case-study.md").write_text("## x", encoding="utf-8")
    return folder


def test_discover_finds_projects_sorted_and_skips_folders_without_yaml(tmp_path):
    make_project(tmp_path, "retail", "b")
    make_project(tmp_path, "fintech", "a")
    (tmp_path / "retail" / "no-yaml").mkdir()
    (tmp_path / "_hidden" / "x").mkdir(parents=True)
    assert [p.key for p in projects.discover(tmp_path)] == ["fintech/a", "retail/b"]


def test_schema_name_is_category_plus_slug_with_underscores(tmp_path):
    make_project(tmp_path, "fintech", "credit-default")
    (project,) = projects.discover(tmp_path)
    assert project.schema == "fintech_credit_default"


def test_valid_project_has_no_problems(tmp_path):
    make_project(tmp_path)
    (project,) = projects.discover(tmp_path)
    assert projects.validate(project) == []


def test_missing_fields_are_reported(tmp_path):
    make_project(tmp_path, yaml_text="title: ''\nstatus: wrong\n", case=False)
    (project,) = projects.discover(tmp_path)
    text = "\n".join(projects.validate(project))
    for expected in ("title", "summary", "status must be", "tools", "dataset"):
        assert expected in text


def test_dataset_provenance_is_required(tmp_path):
    bad = VALID_YAML.replace("license: L", 'license: ""')
    make_project(tmp_path, yaml_text=bad)
    (project,) = projects.discover(tmp_path)
    assert any("dataset.license" in p for p in projects.validate(project))


def test_chart_data_path_cannot_escape_project_folder(tmp_path):
    bad = VALID_YAML.replace("outputs/a.json", "../../secrets.json")
    make_project(tmp_path, yaml_text=bad)
    (project,) = projects.discover(tmp_path)
    assert any("inside the project folder" in p for p in projects.validate(project))


def test_published_requires_chart_data_file_but_draft_does_not(tmp_path):
    folder = make_project(tmp_path, yaml_text=VALID_YAML.replace("draft", "published"))
    (project,) = projects.discover(tmp_path)
    assert any("does not exist" in p for p in projects.validate(project))
    (folder / "outputs").mkdir()
    (folder / "outputs" / "a.json").write_text("[]", encoding="utf-8")
    assert projects.validate(project) == []


def test_duplicate_chart_ids_and_bad_type_are_reported(tmp_path):
    bad = VALID_YAML + "  - {id: a, title: B, data: outputs/b.json, type: pie, x: m, y: v}\n"
    make_project(tmp_path, yaml_text=bad)
    (project,) = projects.discover(tmp_path)
    text = "\n".join(projects.validate(project))
    assert "duplicated" in text and "type must be one of" in text


def test_get_unknown_project_lists_known_ones(tmp_path):
    make_project(tmp_path)
    with pytest.raises(KeyError, match="retail/demo"):
        projects.get("retail/nope", tmp_path)


def test_every_real_project_in_the_repo_is_valid():
    for project in projects.discover():
        assert projects.validate(project) == [], project.key


def test_template_yaml_is_filled_in_shape_but_empty_dataset_is_flagged(tmp_path):
    # The template must stay a faithful example: copying it unchanged should fail validation
    # on exactly the fields a human still has to fill in (so nobody publishes it by accident).
    import shutil

    shutil.copytree(TEMPLATE, tmp_path / "retail" / "copy")
    (project,) = projects.discover(tmp_path)
    problems = "\n".join(projects.validate(project))
    assert "dataset.name" in problems and "dataset.license" in problems


FEATURED_YAML = (
    VALID_YAML
    + """
featured: true
headline: Growth leans on new customers
kpis:
  - {label: Orders, file: outputs/a.json, column: v, agg: last, format: compact}
"""
)


def problems_for(tmp_path, yaml_text, **kwargs):
    make_project(tmp_path, yaml_text=yaml_text, **kwargs)
    (project,) = projects.discover(tmp_path)
    return projects.validate(project)


def test_featured_project_with_headline_kpis_and_chart_is_valid(tmp_path):
    assert problems_for(tmp_path, FEATURED_YAML) == []


def test_featured_needs_a_headline_and_a_chart_but_not_kpis(tmp_path):
    # kpis are optional for every project: they only show at the top of the project page.
    assert problems_for(tmp_path, VALID_YAML + "featured: true\nheadline: A finding\n") == []


def test_featured_without_a_headline_is_flagged_and_kpis_are_not_demanded(tmp_path):
    text = "\n".join(problems_for(tmp_path, VALID_YAML + "featured: true\n"))
    assert "headline" in text
    assert "kpis" not in text


def test_featured_without_a_chart_is_flagged(tmp_path):
    no_charts = VALID_YAML.split("charts:")[0] + "featured: true\nheadline: A finding\n"
    assert "chart" in "\n".join(problems_for(tmp_path, no_charts))


def test_featured_must_be_boolean(tmp_path):
    assert any(
        "'featured' must be" in p
        for p in problems_for(tmp_path, VALID_YAML + "featured: yes please\n")
    )


def test_kpi_fields_agg_and_format_are_validated(tmp_path):
    bad = (
        VALID_YAML
        + "kpis:\n  - {label: X, file: outputs/a.json, column: v, agg: median, format: bar}\n"
    )
    text = "\n".join(problems_for(tmp_path, bad))
    assert "agg must be one of" in text and "format must be one of" in text


def test_currency_kpi_needs_a_currency_code(tmp_path):
    bad = (
        VALID_YAML
        + "kpis:\n  - {label: X, file: outputs/a.json, column: v, agg: sum, format: currency}\n"
    )
    assert any("'currency' code" in p for p in problems_for(tmp_path, bad))


def test_more_than_four_kpis_is_rejected(tmp_path):
    row = "  - {label: X, file: outputs/a.json, column: v, agg: sum, format: number}\n"
    assert any("more than 4" in p for p in problems_for(tmp_path, VALID_YAML + "kpis:\n" + row * 5))


def test_kpi_file_cannot_escape_project_folder(tmp_path):
    bad = (
        VALID_YAML
        + "kpis:\n  - {label: X, file: ../../x.json, column: v, agg: sum, format: number}\n"
    )
    assert any("kpis[0].file must stay inside" in p for p in problems_for(tmp_path, bad))


def test_chart_extras_series_format_highlight_annotation(tmp_path):
    ok = VALID_YAML.replace(
        "x: m, y: v}", "x: m, y: v, series: s, y_format: percent, annotation: {x: 1, text: peak}}"
    )
    assert problems_for(tmp_path, ok) == []


def test_chart_extras_reject_bad_values(tmp_path):
    bad = VALID_YAML.replace(
        "x: m, y: v}", "x: m, y: v, y_format: euros, highlight: a, series: s, annotation: {x: 1}}"
    )
    text = "\n".join(problems_for(tmp_path, bad))
    assert "y_format must be" in text
    assert "highlight only applies to bar" in text
    assert "annotation must have" in text


def test_only_one_featured_project_allowed(tmp_path):
    make_project(tmp_path, "retail", "a", yaml_text=FEATURED_YAML)
    make_project(tmp_path, "fintech", "b", yaml_text=FEATURED_YAML)
    found = projects.discover(tmp_path)
    assert projects.validate_collection(found)
    assert projects.validate_collection(found[:1]) == []


def test_horizontal_and_chart_currency_are_validated(tmp_path):
    bad = VALID_YAML.replace(
        "type: line, x: m, y: v}", "type: line, x: m, y: v, horizontal: true, y_format: currency}"
    )
    text = "\n".join(problems_for(tmp_path, bad))
    assert "horizontal only applies to bar" in text
    assert "'currency' code" in text


def test_currency_code_must_be_three_capital_letters_for_charts_and_kpis(tmp_path):
    chart = VALID_YAML.replace(
        "type: line, x: m, y: v}", "type: line, x: m, y: v, y_format: currency, currency: Rp}"
    )
    assert any("currency" in p and "3-letter" in p for p in problems_for(tmp_path, chart))


def test_valid_currency_code_is_accepted_on_a_chart(tmp_path):
    chart = VALID_YAML.replace(
        "type: line, x: m, y: v}", "type: line, x: m, y: v, y_format: currency, currency: IDR}"
    )
    assert problems_for(tmp_path, chart) == []


def test_kpi_currency_code_must_be_three_capital_letters(tmp_path):
    kpi = (
        VALID_YAML
        + "kpis:\n"
        + "  - {label: Revenue, file: outputs/a.json, column: v, agg: sum,"
        + " format: currency, currency: rp}\n"
    )
    assert any("currency" in p and "3-letter" in p for p in problems_for(tmp_path, kpi))


def _with_cards(first: str, second: str) -> str:
    return VALID_YAML.replace(
        "charts:\n  - {id: a, title: A, data: outputs/a.json, type: line, x: m, y: v}",
        "charts:\n"
        f"  - {{id: a, title: A, data: outputs/a.json, type: line, x: m, y: v{first}}}\n"
        f"  - {{id: b, title: B, data: outputs/b.json, type: bar, x: m, y: v{second}}}",
    )


def test_card_chart_flag_must_be_a_boolean(tmp_path):
    make_project(tmp_path, yaml_text=_with_cards("", ", card: yes please"))
    (project,) = projects.discover(tmp_path)
    assert any("card must be true or false" in p for p in projects.validate(project))


def test_only_one_chart_can_be_the_card_preview(tmp_path):
    make_project(tmp_path, yaml_text=_with_cards(", card: true", ", card: true"))
    (project,) = projects.discover(tmp_path)
    assert any("only one chart can have card: true" in p for p in projects.validate(project))


def test_one_card_chart_is_valid(tmp_path):
    make_project(tmp_path, yaml_text=_with_cards("", ", card: true"))
    (project,) = projects.discover(tmp_path)
    assert projects.validate(project) == []


def _with_takeaways(block: str) -> str:
    return VALID_YAML + block


def test_takeaways_must_be_one_to_three_short_strings(tmp_path):
    bad_blocks = {
        "not a list": 'takeaways: "one sentence"\n',
        "empty list": "takeaways: []\n",
        "too many": "takeaways: [a, b, c, d]\n",
        "blank item": 'takeaways: ["fine", "  "]\n',
        "too long": "takeaways: [" + '"' + "x" * 241 + '"' + "]\n",
    }
    for name, block in bad_blocks.items():
        folder = tmp_path / name.replace(" ", "-")
        make_project(folder, yaml_text=_with_takeaways(block))
        (project,) = projects.discover(folder)
        assert any("takeaways" in p for p in projects.validate(project)), name


def test_valid_takeaways_pass(tmp_path):
    make_project(tmp_path, yaml_text=_with_takeaways('takeaways: ["First point.", "Second."]\n'))
    (project,) = projects.discover(tmp_path)
    assert projects.validate(project) == []


def test_card_summary_must_be_a_short_non_empty_string(tmp_path):
    bad = {
        "blank": 'card_summary: "   "\n',
        "not text": "card_summary: [a, b]\n",
        "too long": 'card_summary: "' + "x" * 161 + '"\n',
    }
    for name, block in bad.items():
        folder = tmp_path / name.replace(" ", "-")
        make_project(folder, yaml_text=VALID_YAML + block)
        (project,) = projects.discover(folder)
        assert any("card_summary" in p for p in projects.validate(project)), name


def test_valid_card_summary_passes(tmp_path):
    make_project(tmp_path, yaml_text=VALID_YAML + 'card_summary: "A short card sentence."\n')
    (project,) = projects.discover(tmp_path)
    assert projects.validate(project) == []
