def a;s=0;200.times{|j|200.times{|i|cx=i/100.0-1.5;cy=j/100.0-1.0;x=y=0.0;k=0;while k<200&&x*x+y*y<=4.0;t=x*x-y*y+cx;y=2.0*x*y+cy;x=t;k+=1;end;s+=k}};s;end
def b;x=42;p=0;i=0;while i<4000000;x=(x*171+11213)%53125;p+=1 if x%2==0;i+=1;end;p;end
r=0;ARGV[1].to_i.times{r=ARGV[0]=="1" ? a : b};puts r
