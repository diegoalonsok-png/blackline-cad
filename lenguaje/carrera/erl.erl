-module(erl).
-export([main/1]).
it(CX,CY,X,Y,K) when K<200,X*X+Y*Y=<4.0->it(CX,CY,X*X-Y*Y+CX,2.0*X*Y+CY,K+1);it(_,_,_,_,K)->K.
a(200,_,S)->S;a(J,200,S)->a(J+1,0,S);a(J,I,S)->a(J,I+1,S+it(I/100.0-1.5,J/100.0-1.0,0.0,0.0,0)).
b(0,_,P)->P;b(N,X,P)->Y=(X*171+11213) rem 53125,b(N-1,Y,case Y rem 2 of 0->P+1;_->P end).
r(_,0,R)->R;r(M,N,_)->r(M,N-1,case M of "1"->a(0,0,0);_->b(4000000,42,0) end).
main([M,N])->io:format("~p~n",[r(atom_to_list(M),list_to_integer(atom_to_list(N)),0)]),halt().
