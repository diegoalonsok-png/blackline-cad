{$MINFPCONSTPREC 64}program p;uses sysutils;var n,r:longint;
function a:longint;var i,j,k,s:longint;cx,cy,x,y,t:double;begin s:=0;for j:=0 to 199 do for i:=0 to 199 do begin cx:=i/100.0-1.5;cy:=j/100.0-1.0;x:=0;y:=0;k:=0;while(k<200)and(x*x+y*y<=4.0)do begin t:=x*x-y*y+cx;y:=2.0*x*y+cy;x:=t;inc(k)end;s:=s+k end;a:=s end;
function b:longint;var x,i,s:longint;begin s:=0;x:=42;for i:=1 to 4000000 do begin x:=(x*171+11213)mod 53125;if x mod 2=0 then s:=s+1 end;b:=s end;
begin r:=0;for n:=1 to strtoint(paramstr(2)) do if paramstr(1)='1' then r:=a else r:=b;writeln(r)end.
