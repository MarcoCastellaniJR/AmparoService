<#
export_and_send.ps1
Usage (example):
.
Export local MySQL database to a compressed file and optionally SCP it to a remote host.

Parameters:
 -MySqlUser (default: root)
 -MySqlPassword (will prompt if omitted)
 -Database (default: fabrica)
 -OutDir (default: current directory)
 -DestUser, -DestHost, -DestPath, -SshPort (optional - if provided the script will try to SCP)

Notes:
 - Requires `mysqldump` available in PATH. On Windows it is shipped with MySQL server/installer (mysql/bin/mysqldump.exe).
 - To transfer automatically the remote host must accept SSH connections and `scp` should be available locally.
#>

param(
  [string]$MySqlUser = 'root',
  [string]$MySqlPassword = '',
  [string]$Database = 'fabrica',
  [string]$OutDir = '.',
  [string]$DestUser = '',
  [string]$DestHost = '',
  [string]$DestPath = '~/'.TrimEnd('/'),
  [int]$SshPort = 22
)

function Write-Ok($m){ Write-Host $m -ForegroundColor Green }
function Write-Err($m){ Write-Host $m -ForegroundColor Red }

Push-Location $OutDir
try{
  if (-not $MySqlPassword) {
    $MySqlPassword = Read-Host -AsSecureString "MySQL Password for user $MySqlUser" | ConvertFrom-SecureString
    # convert back to plain when used (kept like this to avoid showing) - better to pass as param in automation
    $MySqlPassword = (ConvertTo-SecureString $MySqlPassword -AsPlainText -Force)
    $MySqlPassword = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($MySqlPassword))
  }

  $dumpFile = "${Database}_dump_$(Get-Date -Format yyyyMMdd_HHmmss).sql"
  Write-Host "Creating dump -> $dumpFile"

  # Locate mysqldump
  $mysqldump = Get-Command mysqldump -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $mysqldump) {
    # try common Program Files paths
    $candidates = @(
      "$env:ProgramFiles\MySQL\MySQL Server 8.0\bin\mysqldump.exe",
      "$env:ProgramFiles\MySQL\MySQL Server 5.7\bin\mysqldump.exe",
      "$env:ProgramFiles(x86)\MySQL\MySQL Server 5.7\bin\mysqldump.exe"
    )
    foreach($c in $candidates){ if (Test-Path $c) { $mysqldump = $c; break } }
  }
  if (-not $mysqldump) { Write-Err "mysqldump not found in PATH. Install MySQL client or server and ensure mysqldump is available."; exit 1 }

  # Build command
  $cmd = "`"$mysqldump`" -u $MySqlUser -p`"" + $MySqlPassword + "`" --single-transaction --quick --routines --triggers $Database > `"$dumpFile`""
  Write-Host "Running mysqldump..."
  iex $cmd
  if (-not (Test-Path $dumpFile)) { Write-Err "Dump failed - file not created."; exit 2 }
  Write-Ok "Dump created: $dumpFile"

  # Zip
  $zipName = [IO.Path]::ChangeExtension($dumpFile, '.zip')
  Write-Host "Compressing to $zipName..."
  if (Test-Path $zipName) { Remove-Item $zipName -Force }
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  [System.IO.Compression.ZipFile]::CreateFromDirectory((Resolve-Path .).Path, $zipName) 2>$null
  # The above creates zip of whole folder; to zip just file, use alternative:
  if (Test-Path $zipName) { Remove-Item $zipName -Force; [System.IO.Compression.ZipFile]::Open($zipName, 'Create').Dispose(); [System.IO.Compression.ZipFile]::CreateFromDirectory((Resolve-Path .).Path, $zipName) } 
  # Simpler fallback: use Compress-Archive
  Compress-Archive -Path $dumpFile -DestinationPath $zipName -Force
  if (-not (Test-Path $zipName)) { Write-Err "Compression failed."; exit 3 }
  Write-Ok "Compressed: $zipName"

  if ($DestHost -and $DestUser) {
    # try scp
    $scp = Get-Command scp -ErrorAction SilentlyContinue
    if ($scp) {
      $remote = "$DestUser@$DestHost:$DestPath/"
      Write-Host "Transferring $zipName -> $remote (port $SshPort)"
      $scpArgs = "-P $SshPort `"$zipName`" $remote"
      & scp -P $SshPort $zipName "$DestUser@$DestHost:$DestPath/"
      if ($LASTEXITCODE -ne 0) { Write-Err "scp failed with exit code $LASTEXITCODE"; exit 4 }
      Write-Ok "File transferred via scp.";
    } else {
      Write-Err "scp not available locally. Transfer the file manually to $DestHost:$DestPath"
    }
  } else {
    Write-Host "No destination specified. Dump and zip are available in $OutDir"
  }
} finally { Pop-Location }


Write-Host "Done."