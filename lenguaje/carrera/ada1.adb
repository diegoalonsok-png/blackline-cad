with Ada.Text_IO,Ada.Command_Line;procedure Ada1 is R:Integer:=0;
function A return Integer is S,K:Integer:=0;Cx,Cy,X,Y,T:Long_Float;begin for J in 0..199 loop for I in 0..199 loop Cx:=Long_Float(I)/100.0-1.5;Cy:=Long_Float(J)/100.0-1.0;X:=0.0;Y:=0.0;K:=0;while K<200 and then X*X+Y*Y<=4.0 loop T:=X*X-Y*Y+Cx;Y:=2.0*X*Y+Cy;X:=T;K:=K+1;end loop;S:=S+K;end loop;end loop;return S;end A;
function B return Integer is X:Integer:=42;P:Integer:=0;begin for I in 1..4000000 loop X:=(X*171+11213) rem 53125;if X rem 2=0 then P:=P+1;end if;end loop;return P;end B;
begin for N in 1..Integer'Value(Ada.Command_Line.Argument(2)) loop if Ada.Command_Line.Argument(1)="1" then R:=A;else R:=B;end if;end loop;Ada.Text_IO.Put_Line(Integer'Image(R));end Ada1;
