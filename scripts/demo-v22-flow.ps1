$ErrorActionPreference = 'Stop'

Write-Host "[CodeHear V2.2 Demo] Preparing deterministic demo flow..." -ForegroundColor Cyan

if (-not (Test-Path "package.json")) {
  throw "Run this script from the CodeHear project root."
}

Write-Host "[1/8] Compile and test baseline" -ForegroundColor Yellow
npm run compile
npm test

Write-Host "[2/8] Verify local Ollama service (optional, required for AI-enhanced steps)" -ForegroundColor Yellow
$ollamaReady = $false
try {
  $tags = Invoke-RestMethod -Method Get -Uri "http://127.0.0.1:11434/api/tags" -TimeoutSec 3
  $models = @($tags.models | ForEach-Object { $_.name })
  if ($models.Count -gt 0) {
    $ollamaReady = $true
  }
  Write-Host "Ollama reachable. Models: $($models -join ', ')" -ForegroundColor Green
} catch {
  Write-Host "Ollama not reachable. AI-enhanced command steps should be skipped in demo if service is down." -ForegroundColor DarkYellow
}

Write-Host "[3/8] Suggested command palette sequence (Task Mode product flow)" -ForegroundColor Yellow
Write-Host "- CodeHear: Set Task Mode -> Read mode" -ForegroundColor White
Write-Host "- CodeHear: Start Task -> 'Trace payment flow'" -ForegroundColor White
Write-Host "- CodeHear: Understand This Repo" -ForegroundColor White
Write-Host "- CodeHear: Show Recent Landmarks" -ForegroundColor White

Write-Host "[4/8] Suggested debug accessibility loop" -ForegroundColor Yellow
Write-Host "- Start debugger and pause at a breakpoint" -ForegroundColor White
Write-Host "- CodeHear: Start Debug Copilot Loop" -ForegroundColor White
Write-Host "- CodeHear: Explain Current Stack Frame" -ForegroundColor White
Write-Host "- CodeHear: Summarize Variable Changes" -ForegroundColor White
Write-Host "- CodeHear: Suggest Next Breakpoint" -ForegroundColor White
Write-Host "- CodeHear: Speak Call Stack Breadcrumb" -ForegroundColor White

Write-Host "[5/8] Suggested PR/code review loop" -ForegroundColor Yellow
Write-Host "- CodeHear: Set Task Mode -> PR review mode" -ForegroundColor White
Write-Host "- CodeHear: Review Changed Files" -ForegroundColor White
Write-Host "- CodeHear: Summarize Function Changes Since Save" -ForegroundColor White

Write-Host "[6/8] Suggested memory/bookmark/macro loop" -ForegroundColor Yellow
Write-Host "- CodeHear: Add Bookmark With Label" -ForegroundColor White
Write-Host "- CodeHear: Jump To Bookmark" -ForegroundColor White
Write-Host "- CodeHear: Run Macro -> 'Go to auth validation path'" -ForegroundColor White

Write-Host "[7/8] Suggested natural speech personalization" -ForegroundColor Yellow
Write-Host "- CodeHear: Select Voice Pack And Earcon Theme" -ForegroundColor White
Write-Host "- Compare natural vs crisp with: CodeHear: Repeat Last Announcement" -ForegroundColor White

Write-Host "[8/8] Show measurable benchmark summary" -ForegroundColor Yellow
Write-Host "- CodeHear: Show Productivity Metrics" -ForegroundColor White

if ($ollamaReady) {
  Write-Host "Optional AI-enhanced step checks:" -ForegroundColor Green
  Write-Host "- CodeHear: Summarize Intent (Local Ollama)" -ForegroundColor White
  Write-Host "- CodeHear: Explain Current Diagnostic" -ForegroundColor White
  Write-Host "- CodeHear: Intent Query" -ForegroundColor White
} else {
  Write-Host "AI-enhanced checks skipped recommendation: run 'ollama serve' and retry for local-only AI demo." -ForegroundColor DarkYellow
}

Write-Host "[CodeHear V2.2 Demo] Ready. Launch extension host with F5 and run the listed commands." -ForegroundColor Cyan
