local function a()local s=0;for j=0,199 do for i=0,199 do local cx,cy,x,y,k=i/100-1.5,j/100-1,0.0,0.0,0;while k<200 and x*x+y*y<=4 do local t=x*x-y*y+cx;y=2*x*y+cy;x=t;k=k+1 end;s=s+k end end;return s end
local function b()local x,p=42,0;for i=1,4000000 do x=(x*171+11213)%53125;if x%2==0 then p=p+1 end end;return p end
local r=0;for n=1,tonumber(arg[2])do if arg[1]=="1"then r=a()else r=b()end end;print(r)
