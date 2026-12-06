import {parseSrt, serialize, plan, timestamp} from './timing.mjs';

const $ = id => document.getElementById(id);
const sample = `1
00:00:00,700 --> 00:00:02,050
The light is still on.

2
00:00:02,800 --> 00:00:04,000
Somebody must have stayed behind.

3
00:00:04,350 --> 00:00:05,300
Wait for the bell.

4
00:00:06,100 --> 00:00:07,250
[A key turns in the second lock.]

5
00:00:08,000 --> 00:00:09,850
We can go home now.`;
let original = parseSrt(sample), retimed = [], selected = 1, filename = 'The Last Rehearsal';
const html = (tag, cls, text) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
};
const fmt = ms => timestamp(ms).slice(3).replace(',', '.');
const cps = cue => 1000*cue.count/(cue.b - cue.a);

function render() {
  const speed = +$('speed').value, pad = +$('pad').value;
  $('goal').textContent = speed + ' cps';
  $('room').textContent = (pad/1000).toFixed(1) + ' s';
  const tokens = $('cuts').value.trim() ? $('cuts').value.split(',').map(x => x.trim()) : [];
  if (tokens.some(x => !/^\d+(?:\.\d{1,3})?$/.test(x) || Number(x)>360000)) {
    $('err').textContent = 'Use seconds such as 5.4, 10.8. Export is paused until the cut list is valid.';
    $('download').disabled = true;
    return;
  }
  $('err').textContent = '';
  $('download').disabled = false;
  const cuts = tokens.map(x => Math.round(+x * 1000));
  retimed = plan(original, cuts, speed, pad);
  const first = Math.max(0, selected-3), end = Math.min(original.length, first+7);
  const left = Math.max(0, Math.min(original[first].a, retimed[first].a)-700);
  const right = Math.max(original[end-1].b, retimed[end-1].b)+700;
  const width = right-left, timeline = $('timeline');
  timeline.replaceChildren();
  for (const [i, track] of [original,retimed].entries()) {
    const row = html('div','track');
    for (let j=first; j<end; j++) {
      const c=track[j], b=html('button','block '+(i?'new':'old')+(j===selected?' selected':''),String(j+1).padStart(2,'0'));
      b.style.left = 100*(c.a-left)/width+'%';
      b.style.width = 100*(c.b-c.a)/width+'%';
      b.title = (i?'Retimed':'Original') + ' cue '+(j+1)+': '+c.text;
      b.setAttribute('aria-label', b.title);
      b.onclick = () => { selected=j; render(); document.querySelectorAll('.cue')[j].focus(); };
      row.append(b);
    }
    timeline.append(row);
  }
  for (const cut of cuts.filter(x => x>=left && x<=right)) {
    const line=html('i','cutline'); line.style.left=100*(cut-left)/width+'%'; timeline.append(line);
  }
  const ruler=html('div','ruler');
  for(let i=0;i<=4;i++) ruler.append(html('span','',fmt(Math.round(left+width*i/4))));
  timeline.append(ruler);
  $('window').textContent='Cues '+(first+1)+'–'+end+' / '+original.length;
  $('reel').textContent=filename;
  const over = arr => arr.filter(c => cps(c)>speed+1e-7).length;
  $('stats').textContent = over(original)+' → '+over(retimed)+' over target';
  $('list').replaceChildren();
  original.forEach((before,j) => {
    const after = retimed[j];
    const row=html('button','cue'); row.type='button'; row.setAttribute('aria-current',String(j===selected));
    const content=html('span',''); content.append(html('span','time',String(j+1).padStart(2,'0')+'  '+fmt(after.a)+' – '+fmt(after.b)),html('span','words',before.text.replace(/\n/g,' / ')));
    const rate=html('span','rate'+(cps(after)>speed?' over':''),cps(before).toFixed(1)+' → ');
    rate.append(html('b','',cps(after).toFixed(1)),document.createTextNode(' cps'));
    row.append(content,rate); row.onclick=()=>{selected=j;render();document.querySelectorAll('.cue')[j].focus({preventScroll:true});}; $('list').append(row);
  });
}

$('import').onclick=()=>$('file').click();
$('file').onchange=async e=>{
  const f=e.target.files[0]; if (!f) return;
  try {
    if(f.size>2000000) throw Error('Open a subtitle file smaller than 2 MB.');
    const cues=parseSrt(await f.text());
    original=cues; $('cuts').value=''; filename=f.name; selected=0; render(); $('list').scrollTop=0;
  } catch(error){$('err').textContent=error.message+' The previous reel remains open.';}
  e.target.value='';
};
for(const id of ['speed','pad','cuts']) $(id).oninput=render;
$('reset').onclick=()=>{original=parseSrt(sample);selected=1;filename='The Last Rehearsal';$('speed').value=17;$('pad').value=1200;$('cuts').value='5.4, 10.8';render();};
$('download').onclick=()=>{
  if($('download').disabled || !retimed.length) return;
  const a=html('a'), url=URL.createObjectURL(new Blob([serialize(retimed)],{type:'application/x-subrip;charset=utf-8'}));
  a.href=url;a.download=filename.replace(/\.srt$/i,'')+'.roomtone.srt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
render();
