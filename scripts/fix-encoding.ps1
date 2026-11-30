# Fix UTF-8 encoding issues in HTML files
# Este script corrige caracteres mal codificados en archivos HTML

$ErrorActionPreference = "Stop"
$fixedCount = 0

# Buscar archivos HTML en PRONAT
$files = Get-ChildItem -Path "src\app\Components\layout\Pages\PRONAT" -Filter "*.html" -Recurse

foreach ($file in $files) {
    try {
        # Leer archivo como bytes
        $bytes = [System.IO.File]::ReadAllBytes($file.FullName)
        $content = [System.Text.Encoding]::UTF8.GetString($bytes)
        $originalContent = $content
        
        # Reemplazar caracteres corruptos
        $replacements = @{
            'âŒ' = '❌'
            'âœ…' = '✅'
            'â€œ' = '"'
            'â€' = '"'
            'â€™' = "'"
            'âœ"' = '✓'
            'â†'' = '→'
            'â—' = '◆'
            'â˜' = '☑'
            # Por si acaso quedaron acentos
            'Ã³' = 'ó'
            'Ã­' = 'í'
            'Ã¡' = 'á'
            'Ã©' = 'é'
            'Ã±' = 'ñ'
            'Ãº' = 'ú'
            'Ã"' = 'Ó'
            'Ã' = 'Í'
            'Ã' = 'Á'
            'Ã‰' = 'É'
            'Ã'' = 'Ñ'
            'Ãš' = 'Ú'
        }
        
        foreach ($pair in $replacements.GetEnumerator()) {
            $content = $content -replace [regex]::Escape($pair.Key), $pair.Value
        }
        
        if ($content -ne $originalContent) {
            # Escribir con UTF-8 sin BOM
            $utf8NoBom = New-Object System.Text.UTF8Encoding $false
            [System.IO.File]::WriteAllText($file.FullName, $content, $utf8NoBom)
            Write-Host "✓ Corregido: $($file.Name)" -ForegroundColor Green
            $fixedCount++
        }
    }
    catch {
        Write-Host "✗ Error en $($file.Name): $_" -ForegroundColor Red
    }
}

Write-Host "`n===== RESUMEN =====" -ForegroundColor Cyan
Write-Host "Archivos corregidos: $fixedCount" -ForegroundColor Yellow
