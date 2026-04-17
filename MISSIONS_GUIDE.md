# CodeHear Missions Guide

## Mission Engine

Mission engine provides guided multi-step workflows with narrated status.

Commands:

- `codeHear.startMission`
- `codeHear.nextMissionStep`
- `codeHear.repeatMissionStep`
- `codeHear.missionStatus`
- `codeHear.completeMission`

Narration format includes step progress:

- "Step X of Y"

## Mission Templates

### Bug-Fix Mission

Focus:

- reproduce issue
- isolate cause
- patch
- validate

Suggested pair modes:

- `debughear`
- `testhear`

### Feature Mission

Focus:

- clarify scope
- locate integration points
- implement
- verify and handoff

Suggested pair modes:

- `ide`
- `repohear`

### Review Mission

Focus:

- risk ordering
- hotspot validation
- remediation checklist
- team handoff

Suggested pair modes:

- `reviewhear`
- `collabhear`

## Typical Workflow

1. `codeHear.startMission`
2. Speak goal in plain language.
3. Follow narrated Step 1 of N.
4. Run `codeHear.nextMissionStep` as checkpoints complete.
5. Use `codeHear.missionStatus` anytime.
6. Run `codeHear.completeMission` at closure.

## Mission and Earcons

Mission commands use explicit spoken confirmations and earcon cues when enabled.

- step transitions: success cue
- completion: completion cue

Earcons are optional and controlled by:

- `codeHear.enableEarcons`
- `codeHear.earconTheme`

## Mission + Handoff

Combine missions with:

- `codeHear.generateHandoffSummary`

Output includes:

- spoken summary
- markdown artifact file
- key landmarks list
