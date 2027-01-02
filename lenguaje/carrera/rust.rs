#[inline(never)] fn a()->i32{let mut s=0;for j in 0..200{for i in 0..200{let cx=i as f64/100.0-1.5;let cy=j as f64/100.0-1.0;let(mut x,mut y,mut k)=(0.0f64,0.0f64,0);while k<200&&x*x+y*y<=4.0{let t=x*x-y*y+cx;y=2.0*x*y+cy;x=t;k+=1;}s+=k;}}s}
#[inline(never)] fn b()->i32{let(mut x,mut p)=(42i32,0);for _ in 0..4000000{x=(x*171+11213)%53125;if x%2==0{p+=1}}p}
fn main(){let v:Vec<String>=std::env::args().collect();let m:i32=v[1].parse().unwrap();let f=std::hint::black_box(if m==1{a as fn()->i32}else{b});let mut r=0;for _ in 0..v[2].parse::<i32>().unwrap(){r=f();}println!("{}",r)}
