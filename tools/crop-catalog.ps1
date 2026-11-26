param([int]$Cols=0,[int]$Rows=0,[string[]]$Sheets,[string]$List="$env:USERPROFILE\Downloads\catalog-list.txt",[int]$Gap=30)
$root=Split-Path $PSScriptRoot -Parent
if(-not $Sheets){$Sheets=@(Get-ChildItem "$env:USERPROFILE\Downloads\catalog-sheet*.png" | Sort-Object Name | ForEach-Object FullName)}
if(-not $Sheets){ "No sheets found. Save them in Downloads as catalog-sheet1.png, catalog-sheet2.png ..." | Tee-Object -Variable o | Out-Host; $o | Set-Clipboard; return }
if(-not ('CatCrop' -as [type])){ Add-Type -ReferencedAssemblies System.Drawing -Path (Join-Path $PSScriptRoot 'CatCrop.cs') }
$out=Join-Path $root 'public\assets\catalog'; New-Item -ItemType Directory -Force $out | Out-Null
Get-ChildItem $out -Filter *.png -ErrorAction SilentlyContinue | Remove-Item -Force
$meta=@{}
if(Test-Path $List){ foreach($l in (Get-Content $List -Encoding UTF8)){ if($l -match '^\s*(\d+)\s*\|(.*)$'){ $meta[[int]$Matches[1]]=@($Matches[2].Split('|') | ForEach-Object { $v=$_.Trim(); if($v -eq '-'){''}else{$v} }) } } }
$items=@(); $k=0; $log=@()
foreach($s in $Sheets){
  $rects=$(if($Cols -gt 0){[CatCrop]::DetectGrid($s,$Cols,$Rows)}else{[CatCrop]::Detect($s,$Gap)}); $log+="$(Split-Path $s -Leaf): $($rects.Count) items found"
  foreach($r in $rects){
    $k++; $f=$meta[$k]
    $name=if($f -and $f.Count -gt 0 -and $f[0]){$f[0]}else{"Item $k"}
    $model=if($f -and $f.Count -gt 1){$f[1]}else{''}
    $spec=if($f -and $f.Count -gt 2){$f[2]}else{''}
    $size=if($f -and $f.Count -gt 3){$f[3]}else{''}
    $base=if($model){$model}else{$name}
    $slug=($base.ToLower() -replace '[^a-z0-9]+','-').Trim('-')
    $file="{0:00}-{1}.png" -f $k,$slug
    [CatCrop]::Save($s,$r,(Join-Path $out $file),6)
    $items+=[pscustomobject]@{n=$k;img="/assets/catalog/$file";name=$name;model=$model;spec=$spec;size=$size}
  }
}
if($meta.Count -ne $k){ $log+="WARNING: $k images cropped but $($meta.Count) names in the list. Check the numbering." }
$json=ConvertTo-Json -InputObject $items -Depth 3
[IO.File]::WriteAllText((Join-Path $out 'catalog.json'),$json,(New-Object Text.UTF8Encoding($false)))
$log+="Done: $k cropped to public\assets\catalog, catalog.json written."
$log | Tee-Object -Variable o | Out-Host; $o | Set-Clipboard