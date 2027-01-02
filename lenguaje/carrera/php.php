<?php function a(){$s=0;for($j=0;$j<200;$j++)for($i=0;$i<200;$i++){$cx=$i/100.0-1.5;$cy=$j/100.0-1.0;$x=$y=0.0;$k=0;while($k<200&&$x*$x+$y*$y<=4.0){$t=$x*$x-$y*$y+$cx;$y=2.0*$x*$y+$cy;$x=$t;$k++;}$s+=$k;}return $s;}
function b(){$x=42;$p=0;for($i=0;$i<4000000;$i++){$x=($x*171+11213)%53125;if($x%2==0)$p++;}return $p;}
$r=0;for($n=(int)$argv[2];$n>0;$n--)$r=$argv[1]=="1"?a():b();echo $r,"\n";
