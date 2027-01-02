sub a1{my $s=0;for my $j(0..199){for my $i(0..199){my($cx,$cy,$x,$y,$k)=($i/100.0-1.5,$j/100.0-1.0,0,0,0);while($k<200&&$x*$x+$y*$y<=4.0){my $t=$x*$x-$y*$y+$cx;$y=2.0*$x*$y+$cy;$x=$t;$k++}$s+=$k}}$s}
sub b1{my($x,$p)=(42,0);for my $i(1..4000000){$x=($x*171+11213)%53125;$p++ if $x%2==0}$p}
my $r=0;for(1..$ARGV[1]){$r=$ARGV[0]==1?a1():b1()}print "$r\n";
