$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")
$pg = (Get-ChildItem 'C:\Program Files\PostgreSQL' -Directory | Sort-Object Name -Descending | Select-Object -First 1).FullName + "\bin"
if (!(Test-Path "$pg\initdb.exe")) { throw "Install PostgreSQL first." }
function New-RandomKey {
  $b = New-Object byte[] 32
  [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
  return [BitConverter]::ToString($b).Replace("-","").ToLower()
}
New-Item -ItemType Directory -Force .local | Out-Null
if (!(Test-Path .local/db)) {
  if (Test-Path .env) { throw "Existing .env found. Use your existing database or move its config first." }
  $pwdDb = New-RandomKey
  $pwdAdmin = New-RandomKey
  Set-Content .local/key -Value $pwdDb -Encoding Ascii
  try {
    & "$pg\initdb.exe" -D .local/db -U forma -A scram-sha-256 --pwfile=.local/key --locale=C -E UTF8
    if ($LASTEXITCODE) { throw "Could not initialize database" }
  } finally {Remove-Item -LiteralPath .local/key}
  Set-Content .env -Encoding ASCII -Value @"
DATABASE_URL=postgresql://forma:$pwdDb@127.0.0.1:55439/postgres
AUTH_SECRET=$(New-RandomKey)
ADMIN_EMAIL=studio@example.test
ADMIN_PASSWORD=$pwdAdmin
AI_URL=http://127.0.0.1:8061
"@
}
& "$pg\pg_ctl.exe" status -D .local/db
if ($LASTEXITCODE) {
  & "$pg\pg_ctl.exe" -D .local/db -l .local/db.log -o "-h 127.0.0.1 -p 55439" start
}
