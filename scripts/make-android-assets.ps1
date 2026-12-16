Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$srcPath = Join-Path $root 'assets\icon-source.jpg'
$res = Join-Path $root 'android\app\src\main\res'

$src = [System.Drawing.Image]::FromFile($srcPath)
$w = $src.Width; $h = $src.Height
$margin = [int]($w * 0.11)
$rect = New-Object System.Drawing.Rectangle($margin, $margin, ($w - 2 * $margin), ($h - 2 * $margin))
$crop = New-Object System.Drawing.Bitmap($rect.Width, $rect.Height)
$gc = [System.Drawing.Graphics]::FromImage($crop)
$gc.DrawImage($src, (New-Object System.Drawing.Rectangle(0, 0, $rect.Width, $rect.Height)), $rect, [System.Drawing.GraphicsUnit]::Pixel)
$gc.Dispose()

function New-Icon([string]$outPath, [int]$size, [bool]$rounded, [bool]$transparent) {
  $bmp = New-Object System.Drawing.Bitmap($size, $size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  if ($transparent) { $g.Clear([System.Drawing.Color]::Transparent) }
  else { $g.Clear([System.Drawing.ColorTranslator]::FromHtml('#0f766e')) }
  if ($rounded) {
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $r = [int]($size * 0.22); $d = $r * 2
    $path.AddArc(0, 0, $d, $d, 180, 90)
    $path.AddArc($size - $d, 0, $d, $d, 270, 90)
    $path.AddArc($size - $d, $size - $d, $d, $d, 0, 90)
    $path.AddArc(0, $size - $d, $d, $d, 90, 90)
    $path.CloseFigure()
    $g.SetClip($path)
  }
  $g.DrawImage($crop, 0, 0, $size, $size)
  $g.Dispose()
  $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
}

$densities = @{ 'mdpi' = 48; 'hdpi' = 72; 'xhdpi' = 96; 'xxhdpi' = 144; 'xxxhdpi' = 192 }
foreach ($d in $densities.Keys) {
  $dir = Join-Path $res "mipmap-$d"
  if (Test-Path $dir) {
    New-Icon (Join-Path $dir 'ic_launcher.png') $densities[$d] $true $false
    New-Icon (Join-Path $dir 'ic_launcher_round.png') $densities[$d] $true $false
  }
}
$fg = @{ 'mdpi' = 108; 'hdpi' = 162; 'xhdpi' = 216; 'xxhdpi' = 324; 'xxxhdpi' = 432 }
foreach ($d in $fg.Keys) {
  $dir = Join-Path $res "mipmap-$d"
  if (Test-Path $dir) {
    New-Icon (Join-Path $dir 'ic_launcher_foreground.png') $fg[$d] $false $true
  }
}

# پس‌زمینه آیکن تطبیقی
$bgFile = Join-Path $res 'values\ic_launcher_background.xml'
if (Test-Path $bgFile) {
  @"
<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#0f766e</color>
</resources>
"@ | Set-Content -Path $bgFile -Encoding UTF8
}

# تصاویر اسپلش: پس‌زمینه روشن + آیکن در مرکز
$splashFiles = Get-ChildItem -Path $res -Recurse -Filter 'splash.png'
foreach ($f in $splashFiles) {
  $old = [System.Drawing.Image]::FromFile($f.FullName)
  $sw = $old.Width; $sh = $old.Height
  $old.Dispose()
  $bmp = New-Object System.Drawing.Bitmap($sw, $sh)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.Clear([System.Drawing.ColorTranslator]::FromHtml('#f1f5f9'))
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $iconSize = [int]([Math]::Min($sw, $sh) * 0.28)
  $x = [int](($sw - $iconSize) / 2); $y = [int](($sh - $iconSize) / 2)
  $g.DrawImage($crop, $x, $y, $iconSize, $iconSize)
  $g.Dispose()
  $bmp.Save($f.FullName, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
}

$crop.Dispose()
$src.Dispose()
Write-Output 'android-assets-created'
