---
name: new-project
description: Start a new portfolio project in this repo from the template. Use when the user wants to add a use case or project under projects/<category>/.
---

# New portfolio project

1. Ask for (or confirm) the category and a short lowercase slug; check `uv run python -m shared.cli list` so it does not already exist.
2. Copy the template: `cp -r templates/project-template projects/<category>/<slug>`.
3. Run the deep dive with the user before writing any SQL: business question, decision/audience, dataset + license, grain, metric definitions, known issues. Record the answers in the new project's `AGENTS.md` and `project.yaml`. Use public data only.
4. Follow `docs/ADDING_A_PROJECT.md` step 3 and its definition of done.
5. Do not commit, push, or publish unless the user asks.
