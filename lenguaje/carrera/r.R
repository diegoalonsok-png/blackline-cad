v<-commandArgs(TRUE)
a<-function(){s<-0L;for(j in 0:199)for(i in 0:199){cx<-i/100-1.5;cy<-j/100-1;x<-0;y<-0;k<-0L;while(k<200L&&x*x+y*y<=4){t<-x*x-y*y+cx;y<-2*x*y+cy;x<-t;k<-k+1L};s<-s+k};s}
b<-function(){x<-42L;p<-0L;for(i in 1:4000000){x<-(x*171L+11213L)%%53125L;if(x%%2L==0L)p<-p+1L};p}
r<-0;n<-as.integer(v[2]);while(n>0){r<-if(v[1]=="1")a()else b();n<-n-1};cat(r,"\n")
