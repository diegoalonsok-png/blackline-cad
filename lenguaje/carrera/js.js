const a=()=>{let s=0;for(let j=0;j<200;j++)for(let i=0;i<200;i++){const cx=i/100-1.5,cy=j/100-1;let x=0,y=0,k=0;while(k<200&&x*x+y*y<=4){const t=x*x-y*y+cx;y=2*x*y+cy;x=t;k++}s+=k}return s},b=()=>{let x=42,p=0;for(let i=0;i<4000000;i++){x=(x*171+11213)%53125;if(x%2===0)p++}return p};
let r=0;for(let n=+process.argv[3];n>0;n--)r=process.argv[2]==='1'?a():b();console.log(r)
