---
title: Asana API Patterns
summary: How IDs, opt_fields, incomplete-task filtering, and board section permissions work in Asana.
---

# Asana API Patterns

## IDs are opaque `gid` strings
Every Asana workspace, project, section, user, and task is identified by a numeric-looking string `gid` (for example `"1205432109876543"`). Never cast a `gid` to a JavaScript number or strip leading zeroes.

## Discovery flow
1. Call `asana_workspaces` first to discover workspace `gid` values and the authenticated user.
2. Use `asana_search` (workspace typeahead) to turn a human name ("launch board", a teammate's first name) into a `gid`.
3. Call `asana_list_sections` on a project before calling `asana_move_task` — section names and `gid`s are per-project.

## Incomplete tasks by default
`asana_list_tasks` passes `completed_since=now` unless `include_completed: true` is specified, matching Asana's convention for listing only open work.

## Approval-gated writes
`asana_create_task`, `asana_update_task`, `asana_comment_task`, and `asana_move_task` all require human approval before executing.

## Board sections scope note
Asana does not map granular OAuth scopes to section endpoints. If an Asana OAuth app is registered with granular scopes instead of Full permissions, `asana_list_sections` and `asana_move_task` return HTTP 403 (`"Full permissions are required to use this endpoint"`).
