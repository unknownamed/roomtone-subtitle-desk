import assert from 'node:assert/strict';
import {characters,parseSrt,serialize,plan} from './timing.mjs';

assert.equal(characters('<i>한</i> 🇰🇷'), 3);
const txt='1\r\n00:00:00,250 --> 00:00:01,150\r\nA\r\nB\r\n';
assert.equal(serialize(parseSrt('\uFEFF'+txt)),txt);
assert.throws(()=>parseSrt(txt+'\r\n2\r\n00:00:01,100 --> 00:00:01,200\r\nX'));
let seed=0x241696;
const rand=k=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%k;};
let placements=0;
for(let it=0;it<220;it++) {
  let end=1, cues=[];
  for(let i=0;i<3;i++){let a=end+rand(4),b=a+1+rand(4);cues.push({a,b,count:1+rand(9),text:'x'});end=b;}
  const cuts=[rand(end+2)], cap=3, speed=1000;
  const result=plan(cues,cuts,speed,cap), lengths=result.map(c=>c.b-c.a);
  const bounds=cues.map((c,i)=>({
    lo: Math.max(0,c.a-cap,i?cues[i-1].b:0,...cuts.filter(x=>x<=c.a)),
    hi: Math.min(c.b+cap,i===2?Infinity:cues[i+1].a,...cuts.filter(x=>x>=c.b))
  }));
  let bestShare=-1,bestLengths=[];
  function enumerate(i,prev,ds) {
    if(i===3){
      placements++;
      const share=step=>ds.every((d,j)=>{
        const base=cues[j].b-cues[j].a,need=Math.min(2*cap,Math.max(0,cues[j].count-base));
        return d>=base+Math.round(need*step/1000);
      });
      let l=0,h=1000;while(l<h){let m=Math.ceil((l+h)/2);if(share(m))l=m;else h=m-1;}
      const comparison=ds.findIndex((d,j)=>d!==bestLengths[j]);
      if(l>bestShare || (l===bestShare && comparison>=0 && ds[comparison]>bestLengths[comparison])) {bestShare=l;bestLengths=[...ds];}
      return;
    }
    const c=cues[i],limit=Math.max(c.b-c.a,c.count);
    for(let a=Math.max(prev,bounds[i].lo);a<=c.a;a++)
      for(let b=c.b;b<=bounds[i].hi&&b-a<=limit;b++)enumerate(i+1,b,[...ds,b-a]);
  }
  enumerate(0,0,[]);
  assert.deepEqual(lengths,bestLengths);
  result.forEach((c,i)=>{assert(c.a<=cues[i].a&&c.b>=cues[i].b&&c.a>=bounds[i].lo&&c.b<=bounds[i].hi);if(i)assert(c.a>=result[i-1].b);});
}
console.log('220 randomized reels compared with '+placements+' legal allocations. SRT roundtrip, overlap rejection and Unicode checks passed.');
