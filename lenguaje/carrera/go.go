package main
import("fmt";"os";"strconv")
func a()int32{var s int32;for j:=0;j<200;j++{for i:=0;i<200;i++{cx:=float64(i)/100.0-1.5;cy:=float64(j)/100.0-1.0;x,y:=0.0,0.0;var k int32;for k<200&&x*x+y*y<=4.0{t:=x*x-y*y+cx;y=2.0*x*y+cy;x=t;k++};s+=k}};return s}
func b()int32{var x,p int32=42,0;for i:=0;i<4000000;i++{x=(x*171+11213)%53125;if x%2==0{p++}};return p}
func main(){n,_:=strconv.Atoi(os.Args[2]);var r int32;for;n>0;n--{if os.Args[1]=="1"{r=a()}else{r=b()}};fmt.Println(r)}
