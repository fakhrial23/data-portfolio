"""Find projects under projects/<category>/<slug>/ and validate their project.yaml.

The website and the CLI both rely on this contract, so a project that passes `validate`
shows up on the site without any code change.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path

import yaml

REPO_ROOT = Path(__file__).resolve().parent.parent
PROJECTS_DIR = REPO_ROOT / "projects"

STATUSES = ("placeholder", "draft", "published")
CHART_TYPES = ("line", "bar")
VALUE_FORMATS = ("number", "percent", "compact", "currency")
KPI_AGGS = ("first", "last", "sum", "max", "min", "mean", "change_pct")
SQL_STAGES = ("01_staging", "02_marts", "03_analysis")

_NAME = re.compile(r"^[a-z][a-z0-9-]*$")
_PG_IDENTIFIER_MAX = 63


@dataclass(frozen=True)
class Project:
    category: str
    slug: str
    path: Path
    meta: dict

    @property
    def key(self) -> str:
        return f"{self.category}/{self.slug}"

    @property
    def schema(self) -> str:
        """Postgres schema that holds this project's tables (one schema per project)."""
        return f"{self.category}_{self.slug}".replace("-", "_")


def discover(projects_dir: Path = PROJECTS_DIR) -> list[Project]:
    """Return every project that has a project.yaml, sorted by category then slug."""
    found: list[Project] = []
    if not projects_dir.is_dir():
        return found
    for category_dir in sorted(p for p in projects_dir.iterdir() if p.is_dir()):
        if category_dir.name.startswith((".", "_")):
            continue
        for project_dir in sorted(p for p in category_dir.iterdir() if p.is_dir()):
            meta_file = project_dir / "project.yaml"
            if not meta_file.is_file():
                continue
            meta = yaml.safe_load(meta_file.read_text(encoding="utf-8")) or {}
            found.append(Project(category_dir.name, project_dir.name, project_dir, meta))
    return found


def get(key: str, projects_dir: Path = PROJECTS_DIR) -> Project:
    """Look up a project by 'category/slug'. Raises KeyError with the known keys if missing."""
    projects = discover(projects_dir)
    for project in projects:
        if project.key == key:
            return project
    known = ", ".join(p.key for p in projects) or "(none)"
    raise KeyError(f"Unknown project '{key}'. Known projects: {known}")


def validate(project: Project) -> list[str]:
    """Return a list of problems (empty list = valid)."""
    problems: list[str] = []
    meta = project.meta

    if not _NAME.match(project.category):
        problems.append(f"category folder '{project.category}' must be lowercase letters/digits/-")
    if not _NAME.match(project.slug):
        problems.append(f"project folder '{project.slug}' must be lowercase letters/digits/-")
    if len(project.schema) > _PG_IDENTIFIER_MAX:
        problems.append(f"schema name '{project.schema}' is longer than {_PG_IDENTIFIER_MAX} chars")

    for key in ("title", "summary"):
        if not str(meta.get(key, "")).strip():
            problems.append(f"missing '{key}'")

    status = meta.get("status")
    if status not in STATUSES:
        problems.append(f"status must be one of {STATUSES}, got {status!r}")

    tools = meta.get("tools")
    if not isinstance(tools, list) or not tools:
        problems.append("'tools' must be a non-empty list")

    dataset = meta.get("dataset")
    if not isinstance(dataset, dict):
        problems.append("missing 'dataset' block (name, source_url, license)")
    else:
        for key in ("name", "source_url", "license"):
            if not str(dataset.get(key, "")).strip():
                problems.append(f"dataset.{key} is empty (always record where data comes from)")

    charts = meta.get("charts") or []
    if not isinstance(charts, list):
        problems.append("'charts' must be a list")
        charts = []
    seen_ids: set[str] = set()
    for i, chart in enumerate(charts):
        label = f"charts[{i}]"
        if not isinstance(chart, dict):
            problems.append(f"{label} must be a mapping")
            continue
        for key in ("id", "title", "data", "type", "x", "y"):
            if not str(chart.get(key, "")).strip():
                problems.append(f"{label} missing '{key}'")
        if chart.get("type") not in CHART_TYPES:
            problems.append(f"{label}.type must be one of {CHART_TYPES}")
        if chart.get("id") in seen_ids:
            problems.append(f"{label}.id '{chart.get('id')}' is duplicated")
        seen_ids.add(chart.get("id"))
        data_path = str(chart.get("data", ""))
        if data_path and not (project.path / data_path).resolve().is_relative_to(project.path):
            problems.append(f"{label}.data must stay inside the project folder")
        elif status == "published" and data_path and not (project.path / data_path).is_file():
            problems.append(f"{label}.data file '{data_path}' does not exist")
        problems += _validate_chart_extras(chart, label)
    if sum(1 for c in charts if isinstance(c, dict) and c.get("card") is True) > 1:
        problems.append("only one chart can have card: true (it is the preview on the home card)")

    problems += _validate_kpis(project, status)

    if "featured" in meta and not isinstance(meta["featured"], bool):
        problems.append("'featured' must be true or false")
    problems += _validate_takeaways(meta.get("takeaways"))
    problems += _validate_card_summary(meta.get("card_summary"))
    if meta.get("featured") is True:
        if not str(meta.get("headline", "")).strip():
            problems.append(
                "featured project needs a 'headline' (one sentence stating the finding, "
                "shown as the text of its card on the home page)"
            )
        if not charts:
            problems.append(
                "featured project needs at least one chart (the first one is its preview "
                "on the home page)"
            )

    if status in ("draft", "published") and not (project.path / "case-study.md").is_file():
        problems.append("case-study.md is missing")

    return problems


def _validate_card_summary(card_summary) -> list[str]:
    """Optional `card_summary`: a short sentence for the home card (the summary can be longer)."""
    if card_summary is None:
        return []
    text = card_summary.strip() if isinstance(card_summary, str) else ""
    if not text:
        return ["card_summary must be a non-empty sentence"]
    if len(text) > 160:
        return [f"card_summary is {len(text)} characters; keep it under 160"]
    return []


def _validate_takeaways(takeaways) -> list[str]:
    """Optional `takeaways`: 1-3 short sentences shown above the charts."""
    if takeaways is None:
        return []
    if not isinstance(takeaways, list) or not 1 <= len(takeaways) <= 3:
        return ["takeaways must be a list of 1 to 3 short sentences"]
    problems = []
    for i, item in enumerate(takeaways):
        text = str(item).strip() if isinstance(item, str) else ""
        if not text:
            problems.append(f"takeaways[{i}] must be a non-empty sentence")
        elif len(text) > 240:
            problems.append(f"takeaways[{i}] is {len(text)} characters; keep it under 240")
    return problems


def _validate_chart_extras(chart: dict, label: str) -> list[str]:
    """Optional chart keys: series, y_format, y_label, highlight, annotation, card."""
    problems: list[str] = []
    if "series" in chart and not str(chart["series"]).strip():
        problems.append(f"{label}.series must be a column name")
    if chart.get("y_format", "number") not in VALUE_FORMATS:
        problems.append(f"{label}.y_format must be one of {VALUE_FORMATS}")
    if chart.get("y_format") == "currency":
        code = str(chart.get("currency", "")).strip()
        if not code:
            problems.append(
                f"{label} uses y_format 'currency' but has no 'currency' code (e.g. BRL)"
            )
        elif not re.fullmatch(r"[A-Z]{3}", code):
            problems.append(
                f"{label}.currency must be a 3-letter code such as BRL or IDR, not '{code}'"
            )
    if "card" in chart and not isinstance(chart["card"], bool):
        problems.append(f"{label}.card must be true or false")
    if "horizontal" in chart and not isinstance(chart["horizontal"], bool):
        problems.append(f"{label}.horizontal must be true or false")
    if chart.get("horizontal") is True and chart.get("type") != "bar":
        problems.append(f"{label}.horizontal only applies to bar charts")
    if "highlight" in chart and chart.get("type") != "bar":
        problems.append(f"{label}.highlight only applies to bar charts")
    if "highlight" in chart and "series" in chart:
        problems.append(f"{label}.highlight cannot be combined with series")
    annotation = chart.get("annotation")
    if annotation is not None:
        if not isinstance(annotation, dict) or not {"x", "text"} <= annotation.keys():
            problems.append(f"{label}.annotation must have 'x' and 'text'")
        elif not str(annotation["text"]).strip():
            problems.append(f"{label}.annotation.text is empty")
    return problems


def _validate_kpis(project: Project, status: str | None) -> list[str]:
    problems: list[str] = []
    kpis = project.meta.get("kpis")
    if kpis is None:
        return problems
    if not isinstance(kpis, list):
        return ["'kpis' must be a list"]
    if len(kpis) > 4:
        problems.append("'kpis' has more than 4 entries; the strip shows at most 4")
    for i, kpi in enumerate(kpis):
        label = f"kpis[{i}]"
        if not isinstance(kpi, dict):
            problems.append(f"{label} must be a mapping")
            continue
        for key in ("label", "file", "column", "agg", "format"):
            if not str(kpi.get(key, "")).strip():
                problems.append(f"{label} missing '{key}'")
        if kpi.get("agg") not in KPI_AGGS:
            problems.append(f"{label}.agg must be one of {KPI_AGGS}")
        if kpi.get("format") not in VALUE_FORMATS:
            problems.append(f"{label}.format must be one of {VALUE_FORMATS}")
        if kpi.get("format") == "currency":
            code = str(kpi.get("currency", "")).strip()
            if not code:
                problems.append(
                    f"{label} uses format 'currency' but has no 'currency' code (e.g. BRL)"
                )
            elif not re.fullmatch(r"[A-Z]{3}", code):
                problems.append(
                    f"{label}.currency must be a 3-letter code such as BRL or IDR, not '{code}'"
                )
        file_path = str(kpi.get("file", ""))
        if file_path and not (project.path / file_path).resolve().is_relative_to(project.path):
            problems.append(f"{label}.file must stay inside the project folder")
        elif status == "published" and file_path and not (project.path / file_path).is_file():
            problems.append(f"{label}.file '{file_path}' does not exist")
    return problems


def validate_collection(found: list[Project]) -> list[str]:
    """Rules that span projects: at most one featured project among those that can be shown."""
    featured = [p.key for p in found if p.meta.get("featured") is True]
    if len(featured) > 1:
        return [f"more than one featured project: {', '.join(featured)} (keep exactly one)"]
    return []
