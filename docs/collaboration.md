# Collaboration Protocol

This file is the working contract for human + Codex iterations.

## Default Iteration Shape

Each iteration should have:

- Goal: what changes by the end of the round.
- Scope: files or behaviors that are in bounds.
- Non-goals: what we explicitly avoid this round.
- Acceptance criteria: concrete checks that prove the goal is done.
- Verification: commands and browser checks run before completion.

## Codex Responsibilities

- Read the relevant `docs/` files before making product changes.
- Keep changes scoped to the stated iteration.
- Prefer small commits that explain why the change exists.
- Update `docs/changelog.md` every iteration.
- Update `docs/bugs.md` when discovering or resolving bugs.
- Run available checks and report any checks that could not run.
- Avoid silent rewrites of unrelated code.

## Human Responsibilities

- Keep goals small enough to finish and verify.
- Flag product decisions that matter to taste, audience, or publishing workflow.
- Review screenshots or local preview when UI choices are subjective.
- Decide when local work should be pushed to GitHub.

## Git Workflow

- Work locally by default.
- Use a branch per meaningful feature once the repo has a remote.
- Commit foundation and completed iterations with clear messages.
- Do not auto-commit every small change.
- Prefer committing after user confirmation or at a clearly reviewable milestone.
- Do not rely on chat history as the only record of a decision.

## Product Preferences

- Product name: `Panel Studio`.
- Release target: new public GitHub repository when ready.
- UI language: English first, with Chinese toggle.
- Visual direction: professional scientific interface, restrained, with purple accents.
- MVP input: SVG only.
- MVP exports: combined SVG, high-resolution PNG, and project JSON.
- PNG export: default 3x; expose 1x/2x/3x/4x options.
- PDF export: important, but after SVG/PNG/project JSON are stable.
- Text export: keep text as editable/searchable SVG text whenever possible.
- Iteration style: balance speed and stability; core functions need tests.

## Done Definition

An iteration is done when:

- Acceptance criteria are met or explicitly revised.
- Relevant checks are run or marked blocked with a reason.
- Docs are updated if product state changed.
- The final response summarizes changed files, verification, and known follow-ups.
