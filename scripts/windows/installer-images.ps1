# Genera las imágenes del instalador (BMP que exige NSIS) a partir del logo de Ivystock.
#   sidebar.bmp 164x314: grafito con aurora menta/cian, logo y nombre.
#   header.bmp  150x57:  fondo claro (el encabezado de NSIS es blanco), logo y nombre.
# Se dibujan al doble de tamaño: NSIS las ajusta al control y así se ven nítidas con Windows al 125-200 %.
#Requires -Version 5.1
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$Root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$Logo = [Drawing.Image]::FromFile((Join-Path $Root 'frontend\src\lib\assets\logo\logo.png'))
$Out = Join-Path $Root 'frontend\src-tauri\windows'
New-Item -ItemType Directory -Force -Path $Out | Out-Null

$Scale = 2

function New-Canvas([int]$W, [int]$H) {
    $bmp = New-Object Drawing.Bitmap ($W * $Scale), ($H * $Scale), ([Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $g = [Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = 'AntiAlias'
    $g.InterpolationMode = 'HighQualityBicubic'
    $g.TextRenderingHint = 'AntiAliasGridFit'
    $g.ScaleTransform($Scale, $Scale)
    return $bmp, $g
}

function Add-Glow($g, [float]$X, [float]$Y, [float]$R, [Drawing.Color]$Color) {
    $path = New-Object Drawing.Drawing2D.GraphicsPath
    $path.AddEllipse($X - $R, $Y - $R, 2 * $R, 2 * $R)
    $brush = New-Object Drawing.Drawing2D.PathGradientBrush $path
    $brush.CenterColor = $Color
    $brush.SurroundColors = @([Drawing.Color]::FromArgb(0, $Color))
    $g.FillPath($brush, $path)
}

# Barra lateral
$bmp, $g = New-Canvas 164 314
$g.Clear([Drawing.Color]::FromArgb(11, 14, 18))
Add-Glow $g 30 40 120 ([Drawing.Color]::FromArgb(90, 62, 240, 181))
Add-Glow $g 150 110 110 ([Drawing.Color]::FromArgb(80, 56, 189, 248))
Add-Glow $g 60 300 90 ([Drawing.Color]::FromArgb(40, 62, 240, 181))
$g.DrawImage($Logo, 50, 82, 64, 64)
$center = New-Object Drawing.StringFormat
$center.Alignment = 'Center'
$g.DrawString('Ivystock', (New-Object Drawing.Font 'Segoe UI Semibold', 17), [Drawing.Brushes]::White, (New-Object Drawing.RectangleF 0, 158, 164, 34), $center)
$muted = New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(147, 161, 175))
$g.DrawString("Inventario y`npunto de venta", (New-Object Drawing.Font 'Segoe UI', 8.5), $muted, (New-Object Drawing.RectangleF 0, 192, 164, 40), $center)
$bmp.Save((Join-Path $Out 'sidebar.bmp'), [Drawing.Imaging.ImageFormat]::Bmp)
$g.Dispose(); $bmp.Dispose()

# Encabezado
$bmp, $g = New-Canvas 150 57
$g.Clear([Drawing.Color]::White)
$g.DrawImage($Logo, 14, 12, 33, 33)
$ink = New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(11, 18, 24))
$g.DrawString('Ivystock', (New-Object Drawing.Font 'Segoe UI Semibold', 14), $ink, 52, 14)
$bmp.Save((Join-Path $Out 'header.bmp'), [Drawing.Imaging.ImageFormat]::Bmp)
$g.Dispose(); $bmp.Dispose()
$Logo.Dispose()
Write-Host "Imágenes del instalador en $Out"
