# Foto vere del 18/12/2026 -> sito (mappa in FOTO-18-12.md).
#
#   .\scripts\foto-18-12.ps1             PROVA: elenca cosa va dove e crea il provino (screenshots/19-12/provino-foto-18-12.jpg)
#   .\scripts\foto-18-12.ps1 -Scrivi     converte le foto e le mette nel sito, poi fa la build di controllo
#   .\scripts\foto-18-12.ps1 -Pubblica   come -Scrivi, poi commit e push sul ramo di ANTEPRIMA (mai su main)
#
# Prima di -Scrivi: aprire il provino e rinominare «scarta-...» le foto con persone, bottiglie o calendari.
param([switch]$Scrivi, [switch]$Pubblica)

$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)

if (-not ($Scrivi -or $Pubblica)) {
  python scripts/foto-18-12.py
  exit $LASTEXITCODE
}

python scripts/foto-18-12.py --scrivi
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$env:SWC_NATIVE_BINDING_CACHE = "C:\Users\ricca\swcc"
npm run build
if ($LASTEXITCODE -ne 0) { Write-Host "Build fallita: niente pubblicazione."; exit 1 }

if ($Pubblica) {
  $ramo = (git rev-parse --abbrev-ref HEAD).Trim()
  if ($ramo -eq "main") { Write-Host "Sei su main: le foto si pubblicano prima in anteprima. Passa al ramo migliorie-19-12."; exit 1 }
  git add public/foto public/foto-nuove public/foto-prodotti
  git commit -m "Foto vere del 18/12: sede, officina, collaudo, magazzino"
  git push nuovo $ramo
  Write-Host "Anteprima in aggiornamento su Vercel (ramo $ramo)."
}
