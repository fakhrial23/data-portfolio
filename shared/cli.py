"""Command line entry point:  uv run python -m shared.cli <command>

list                    show all projects and their status
check [category/slug]   validate project.yaml files (no database needed)
test-connection         connect to DATABASE_URL and run SELECT 1
run category/slug       load data, run SQL stages, export analysis results to outputs/
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import sys
from pathlib import Path

from shared import projects
from shared.config import ConfigError
from shared.projects import Project
from shared.quality import Checks


def cmd_list(_: argparse.Namespace) -> int:
    found = projects.discover()
    if not found:
        print("No projects yet. See docs/ADDING_A_PROJECT.md")
    for p in found:
        print(f"{p.key:45} {p.meta.get('status', '?'):12} {p.meta.get('title', '')}")
    return 0


def cmd_check(args: argparse.Namespace) -> int:
    targets = [projects.get(args.project)] if args.project else projects.discover()
    failed = 0
    for p in targets:
        problems = projects.validate(p)
        print(f"{'FAIL' if problems else 'ok  '} {p.key}")
        for problem in problems:
            print(f"     - {problem}")
        failed += bool(problems)
    if not args.project:
        for problem in projects.validate_collection(targets):
            print(f"FAIL (all projects)\n     - {problem}")
            failed += 1
    return 1 if failed else 0


def cmd_test_connection(_: argparse.Namespace) -> int:
    from shared import db

    with db.connect() as conn:
        value = conn.execute("SELECT 1").fetchone()[0]
    print(f"Connected. SELECT 1 -> {value}")
    return 0


def _load_module(path: Path):
    spec = importlib.util.spec_from_file_location(f"project_{path.stem}", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


QUALITY_FILE = "quality.json"


def normalise_check_result(result) -> tuple[int, list[str]]:
    """Accept a shared.quality.Checks or a plain list of failure messages from checks.py."""
    if isinstance(result, Checks):
        return result.count, list(result.failures)
    failures = list(result or [])
    return 0, failures


def write_quality_report(path: Path, count: int) -> None:
    """Only written when every check passed. No timestamp, so re-runs give identical files."""
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps({"checks": count, "passed": count}, indent=1) + "\n",
        encoding="utf-8",
        newline="\n",
    )


def run_project(project: Project, *, skip_load: bool = False) -> None:
    from shared import db
    from shared.export import export_query

    problems = projects.validate(project)
    if problems:
        raise SystemExit("Fix project.yaml first:\n  - " + "\n  - ".join(problems))

    with db.connect() as conn:
        db.create_schema(conn, project.schema)

        loader = project.path / "python" / "load.py"
        if loader.is_file() and not skip_load:
            print("== load")
            _load_module(loader).load(conn, project.schema, project.path / "data" / "raw")

        for stage in ("01_staging", "02_marts"):
            for path in db.sql_files(project.path / "sql" / stage):
                print(f"== {stage}/{path.name}")
                db.run_sql_file(conn, project.schema, path)

        checks = project.path / "python" / "checks.py"
        quality_file = project.path / "outputs" / QUALITY_FILE
        if checks.is_file():
            print("== quality checks")
            count, failures = normalise_check_result(_load_module(checks).run(conn, project.schema))
            if failures:
                quality_file.unlink(missing_ok=True)  # never leave a stale "all passed" report
                raise SystemExit("Quality checks failed:\n  - " + "\n  - ".join(failures))
            if count:
                write_quality_report(quality_file, count)
                print(f"== {count} quality check(s) passed -> outputs/{QUALITY_FILE}")

        db.set_search_path(conn, project.schema)
        for path in db.sql_files(project.path / "sql" / "03_analysis"):
            out = project.path / "outputs" / f"{path.stem}.json"
            n = export_query(conn, path.read_text(encoding="utf-8"), out)
            print(f"== export {out.relative_to(project.path)} ({n} rows)")


def cmd_run(args: argparse.Namespace) -> int:
    run_project(projects.get(args.project), skip_load=args.skip_load)
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="shared.cli", description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("list").set_defaults(func=cmd_list)
    check = sub.add_parser("check")
    check.add_argument("project", nargs="?")
    check.set_defaults(func=cmd_check)
    sub.add_parser("test-connection").set_defaults(func=cmd_test_connection)
    run = sub.add_parser("run")
    run.add_argument("project", help="category/slug, e.g. retail/olist-sales-delivery")
    run.add_argument("--skip-load", action="store_true", help="reuse raw tables already loaded")
    run.set_defaults(func=cmd_run)
    args = parser.parse_args(argv)
    try:
        return args.func(args)
    except KeyError as exc:
        print(exc.args[0], file=sys.stderr)
        return 2
    except ConfigError as exc:
        print(exc, file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
