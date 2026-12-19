# 处理图片素材 → public/images（更换测速截图后运行：npm run images）
# 1) 已有 WebP 原图直接复制为 ASCII 文件名；只有 PNG 的截图（飞猫云）缩放为 1200px 宽 JPEG。
# 2) 生成 OG 分享图、favicon PNG、apple-touch-icon。
# 读取 data/speedtests.json 中的 image.src / image.out，不在此脚本中硬编码品牌与图片对应关系。
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$dst = Join-Path $root 'public\images\speed'
New-Item -ItemType Directory -Force $dst | Out-Null
$data = Get-Content (Join-Path $root 'data\speedtests.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$items = @($data.latency) + @($data.bandwidth)

$jpeg = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$ep = New-Object System.Drawing.Imaging.EncoderParameters 1
$ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), 84L

foreach ($it in $items) {
  $src = Join-Path $root $it.image.src
  $out = Join-Path $dst $it.image.out
  if (-not (Test-Path $src)) { Write-Warning "缺少原图：$($it.image.src)（页面将只显示文字数据）"; continue }
  if ($src.ToLower().EndsWith('.webp')) {
    Copy-Item $src $out -Force
  } else {
    $img = [System.Drawing.Image]::FromFile($src)
    $w = [Math]::Min(1200, $img.Width); $h = [int]([double]$img.Height * $w / $img.Width)
    $bmp = New-Object System.Drawing.Bitmap $w, $h
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.Clear([System.Drawing.Color]::White)
    $g.DrawImage($img, 0, 0, $w, $h)
    $bmp.Save($out, $jpeg, $ep)
    $g.Dispose(); $bmp.Dispose(); $img.Dispose()
  }
  Write-Host "OK  $($it.brand) → images/speed/$($it.image.out)"
}

# ---------- 品牌图形 ----------
$blue = [System.Drawing.ColorTranslator]::FromHtml('#245BDB')
$ink = [System.Drawing.ColorTranslator]::FromHtml('#172033')
$bg = [System.Drawing.ColorTranslator]::FromHtml('#F6F8FB')
$orange = [System.Drawing.ColorTranslator]::FromHtml('#E99A32')
$green = [System.Drawing.ColorTranslator]::FromHtml('#16A36A')
$font = 'Microsoft YaHei'

function New-RoundRect($x, $y, $w, $h, $r) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $p.AddArc($x, $y, $r * 2, $r * 2, 180, 90); $p.AddArc($x + $w - $r * 2, $y, $r * 2, $r * 2, 270, 90)
  $p.AddArc($x + $w - $r * 2, $y + $h - $r * 2, $r * 2, $r * 2, 0, 90); $p.AddArc($x, $y + $h - $r * 2, $r * 2, $r * 2, 90, 90)
  $p.CloseFigure(); return $p
}
function Save-Icon($size, $path) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'; $g.TextRenderingHint = 'AntiAliasGridFit'
  $g.Clear([System.Drawing.Color]::Transparent)
  $g.FillPath((New-Object System.Drawing.SolidBrush $blue), (New-RoundRect 0 0 $size $size ([int]($size * 0.22))))
  $f = New-Object System.Drawing.Font('Arial', [single]($size * 0.42), [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $sf = New-Object System.Drawing.StringFormat; $sf.Alignment = 'Center'; $sf.LineAlignment = 'Center'
  $g.DrawString('JK', $f, [System.Drawing.Brushes]::White, (New-Object System.Drawing.RectangleF 0, ([single]($size * 0.02)), $size, $size), $sf)
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $bmp.Dispose()
}
Save-Icon 32 (Join-Path $root 'public\favicon-32.png')
Save-Icon 180 (Join-Path $root 'public\apple-touch-icon.png')
Save-Icon 512 (Join-Path $root 'public\images\logo-512.png')

# OG 分享图 1200×630
$W = 1200; $H = 630
$bmp = New-Object System.Drawing.Bitmap $W, $H
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = 'AntiAlias'; $g.TextRenderingHint = 'AntiAliasGridFit'
$g.Clear($bg)
$g.FillRectangle((New-Object System.Drawing.SolidBrush $blue), 0, 0, $W, 12)
$g.FillPath((New-Object System.Drawing.SolidBrush $blue), (New-RoundRect 80 90 96 96 22))
$g.DrawString('JK', (New-Object System.Drawing.Font('Arial', 40, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)), [System.Drawing.Brushes]::White, 96, 112)
$g.DrawString('JK机场', (New-Object System.Drawing.Font($font, 44, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)), (New-Object System.Drawing.SolidBrush $ink), 200, 108)
$g.DrawString('2026—2027 机场推荐速览', (New-Object System.Drawing.Font($font, 64, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)), (New-Object System.Drawing.SolidBrush $ink), 74, 230)
$g.DrawString('最低价格 · 节点测速截图 · 网络状态记录', (New-Object System.Drawing.Font($font, 36, [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)), (New-Object System.Drawing.SolidBrush $blue), 80, 330)
$card = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::White)
$pen = New-Object System.Drawing.Pen -ArgumentList ([System.Drawing.ColorTranslator]::FromHtml('#E5EAF2')), 2
$labels = @(@('入门小包月付', '¥15 起', $orange), @('测速时段', '6 个', $blue), @('推荐排名', '21 家', $green))
for ($i = 0; $i -lt 3; $i++) {
  $x = 80 + $i * 352
  $rr = New-RoundRect $x 430 328 120 16
  $g.FillPath($card, $rr); $g.DrawPath($pen, $rr)
  $g.DrawString($labels[$i][0], (New-Object System.Drawing.Font($font, 24, [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)), (New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#5B6678'))), ($x + 24), 448)
  $g.DrawString($labels[$i][1], (New-Object System.Drawing.Font($font, 40, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)), (New-Object System.Drawing.SolidBrush $labels[$i][2]), ($x + 22), 486)
}
$g.DrawString('jkjichang.blog', (New-Object System.Drawing.Font('Arial', 26, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)), (New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#5B6678'))), 940, 120)
$bmp.Save((Join-Path $root 'public\images\og-jkjichang.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()
Write-Host 'OK  favicon / apple-touch-icon / logo-512 / og-jkjichang.png'
