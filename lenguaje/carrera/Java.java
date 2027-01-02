public class Java{static int a(){int s=0;for(int j=0;j<200;j++)for(int i=0;i<200;i++){double cx=i/100.0-1.5,cy=j/100.0-1.0,x=0,y=0;int k=0;while(k<200&&x*x+y*y<=4.0){double t=x*x-y*y+cx;y=2.0*x*y+cy;x=t;k++;}s+=k;}return s;}
static int b(){int x=42,p=0;for(int i=0;i<4000000;i++){x=(x*171+11213)%53125;if(x%2==0)p++;}return p;}
public static void main(String[] v){int r=0;for(int n=Integer.parseInt(v[1]);n>0;n--)r=v[0].equals("1")?a():b();System.out.println(r);}}
