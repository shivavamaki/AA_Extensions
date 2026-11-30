param(
    [string]$BaseUrl = 'http://127.0.0.1:9931',
    [string]$Model = 'tensorblock/llama3.2-typhoon2-3b-instruct-GGUF:Q2_K',
    [string]$Prompt = 'Say hello in one short sentence.'
)

$ErrorActionPreference = 'Stop'

$body = @{
    model = $Model
    messages = @(
        @{ role = 'user'; content = $Prompt }
    )
    temperature = 0
    max_tokens = 32
    stream = $false
} | ConvertTo-Json -Depth 5

$response = Invoke-RestMethod -Method Post `
    -Uri "$($BaseUrl.TrimEnd('/'))/v1/chat/completions" `
    -ContentType 'application/json; charset=utf-8' `
    -Body ([System.Text.Encoding]::UTF8.GetBytes($body)) `
    -TimeoutSec 120

if (-not $response.choices -or [string]::IsNullOrWhiteSpace($response.choices[0].message.content)) {
    throw 'The model returned no chat response.'
}

$response.choices[0].message.content
