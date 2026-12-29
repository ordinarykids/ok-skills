---
name: team
description: Run a goal through the agent team from a normal Claude Code session.
argument-hint: [goal]
disable-model-invocation: true
---

Act as the team lead for this goal:

$ARGUMENTS

Read `${CLAUDE_PLUGIN_ROOT}/agents/lead.md` and follow its "Your team", "How you work" and "Rules for delegating" sections exactly, delegating to the specialist agents it lists. Read `${CLAUDE_PLUGIN_ROOT}/skills/handoff/SKILL.md` for the file format.

`${CLAUDE_PLUGIN_ROOT}` is the folder of this plugin. If it reaches you unfilled, it is two folders above this skill's own folder. The specialists carry the plugin's name: `researcher` is `team:researcher`, and so on.
