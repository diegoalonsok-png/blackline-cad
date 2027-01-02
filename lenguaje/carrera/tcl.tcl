proc a {} {set s 0;for {set j 0} {$j<200} {incr j} {for {set i 0} {$i<200} {incr i} {set cx [expr {$i/100.0-1.5}];set cy [expr {$j/100.0-1.0}];set x 0.0;set y 0.0;set k 0;while {$k<200&&$x*$x+$y*$y<=4.0} {set t [expr {$x*$x-$y*$y+$cx}];set y [expr {2.0*$x*$y+$cy}];set x $t;incr k};incr s $k}};return $s}
proc b {} {set x 42;set p 0;for {set i 0} {$i<4000000} {incr i} {set x [expr {($x*171+11213)%53125}];if {$x%2==0} {incr p}};return $p}
set r 0;for {set n [lindex $argv 1]} {$n>0} {incr n -1} {if {[lindex $argv 0]==1} {set r [a]} else {set r [b]}};puts $r
