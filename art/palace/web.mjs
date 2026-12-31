// Turns plates-anim/ into the small WebP files of the site. Usage: node web.mjs <app>/public/scene
import sharp from 'sharp'; import fs from 'node:fs';
const P='plates-anim/',O=process.argv[2]+'/',q={quality:80,effort:6};
const pic=(n,w,o=n)=>sharp(P+n+'.jpg').resize(w).webp(q).toFile(`${O}${o}-${w}.webp`);
// the still palace with a see-through sky, so real clouds can move behind it
const cut=async(n,w)=>{const m=await sharp(P+n+'.cut.jpg').resize(w).extractChannel(0).toBuffer();return sharp(await sharp(P+n+'.jpg').resize(w).removeAlpha().toBuffer()).joinChannel(m).webp({...q,alphaQuality:85}).toFile(`${O}${n}-${w}.webp`)};
const jobs=[];for(const v of['palace','home']){for(const w of[1440,2160]){jobs.push(cut(v+'-shut',w),pic(v+'-open',w))}for(const s of['s1','s2','s3','s4'])jobs.push(pic(`${v}-${s}`,1440));jobs.push(pic(v+'-sky',720))}
for(const w of[1440,2160])jobs.push(pic('palace-half',w),pic('palace-full',w));jobs.push(pic('palace-h1',1440),cut('phone-home',780),pic('phone-sky',390));
for(const s of['shut','h1','half','s2','s4','open'])jobs.push(pic('window-'+s,780));for(const s of['client','developer'])for(const k of['rest','open'])jobs.push(pic(`${s}-${k}`,960));
// drifting clouds: long soft streaks that repeat without a seam
{const W=1600,H=360,b=Buffer.alloc(W*H*4),h=(x,y,s)=>{let n=Math.imul(x*374761393+y*668265263+s*1442695041,1274126177);n^=n>>>15;n=Math.imul(n,2246822507);return((n^n>>>13)>>>0)/4294967296},
 vn=(x,y,p,s)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g),a=(m,n)=>h(((m%p)+p)%p,n,s);return(a(i,j)*(1-u)+a(i+1,j)*u)*(1-v)+(a(i,j+1)*(1-u)+a(i+1,j+1)*u)*v};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){let n=0,a=.5,p=4;for(let o=0;o<5;o++){n+=a*vn(x/W*p+3*Math.sin(y/H*2)*0,y/H*p*2.1+o*7,p,o+1);a*=.5;p*=2}const t=y/H,e=Math.sin(Math.PI*t)**.8,d=Math.min(Math.max((n-.43)/.3,0),1),k=(y*W+x)*4,m=t*t;b[k]=70+150*m;b[k+1]=48+62*m;b[k+2]=112-2*m;b[k+3]=255*d*d*(3-2*d)*e*.62}
 jobs.push(sharp(b,{raw:{width:W,height:H,channels:4}}).blur(1.2).webp({quality:60,alphaQuality:70}).toFile(O+'clouds-1600.webp'))}
await Promise.all(jobs);
