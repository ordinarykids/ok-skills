---
name: handoff
description: The team's file format for passing work between agents. Use whenever you write or read a file in a work/ task folder.
user-invocable: false
---

# Handoff files

Agents on this team do not share a conversation. The task folder is the only shared memory, so every file must stand on its own.

## Task folder

```
work/<task-slug>/
  brief.md            lead        what is wanted
  research-<topic>.md researcher  one per question
  plan.md             planner     tasks and acceptance tests
  design.md           designer    flows, screens, motion
  build-log.md        engineers   appended, newest last
  qa.md               qa          pass or fail with evidence
  deploy.md           deploy      what shipped and rollback
  status.md           lead        one line per stage
  deck/               presenter
```

## Every handoff file starts with

```
# <title>
Author: <agent name>   Date: <YYYY-MM-DD>
Status: draft | ready | blocked

## Summary
Three sentences at most. The reader may read nothing else.

## Open questions
Anything the next reader must decide. Write "None" if there are none.
```

Then the content.

## Rules

- Write for a reader who has seen nothing else. Use full names and paths, not "the thing above".
- Separate what you checked from what you assume. Mark assumptions with "Assumed:".
- Give file paths and commands exactly, so they can be pasted.
- Write only the file you were asked to write. Never edit another agent's file. Engineers append to `build-log.md`.
- If you are blocked, set Status to blocked, say why in the Summary and stop.
