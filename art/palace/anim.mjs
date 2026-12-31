// Draws every moving part of the palace (closed, half open, opening, open, fully lit) into plates-anim/.
// Usage: npm install, then: node anim.mjs 100 palace && node anim.mjs 100 home && node anim.mjs 100 small
// Then: node web.mjs ../../public/scene     (needs Google Chrome and a graphics card)
import http from 'node:http';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import{spawn}from'node:child_process';
const dir=import.meta.dirname,out=path.join(import.meta.dirname,'plates-anim'),tags={},tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hawa-')),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.woff':'font/woff'};
let done;const end=new Promise((ok,no)=>{done=ok;setTimeout(()=>no(new Error('timed out')),900000).unref()});
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);if(q.method=='POST'){const b=[];q.on('data',d=>b.push(d)).on('end',()=>{if(u=='/done')done();else if(u.startsWith('/error/')){console.error(u.slice(7));process.exit(1)}else {const n=path.basename(u);fs.writeFileSync(path.join(out,n+'.jpg'),Buffer.concat(b));tags[n]=JSON.parse(new URL(q.url,'http://x').searchParams.get('t'))};s.end()});return}
 const f=path.join(dir,u);if(!f.startsWith(dir+path.sep)||!fs.existsSync(f)){s.statusCode=404;return s.end()}s.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(s)});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const url=`http://127.0.0.1:${srv.address().port}/hawa-evening.html`,bin='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',base=['--headless=new','--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--hide-scrollbars','--window-size=2880,900'];
const go=(n,a)=>spawn(bin,[...base,`--user-data-dir=${tmp}/${n}`,...a],{stdio:'ignore'});
fs.mkdirSync(out,{recursive:true});
const c=go('b',['--remote-debugging-port=0',url+'#anim='+process.argv[3]+'&q='+(process.argv[2]||160)]);try{await end}finally{c.kill();srv.close()}
fs.writeFileSync(path.join(out,'tags-'+process.argv[3]+'.json'),JSON.stringify(tags));
fs.rmSync(tmp,{recursive:true,force:true,maxRetries:20,retryDelay:200});console.log('made',out);process.exit(0);
