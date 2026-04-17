# CodeHear Local Ollama Setup

## Scope and Guarantees

CodeHear local AI uses Ollama only, on localhost only.

- Provider: `ollama`
- Default base URL: `http://localhost:11434`
- No cloud calls
- Real-time cursor narration never depends on AI

## Quick Guided Setup

1. Run `codeHear.setupLocalAiGuided`.
2. CodeHear checks local service health.
3. Select an installed model from accessible picker.
4. Workspace settings are updated.
5. A quick local reasoning test is attempted.

## Manual Setup

### Windows

1. Install Ollama:
   - `winget install Ollama.Ollama`
   - or installer from `https://ollama.com/download`
2. Start service:
   - `ollama serve`
3. Pull model:
   - `ollama pull llama3.2:latest`

### macOS

1. Install from `https://ollama.com/download`
2. Start service:
   - `ollama serve`
3. Pull model:
   - `ollama pull llama3.2:latest`

### Linux

1. Install from `https://ollama.com/download` or distro package route.
2. Start service:
   - `ollama serve`
3. Pull model:
   - `ollama pull llama3.2:latest`

## Commands

- `codeHear.checkLocalAiStatus`
- `codeHear.selectLocalAiModel`
- `codeHear.summarizeIntentLocal`
- `codeHear.repoOverviewLocal`
- `codeHear.reviewRiskSummaryLocal`
- `codeHear.testFailureExplanationLocal`
- `codeHear.generateHandoffSummary`

## Settings

- `codeHear.localAI.enabled`
- `codeHear.localAI.provider`
- `codeHear.localAI.baseUrl`
- `codeHear.localAI.model`
- `codeHear.localAI.timeoutMs`
- `codeHear.localAI.maxTokens`
- `codeHear.localAI.temperature`
- `codeHear.localAI.spokenNoticeEnabled`

## Troubleshooting

### Service unavailable

Symptom:

- status reports unavailable
- commands speak service-down guidance

Fix:

- run `ollama serve`
- confirm endpoint is `http://localhost:11434`

### Model missing

Symptom:

- command reports model not found

Fix:

- run `ollama pull <model-name>`
- run `codeHear.selectLocalAiModel`

### Timeout

Symptom:

- request timed out

Fix:

- increase `codeHear.localAI.timeoutMs`
- choose a smaller/faster model

### Remote endpoint blocked

Symptom:

- command rejects endpoint

Fix:

- set `codeHear.localAI.baseUrl` to localhost only

## Fallback Behavior

When local AI fails, CodeHear:

- speaks an immediate deterministic fallback result
- provides actionable fix hints
- keeps command workflow active (no hard stop)
