let a()=let s=ref 0 in for j=0 to 199 do for i=0 to 199 do let cx=float i/.100.-.1.5 and cy=float j/.100.-.1. in let x=ref 0. and y=ref 0. and k=ref 0 in while !k<200&& !x*. !x+. !y*. !y<=4. do let t= !x*. !x-. !y*. !y+.cx in y:=2.*. !x*. !y+.cy;x:=t;incr k done;s:= !s+ !k done done;!s
let b()=let x=ref 42 and p=ref 0 in for _=1 to 4000000 do x:=(!x*171+11213)mod 53125;if !x mod 2=0 then incr p done;!p
let()=let r=ref 0 in for _=1 to int_of_string Sys.argv.(2) do r:=if Sys.argv.(1)="1" then a() else b() done;print_int !r;print_newline()
