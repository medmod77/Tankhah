Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$srcPath = Join-Path $root 'assets\icon-source.jpg'

function Save-Resized([System.Drawing.Image]$src, [int]$size, [string]$outPath, [bool]$maskable) {
  $bmp = New-Object System.Drawing.Bitmap($size, $size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  if ($maskable) {
    $bg = [System.Drawing.ColorTranslator]::FromHtml('#0f766e')
    $g.Clear($bg)
    $g.DrawImage($src, 0, 0, $size, $size)
  } else {
    $g.Clear([System.Drawing.Color]::White)
    $g.DrawImage($src, 0, 0, $size, $size)
  }
  $g.Dispose()
  $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
}

$src = [System.Drawing.Image]::FromFile($srcPath)
Save-Resized $src 1024 (Join-Path $root 'assets\icon.png') $false
Save-Resized $src 512 (Join-Path $root 'www\icons\icon-512.png') $false
Save-Resized $src 192 (Join-Path $root 'www\icons\icon-192.png') $false
Save-Resized $src 512 (Join-Path $root 'www\icons\icon-maskable-512.png') $true
$src.Dispose()
Write-Output 'icons-created'
Get-ChildItem (Join-Path $root 'www\icons') | ForEach-Object { Write-Output ($_.Name + ' ' + $_.Length) }
