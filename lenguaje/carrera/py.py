import sys
def a():
    s=0
    for j in range(200):
        for i in range(200):
            cx=i/100.0-1.5;cy=j/100.0-1.0;x=y=0.0;k=0
            while k<200 and x*x+y*y<=4.0:
                t=x*x-y*y+cx;y=2.0*x*y+cy;x=t;k+=1
            s+=k
    return s
def b():
    x=42;p=0
    for i in range(4000000):
        x=(x*171+11213)%53125
        if x%2==0:p+=1
    return p
r=0
for _ in range(int(sys.argv[2])):r=a() if sys.argv[1]=='1' else b()
print(r)
