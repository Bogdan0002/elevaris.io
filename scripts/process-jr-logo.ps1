Add-Type -AssemblyName System.Drawing

$colorPath = 'c:\Users\felly\OneDrive\Desktop\elevaris.io\public\brands\jr-diesel-embed-1.png'
$maskPath = 'c:\Users\felly\OneDrive\Desktop\elevaris.io\public\brands\jr-diesel-embed-0.png'
$outPath = 'c:\Users\felly\OneDrive\Desktop\elevaris.io\public\brands\jr-diesel-logo.png'

$color = [System.Drawing.Bitmap]::FromFile($colorPath)
$mask = [System.Drawing.Bitmap]::FromFile($maskPath)
Write-Output ("color {0}x{1} mask {2}x{3}" -f $color.Width, $color.Height, $mask.Width, $mask.Height)

$scaledMask = New-Object System.Drawing.Bitmap $color.Width, $color.Height
$g = [System.Drawing.Graphics]::FromImage($scaledMask)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.DrawImage($mask, 0, 0, $color.Width, $color.Height)
$g.Dispose()

$out = New-Object System.Drawing.Bitmap $color.Width, $color.Height, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$minX = $color.Width; $minY = $color.Height; $maxX = 0; $maxY = 0

for ($y = 0; $y -lt $color.Height; $y++) {
  for ($x = 0; $x -lt $color.Width; $x++) {
    $c = $color.GetPixel($x, $y)
    $m = $scaledMask.GetPixel($x, $y)
    $alpha = [Math]::Max($m.R, [Math]::Max($m.G, $m.B))
    # Keep dark logo edges that sit just outside a tight mask by also keeping non-black artwork.
    $luma = [int](0.2126 * $c.R + 0.7152 * $c.G + 0.0722 * $c.B)
    if ($luma -gt 18) { $alpha = [Math]::Max($alpha, [Math]::Min(255, ($luma - 12) * 4)) }
    if ($alpha -lt 8) { $alpha = 0 }
    $out.SetPixel($x, $y, [System.Drawing.Color]::FromArgb($alpha, $c.R, $c.G, $c.B))
    if ($alpha -gt 12) {
      if ($x -lt $minX) { $minX = $x }
      if ($y -lt $minY) { $minY = $y }
      if ($x -gt $maxX) { $maxX = $x }
      if ($y -gt $maxY) { $maxY = $y }
    }
  }
}

$pad = 18
$minX = [Math]::Max(0, $minX - $pad)
$minY = [Math]::Max(0, $minY - $pad)
$maxX = [Math]::Min($color.Width - 1, $maxX + $pad)
$maxY = [Math]::Min($color.Height - 1, $maxY + $pad)
$cropW = $maxX - $minX + 1
$cropH = $maxY - $minY + 1
$crop = New-Object System.Drawing.Bitmap $cropW, $cropH, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$cg = [System.Drawing.Graphics]::FromImage($crop)
$cg.DrawImage($out, (New-Object System.Drawing.Rectangle 0, 0, $cropW, $cropH), (New-Object System.Drawing.Rectangle $minX, $minY, $cropW, $cropH), [System.Drawing.GraphicsUnit]::Pixel)
$cg.Dispose()
$crop.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
Write-Output ("saved {0}x{1} crop from {2},{3}" -f $cropW, $cropH, $minX, $minY)

$color.Dispose(); $mask.Dispose(); $scaledMask.Dispose(); $out.Dispose(); $crop.Dispose()
