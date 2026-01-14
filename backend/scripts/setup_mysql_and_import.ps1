<#
setup_mysql_and_import.ps1
Usage (example):
.
PowerShell script to install MySQL (best-effort via Chocolatey) and import a SQL dump.

Parameters:
 -DumpZipPath: path to the dump zip file (required)
 -InstallMySQL (switch): attempt to install MySQL if missing (default: $true)
 -RootPassword: desired root password after installation (default: castellani)
 -MySqlPort: port (default: 3306)

Notes / limitations:
 - This script assumes it runs on Windows with administrative privileges.
 - It uses Chocolatey to install MySQL if available; if Chocolatey is missing the script offers to install it.
 - MySQL package names and service names can vary; the script tries common names (MySQL, MySQL80).
 - For complex server configuration or production usage, prefer manual install and secure configuration.
#>

param(
  [Parameter(Mandatory=$true)] [string]$DumpZipPath,
  [bool]$InstallMySQL = $true,
  [string]$RootPassword = 'castellani',
  [int]$MySqlPort = 3306
)

function Write-Ok($m){ Write-Host $m -ForegroundColor Green }
function Write-Err($m){ Write-Host $m -ForegroundColor Red }
function Is-Admin { ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator) }

if (-not (Test-Path $DumpZipPath)) { Write-Err "Dump file '$DumpZipPath' not found."; exit 1 }

if (-not (Is-Admin)) {
  Write-Err "This script must be run as Administrator. Right-click PowerShell and 'Run as Administrator'."; exit 2
}

# Ensure unzip available
if (-not (Get-Command Expand-Archive -ErrorAction SilentlyContinue)) { Write-Err "Expand-Archive cmdlet not available. Use PowerShell 5+ or install the necessary modules."; exit 3 }

# Install Chocolatey if requested and missing
if ($InstallMySQL) {
  $choco = Get-Command choco -ErrorAction SilentlyContinue
  if (-not $choco) {
    Write-Host "Chocolatey not found. Installing Chocolatey (requires internet)."
    Set-ExecutionPolicy Bypass -Scope Process -Force
    $installCmd = 'Set-ExecutionPolicy Bypass -Scope Process -Force; iex ((New-Object System.Net.WebClient).DownloadString("https://community.chocolatey.org/install.ps1"))'
    try {
      iex $installCmd
    } catch {
      Write-Err "Chocolatey install failed: $_"; Write-Host "You can install Chocolatey manually and re-run this script."; exit 4
    }
    Write-Ok "Chocolatey installed."
  }

  # Attempt to install MySQL via choco
  Write-Host "Installing MySQL (choco). This may install MySQL Community or MariaDB depending on package availability."
  & choco install mysql -y --no-progress 2>&1 | Write-Host
  if ($LASTEXITCODE -ne 0) {
    Write-Host "choco install mysql failed; trying mysql.install";
    & choco install mysql.install -y --no-progress 2>&1 | Write-Host
  }

  # Wait and try to find mysql executable
  Start-Sleep -Seconds 5
}

# Locate mysql client
$mysqlExe = Get-Command mysql -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $mysqlExe) {
  $candidates = @(
    "$env:ProgramFiles\MySQL\MySQL Server 8.0\bin\mysql.exe",
    "$env:ProgramFiles\MySQL\MySQL Server 5.7\bin\mysql.exe",
    "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe",
    "C:\Program Files\MySQL\MySQL Server 5.7\bin\mysql.exe"
  )
  foreach($c in $candidates){ if (Test-Path $c) { $mysqlExe = $c; break } }
}

if (-not $mysqlExe) { Write-Err "mysql client not found after install attempt. Please install MySQL server or client and ensure 'mysql' is in PATH."; exit 5 }
Write-Ok "Found mysql: $mysqlExe"

# Ensure MySQL service running
$svc = Get-Service -ErrorAction SilentlyContinue | Where-Object { $_.Name -match 'MySQL' -or $_.Name -match 'MySQL80' } | Select-Object -First 1
if ($svc) {
  if ($svc.Status -ne 'Running') { Start-Service $svc.Name; Write-Ok "Started service $($svc.Name)" }
} else {
  Write-Host "MySQL service not automatically detected. If you installed MySQL as ZIP, start the server manually.";
}

# Try to set root password if empty (best-effort)
Write-Host "Attempting to set root password (if no password exists)."
try {
  & $mysqlExe -u root -e "ALTER USER 'root'@'localhost' IDENTIFIED BY '$RootPassword'; FLUSH PRIVILEGES;" 2>$null
  Write-Ok "Attempted to set root password to provided value."
} catch {
  Write-Host "Could not set root password without authentication. If MySQL already has a root password you must provide it manually later to import the dump."
}

# Unzip dump
$workDir = Join-Path $env:TEMP ("fabrica_import_" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $workDir | Out-Null
Write-Host "Extracting $DumpZipPath -> $workDir"
Expand-Archive -Path $DumpZipPath -DestinationPath $workDir -Force
$sqlFiles = Get-ChildItem -Path $workDir -Filter *.sql -Recurse
if (-not $sqlFiles) { Write-Err "No .sql found inside zip."; exit 6 }
$sqlFile = $sqlFiles[0].FullName
Write-Ok "Found SQL: $sqlFile"

# Import
Write-Host "Importing SQL into MySQL server on port $MySqlPort. This may take a while."
$importCmd = "`"$mysqlExe`" -u root -p$RootPassword --protocol=TCP --port=$MySqlPort < `"$sqlFile`""
# Use cmd.exe to allow redirection
$cmdline = "cmd /c `"`"$mysqlExe`" -u root -p%ROOTPWD% --protocol=TCP --port=$MySqlPort < `"$sqlFile`"`""
# We will run via PowerShell Start-Process providing password environment (safer)
$env:ROOTPWD = $RootPassword
$procInfo = New-Object System.Diagnostics.ProcessStartInfo
$procInfo.FileName = 'cmd.exe'
$procInfo.Arguments = "/c `"`"$mysqlExe`" -u root -p%ROOTPWD% --protocol=TCP --port=$MySqlPort < `"$sqlFile`"`""
$procInfo.UseShellExecute = $false
$procInfo.RedirectStandardOutput = $true
$procInfo.RedirectStandardError = $true
$proc = [System.Diagnostics.Process]::Start($procInfo)
$stdout = $proc.StandardOutput.ReadToEnd()
$stderr = $proc.StandardError.ReadToEnd()
$proc.WaitForExit()
if ($proc.ExitCode -ne 0) {
  Write-Err "Import failed (exit $($proc.ExitCode)). Error:\n$stderr"
  exit 7
}
Write-Ok "Import finished successfully."
Write-Host "Cleanup: removing temp files at $workDir"
Remove-Item -Recurse -Force $workDir
Write-Host "Done. MySQL root password used: $RootPassword (store it securely)."

# Recommend secure steps
Write-Host "Recommendation: run mysql_secure_installation or manually review users and remove anonymous accounts."
