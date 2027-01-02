program p
character(20)::c;integer::m,n,r,q
call get_command_argument(1,c);read(c,*)m;call get_command_argument(2,c);read(c,*)n
r=0
do q=1,n
if(m==1)then;r=a(q);else;r=b(q);end if
end do
print '(i0)',r
contains
integer function a(z);integer,intent(in)::z;integer::i,j,k;real(8)::cx,cy,x,y,t;a=0*z
do j=0,199;do i=0,199;cx=i/100d0-1.5d0;cy=j/100d0-1d0;x=0;y=0;k=0
do while(k<200);if(x*x+y*y>4d0)exit;t=x*x-y*y+cx;y=2*x*y+cy;x=t;k=k+1;end do
a=a+k;end do;end do;end function
integer function b(z);integer,intent(in)::z;integer::x,i;b=0*z;x=42
do i=1,4000000;x=mod(x*171+11213,53125);if(mod(x,2)==0)b=b+1;end do;end function
end program
