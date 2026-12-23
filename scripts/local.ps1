# Restart an existing project-local MySQL instance without changing its data.
param([string]$MySqlHome = $env:MYSQL_HOME)
$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")
if (!$MySqlHome -and (Test-Path .local/mysql-home.txt)) {
    $MySqlHome = (Get-Content .local/mysql-home.txt -Raw).Trim()
}
if (!$MySqlHome -or !(Test-Path .local/mysql/auto.cnf)) {
    throw "No project-local instance found. Configure an existing MySQL server in .env as described in README.md."
}
$server = Join-Path $MySqlHome "bin\mysqld.exe"
if (!(Test-Path $server)) { throw "Set MYSQL_HOME to the original MySQL installation." }
function Test-FormaMySqlPort {
    $socket = New-Object Net.Sockets.TcpClient
    try {
        $socket.Connect('127.0.0.1', 33319)
        return $true
    } catch { return $false } finally { $socket.Dispose() }
}
if (Test-FormaMySqlPort) {
    Write-Output "Port 33319 is already active. No second server started."
    return
}
$flags = @('--no-defaults', "--basedir=`"$MySqlHome`"", "--datadir=`"$pwd\.local\mysql`"",
    '--bind-address=127.0.0.1', '--port=33319', '--mysqlx=OFF', '--local-infile=OFF',
    '--secure-file-priv=NULL', '--skip-log-bin', '--max-allowed-packet=128M',
    "--log-error=`"$pwd\.local\my-server.log`"")
Start-Process -FilePath $server -ArgumentList $flags -WindowStyle Hidden
$deadline = (Get-Date).AddMinutes(4)
while (!(Test-FormaMySqlPort)) {
    if ((Get-Date) -gt $deadline) { throw "Check .local/my-server.log for MySQL startup errors." }
    Start-Sleep -Seconds 2
}
Write-Output "Local MySQL is listening on 127.0.0.1 port 33319."
