"use strict";
new MutationObserver(()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''}}).observe(document,{childList:true,subtree:true})
{
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=(v,d=0)=>v==null||!isFinite(v)?'–':v.toLocaleString('en-IN',{maximumFractionDigits:d,minimumFractionDigits:d});
const big=v=>{if(v==null||!isFinite(v))return'–';const a=Math.abs(v);return a>=1e7?nf(v/1e7,2)+' Cr':a>=1e5?nf(v/1e5,2)+' L':nf(v,a<10?2:a<100?1:0)};
const ALL='';
let D,S={crop:'Rice',state:'Odisha',season:ALL};
const tip=$('#tip');
const showTip=(e,html)=>{tip.innerHTML=html;tip.style.opacity=1;const r=tip.getBoundingClientRect();let x=e.clientX+14,y=e.clientY+14;if(x+r.width>innerWidth-8)x=e.clientX-r.width-14;if(y+r.height>innerHeight-8)y=e.clientY-r.height-14;tip.style.left=x+'px';tip.style.top=y+'px'};
const hideTip=()=>{tip.style.opacity=0};

// Units of the source data. Everything not listed here is in tonnes.
const UNITS={Coconut:'nuts','Cotton(lint)':'bales',Jute:'bales',Mesta:'bales'};
const unitOf=name=>UNITS[name]||'t';
const unit=()=>unitOf(D.crops[S.crop])+'/ha';
const crop=()=>D.crops[S.crop];

function filt(o){const c=o.crop,st=o.state,se=o.season;return D.rows.filter(r=>r[0]===c&&(st===ALL||r[3]===st)&&(se===ALL||r[2]===se))}
function byYear(rows){const m=new Map();for(const r of rows){let a=m.get(r[1]);if(!a)m.set(r[1],a={y:r[1],area:0,prod:0,rain:0,n:0});a.area+=r[4];a.prod+=r[5];a.rain+=r[6];a.n++}
  return [...m.values()].sort((a,b)=>a.y-b.y).map(a=>({...a,yld:a.area?a.prod/a.area:null,rain:a.rain/a.n}))}
const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
const q=(a,p)=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y),i=(s.length-1)*p,lo=Math.floor(i);return s[lo]+(s[Math.ceil(i)]-s[lo])*(i-lo)};
const dp=v=>v>=100?0:v>=10?1:2;

/* ---------- generic line chart ---------- */
function lineChart(svg,series,o){
  const draw=()=>{
    const W=svg.clientWidth,H=svg.clientHeight;if(!W)return;
    const m={l:46,r:o.endLab?96:o.xfmt?30:14,t:14,b:28},iw=W-m.l-m.r,ih=H-m.t-m.b;
    const pts=series.flatMap(s=>s.data.filter(d=>d.v!=null));
    if(!pts.length){svg.innerHTML=`<text x="${W/2}" y="${H/2}" text-anchor="middle" class="ax" style="fill:var(--mute);font-size:14px">No records for this selection</text>`;return}
    const years=[...new Set(pts.map(d=>d.x))].sort((a,b)=>a-b);
    const x0=years[0],x1=years[years.length-1]===x0?x0+1:years[years.length-1];
    let ymax=o.ymax??(Math.max(...pts.map(d=>d.v))*1.12||1),ymin=0;
    if(o.zoom){const lo=Math.min(...pts.map(d=>d.v)),hi=Math.max(...pts.map(d=>d.v)),pad=Math.max((hi-lo)*.6,hi*.15);ymin=Math.max(0,lo-pad);ymax=hi+pad}
    if(o.ymin!=null)ymin=o.ymin;
    const X=v=>m.l+(v-x0)/(x1-x0)*iw,Y=v=>m.t+ih-(v-ymin)/(ymax-ymin)*ih;
    const ticks=[0,.25,.5,.75,1].map(t=>ymin+t*(ymax-ymin));
    const xt=o.xstep?years.filter(y=>y%o.xstep===0):years.filter(y=>y%(iw<420?6:3)===1);
    let h=`<defs><linearGradient id="g0${svg.id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#f2b134" stop-opacity=".28"/><stop offset="1" stop-color="#f2b134" stop-opacity="0"/></linearGradient></defs>`;
    h+=`<g class="grid">${ticks.slice(1).map(t=>`<line x1="${m.l}" x2="${m.l+iw}" y1="${Y(t)}" y2="${Y(t)}"/>`).join('')}</g>`;
    h+=`<line class="base" x1="${m.l}" x2="${m.l+iw}" y1="${Y(ymin)}" y2="${Y(ymin)}"/>`;
    h+=`<g class="ax">${ticks.map(t=>`<text x="${m.l-8}" y="${Y(t)+4}" text-anchor="end">${nf(t,dp(ymax))}</text>`).join('')}${xt.map(y=>`<text x="${X(y)}" y="${H-8}" text-anchor="middle">${o.xfmt?o.xfmt(y):y}</text>`).join('')}</g>`;
    const segs=s=>{let p='',prev=false;for(const d of s.data){if(d.v==null){prev=false;continue}p+=(prev?'L':'M')+X(d.x).toFixed(1)+','+Y(d.v).toFixed(1);prev=true}return p};
    series.forEach((s,i)=>{const p=segs(s);if(!p)return;
      if(i===0&&o.fill){const v=s.data.filter(d=>d.v!=null);h+=`<path d="${p} L${X(v[v.length-1].x)},${Y(ymin)} L${X(v[0].x)},${Y(ymin)}Z" fill="url(#g0${svg.id})" stroke="none"/>`}
      h+=`<path class="ln ${s.cls}" d="${p}"/>`});
    if(o.endLab){const labs=series.map(s=>{const v=s.data.filter(d=>d.v!=null);return v.length?{s,x:X(v[v.length-1].x),y:Y(v[v.length-1].v)}:null}).filter(Boolean).sort((a,b)=>a.y-b.y);
      for(let i=1;i<labs.length;i++)if(labs[i].y-labs[i-1].y<18)labs[i].y=labs[i-1].y+18;
      h+=labs.map(l=>`<text class="lab" x="${l.x+10}" y="${l.y+4}">${esc(l.s.name)}</text>`).join('')}
    if(o.mark)h+=`<circle class="dot" cx="${X(o.mark.x)}" cy="${Y(o.mark.v)}" r="6" style="fill:var(--wheat)"/>`;
    h+=`<g id="hov"></g><rect x="${m.l}" y="${m.t}" width="${iw}" height="${ih}" fill="transparent" class="hit"/>`;
    svg.innerHTML=h;
    const hov=svg.querySelector('#hov'),hit=svg.querySelector('.hit');
    hit.onpointermove=e=>{const b=svg.getBoundingClientRect(),px=e.clientX-b.left;let yr=years.reduce((a,y)=>Math.abs(X(y)-px)<Math.abs(X(a)-px)?y:a,years[0]);
      let g=`<line class="cross" x1="${X(yr)}" x2="${X(yr)}" y1="${m.t}" y2="${m.t+ih}"/>`,t=`<b>${o.xfmt?o.xfmt(yr):yr}</b>`;
      series.forEach(s=>{const d=s.data.find(d=>d.x===yr);if(d&&d.v!=null){g+=`<circle class="dot ${s.cls}" cx="${X(yr)}" cy="${Y(d.v)}" r="5" style="fill:${s.col}"/>`;t+=`<br><span class="sw" style="background:${s.col}"></span>${esc(s.name)}: <b>${nf(d.v,dp(d.v))}</b> ${o.u}`}});
      hov.innerHTML=g;showTip(e,t)};
    hit.onpointerleave=()=>{hov.innerHTML='';hideTip()};
  };
  svg._draw=draw;draw();
}
const ro=new ResizeObserver(es=>es.forEach(e=>e.target._draw&&e.target._draw()));
['#trend','#scatter','#resp','#yearChart'].forEach(s=>ro.observe($(s)));

/* ---------- scatter ---------- */
function scatter(svg,rows){
  const draw=()=>{
    const W=svg.clientWidth,H=svg.clientHeight;if(!W)return;
    const m={l:46,r:14,t:14,b:40},iw=W-m.l-m.r,ih=H-m.t-m.b;
    const pts=rows.filter(r=>r[4]>0).map(r=>({rain:r[6],y:r[5]/r[4],me:S.state!==ALL&&r[3]===S.state,st:D.states[r[3]],yr:r[1],se:D.seasons[r[2]]}));
    if(!pts.length){svg.innerHTML='';return}
    const ymax=q(pts.map(p=>p.y),.98)*1.1||1,xmax=q(pts.map(p=>p.rain),.99)*1.05||1;
    const X=v=>m.l+Math.min(v,xmax)/xmax*iw,Y=v=>m.t+ih-Math.min(v,ymax)/ymax*ih;
    const yt=[0,.25,.5,.75,1].map(t=>t*ymax),xs=[0,1000,2000,3000,4000,5000,6000].filter(v=>v<=xmax);
    let h=`<g class="grid">${yt.slice(1).map(t=>`<line x1="${m.l}" x2="${m.l+iw}" y1="${Y(t)}" y2="${Y(t)}"/>`).join('')}</g><line class="base" x1="${m.l}" x2="${m.l+iw}" y1="${Y(0)}" y2="${Y(0)}"/>`;
    h+=`<g class="ax">${yt.map(t=>`<text x="${m.l-8}" y="${Y(t)+4}" text-anchor="end">${nf(t,dp(ymax))}</text>`).join('')}${xs.map(v=>`<text x="${X(v)}" y="${H-22}" text-anchor="middle">${nf(v)}</text>`).join('')}<text x="${m.l+iw}" y="${H-4}" text-anchor="end">Annual rainfall, mm</text></g>`;
    const ord=[...pts.filter(p=>!p.me),...pts.filter(p=>p.me)];
    h+=ord.map((p,i)=>`<circle class="pt${p.me?' me':''}" data-i="${i}" cx="${X(p.rain).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="${p.me?5.5:4}"/>`).join('');
    svg.innerHTML=h;svg.style.cursor='pointer';
    svg.onpointermove=e=>{const c=e.target.closest('circle');if(!c){hideTip();return}const p=ord[+c.dataset.i];showTip(e,`<b>${esc(p.st)}</b>, ${p.yr} · ${esc(p.se)}<br>Rainfall ${nf(p.rain)} mm<br>Yield <b>${nf(p.y,dp(p.y))}</b> ${unit()}`)};
    svg.onpointerleave=hideTip;
    svg.onclick=e=>{const c=e.target.closest('circle');if(!c)return;const p=ord[+c.dataset.i];S.state=D.states.indexOf(p.st);syncF();save()};
  };
  svg._draw=draw;draw();
  $('#scLegend').innerHTML=S.state!==ALL?`<span><span class="sw" style="background:var(--wheat)"></span>${esc(D.states[S.state])}</span><span><span class="sw" style="background:var(--other)"></span>Other states</span>`:'';
}

/* ---------- bars ---------- */
function bars(el,items,fmt,max){
  if(!items.length){el.innerHTML='<div class="empty">No records for this selection.</div>';return}
  max=max||Math.max(...items.map(i=>i.v));
  const tag=items[0].id!=null?'button':'div';
  el.innerHTML=items.map(i=>`<${tag}${i.id!=null?` type="button" data-id="${i.id}"`:''} class="bar${i.me?' me':''}" title="${esc(i.n)}: ${esc(fmt(i.v))}"><span class="n">${esc(i.n)}</span><span class="t"><span class="f" style="width:${(i.v/max*100).toFixed(1)}%"></span></span><span class="v">${esc(fmt(i.v))}</span></${tag}>`).join('');
}

/* ---------- render ---------- */
function render(){
  const c=crop(),u=unit(),stName=S.state===ALL?'India':D.states[S.state],seName=S.season===ALL?'':' '+D.seasons[S.season].toLowerCase();
  const rows=filt(S),ys=byYear(rows);
  const natRows=filt({...S,state:ALL}),nat=byYear(natRows);
  /* headline */
  const v=ys.filter(d=>d.yld!=null);
  let head=`${c} in ${stName}`,lede='No records match this selection. Try another state or season.';
  if(v.length>=6){
    const a=mean(v.slice(0,3).map(d=>d.yld)),b=mean(v.slice(-3).map(d=>d.yld)),ch=(b/a-1)*100;
    head=Math.abs(ch)<3?`${c}${seName} yield in ${stName} has held steady since ${v[0].y}`:`${c}${seName} yield in ${stName} is ${ch>0?'up':'down'} ${nf(Math.abs(ch))}% since ${v[0].y}`;
    lede=`Comparing the three-year average at the start of the record (${v[0].y} to ${v[2].y}) with the latest (${v[v.length-3].y} to ${v[v.length-1].y}): ${nf(a,2)} to ${nf(b,2)} ${u}.`;
  }else if(v.length){head=`${c}${seName} in ${stName}: ${v.length} year${v.length>1?'s':''} on record`;lede='Too few years to show a reliable trend.'}
  $('#headline').textContent=head;$('#lede').textContent=lede;
  /* kpis */
  const L=v[v.length-1],P=v[v.length-2],NL=L&&nat.find(d=>d.y===L.y);
  const k=[];
  if(L){
    const d=P?(L.yld/P.yld-1)*100:null;
    k.push({l:`Yield, ${L.y}`,v:`${nf(L.yld,dp(L.yld))} ${u}`,s:d==null?'':`${d>=0?'▲':'▼'} ${nf(Math.abs(d),1)}% on ${P.y}`});
    k.push({l:S.state===ALL?'States growing it':`Against India, ${L.y}`,v:S.state===ALL?String(new Set(rows.filter(r=>r[1]===L.y).map(r=>r[3])).size):(NL?`${L.yld>=NL.yld?'+':'−'}${nf(Math.abs(L.yld/NL.yld-1)*100)}%`:'–'),s:S.state===ALL?'reporting this crop':(NL?`national ${nf(NL.yld,dp(NL.yld))} ${u}`:'')});
    k.push({l:`Area harvested, ${L.y}`,v:`${big(L.area)} ha`,s:`${nf(L.area/(mean(v.map(d=>d.area))||1)*100-100)}% vs the ${v.length}-year average`.replace(/^(\d)/,'+$1')});
    k.push({l:`Production, ${L.y}`,v:`${big(L.prod)} ${unitOf(c)}`,s:`rainfall ${nf(L.rain)} mm`});
  }
  $('#kpis').innerHTML=k.map(x=>`<div class="kpi"><div class="k-lab">${esc(x.l)}</div><div class="k-val">${esc(x.v)}</div><div class="k-sub">${esc(x.s)}</div></div>`).join('');
  /* trend */
  $('#unitCap').textContent=u;
  const yrs=[...new Set([...ys,...nat].map(d=>d.y))].sort((a,b)=>a-b);
  const ser=[{name:stName,cls:'s0',col:'#f2b134',data:yrs.map(y=>({x:y,v:ys.find(d=>d.y===y)?.yld??null}))}];
  if(S.state!==ALL)ser.push({name:'India',cls:'s1',col:'#a9c6b6',data:yrs.map(y=>({x:y,v:nat.find(d=>d.y===y)?.yld??null}))});
  lineChart($('#trend'),ser,{u,endLab:true,fill:true});
  /* states */
  const recent=natRows.filter(r=>r[1]>=2015),bySt=new Map();
  for(const r of recent){let a=bySt.get(r[3]);if(!a)bySt.set(r[3],a={a:0,p:0});a.a+=r[4];a.p+=r[5]}
  const stY=[...bySt].filter(([,a])=>a.a>0).map(([s,a])=>({n:D.states[s],v:a.p/a.a,me:s===S.state,a:a.a,id:s})).sort((a,b)=>b.v-a.v);
  const topY=stY.slice(0,12);if(S.state!==ALL&&!topY.some(i=>i.me)){const me=stY.find(i=>i.me);if(me)topY.push(me)}
  bars($('#stateBars'),topY,x=>nf(x.v??x,dp(x)));
  $('#stateBars').querySelectorAll('.v').forEach((e,i)=>e.textContent=nf(topY[i].v,dp(topY[i].v)));
  const totA=stY.reduce((s,i)=>s+i.a,0),stA=[...stY].sort((a,b)=>b.a-a.a).map(i=>({n:i.n,v:i.a/totA*100,me:i.me,id:i.id}));
  const topA=stA.slice(0,12);if(S.state!==ALL&&!topA.some(i=>i.me)){const me=stA.find(i=>i.me);if(me)topA.push(me)}
  bars($('#areaBars'),topA,x=>nf(x,1)+'%');
  const rank=stY.findIndex(i=>i.me)+1;
  $('#statesTitle').textContent=stY.length?`${stY[0].n} leads ${c.toLowerCase()} yield`:'Where it grows best';
  $('#statesSub').textContent=stY.length?`${stY.length} states recorded ${c.toLowerCase()}${seName} from 2015 to 2019.`+(rank?` ${D.states[S.state]} ranks ${rank} of ${stY.length} on yield and ${stA.findIndex(i=>i.me)+1} on area.`:''):'';
  /* seasons */
  const sr=filt({...S,season:ALL}).filter(r=>r[1]>=2015),bySe=new Map();
  for(const r of sr){let a=bySe.get(r[2]);if(!a)bySe.set(r[2],a={a:0,p:0});a.a+=r[4];a.p+=r[5]}
  const seT=[...bySe.values()].reduce((s,a)=>s+a.a,0);
  const seI=[...bySe].map(([s,a])=>({n:D.seasons[s],v:a.a/seT*100,y:a.a?a.p/a.a:0,me:s===S.season})).sort((a,b)=>b.v-a.v);
  bars($('#seasonBars'),seI,x=>nf(x,0)+'%');
  $('#seasonBars').querySelectorAll('.bar').forEach((e,i)=>{e.querySelector('.n').textContent=seI[i].n;e.querySelector('.v').textContent=nf(seI[i].v,0)+'%';e.title=`${seI[i].n}: ${nf(seI[i].v,0)}% of area, yield ${nf(seI[i].y,dp(seI[i].y))} ${u}`;e.querySelector('.n').insertAdjacentHTML('beforeend',`<br><small style="color:var(--mute)">${nf(seI[i].y,dp(seI[i].y))} ${u}</small>`)});
  $('#seasonSub').textContent=`Share of ${c.toLowerCase()} area in ${stName}, 2015 to 2019, with each season's yield`;
  $('#climateTitle').textContent=seI.length?`${seI[0].n} carries ${nf(seI[0].v)}% of the ${c.toLowerCase()} area in ${stName}`:'Seasons and rainfall';
  scatter($('#scatter'),natRows);
  /* crops in this place */
  const here=D.rows.filter(r=>(S.state===ALL||r[3]===S.state)&&(S.season===ALL||r[2]===S.season)),cm=new Map();
  for(const r of here){let a=cm.get(r[0]);if(!a)cm.set(r[0],a={a:0,y:new Map()});if(r[1]>=2015)a.a+=r[4];let yy=a.y.get(r[1]);if(!yy)a.y.set(r[1],yy={a:0,p:0});yy.a+=r[4];yy.p+=r[5]}
  const cT=[...cm.values()].reduce((s,a)=>s+a.a,0);
  const cl=[...cm].filter(([,a])=>a.a>0).map(([k,a])=>{const yv=[...a.y].sort((x,y)=>x[0]-y[0]).map(([,b])=>b.p/b.a);const un=unitOf(D.crops[k]);
    const ch=yv.length>=6?(mean(yv.slice(-3))/mean(yv.slice(0,3))-1)*100:null;return{k,n:D.crops[k],sh:a.a/cT*100,y:yv[yv.length-1],ch,un}}).sort((a,b)=>b.sh-a.sh);
  const cTop=cl.slice(0,10);if(!cTop.some(c=>c.k===S.crop)){const me=cl.find(c=>c.k===S.crop);if(me)cTop.push(me)}
  const cMax=Math.max(...cTop.map(c=>c.sh));
  $('#cropRows').innerHTML=cTop.map(c=>`<button type="button" class="crow${c.k===S.crop?' me':''}" data-crop="${c.k}"><span>${esc(c.n)}</span><span class="t"><span class="f" style="width:${(c.sh/cMax*100).toFixed(1)}%"></span></span><span>${nf(c.y,dp(c.y))} ${c.un}/ha</span><span class="${c.ch==null?'':c.ch>=0?'up':'dn'}">${c.ch==null?'–':(c.ch>=0?'▲ ':'▼ ')+nf(Math.abs(c.ch))+'%'}</span></button>`).join('')||'<div class="empty">No records for this selection.</div>';
  $('#cropsTitle').textContent=cl.length?`${cl[0].n} covers ${nf(cl[0].sh)}% of farmed area in ${stName}`:'What else grows here';
  $('#cropsSub').textContent=`The ten largest crops by area${seName?' in the'+seName+' season':''}, with the latest yield and the change since the start of the record. Pick one to switch the whole dashboard to it.`;
  /* table */
  $('#tableSub').textContent=`${c}${seName}, ${stName}: every recorded year, newest first.`;
  $('#tbl').innerHTML=`<thead><tr><th>Year</th><th>Area, ha</th><th>Production, ${unitOf(c)}</th><th>Yield, ${u}</th><th>Rainfall, mm</th></tr></thead><tbody>${[...ys].reverse().map(d=>`<tr><td>${d.y}</td><td>${nf(d.area)}</td><td>${nf(d.prod)}</td><td>${nf(d.yld,dp(d.yld))}</td><td>${nf(d.rain)}</td></tr>`).join('')}</tbody>`;
}

/* ---------- yield model ---------- */
let M;
const E={crop:0,state:0,season:0,rain:1200};
const SHIP='Gradient boosting (shipped)',LAST="Last season's yield";
function seriesHist(c,st,se){return D.rows.filter(r=>r[0]===c&&r[3]===st&&r[2]===se&&r[4]>0&&r[5]>0).sort((a,b)=>a[1]-b[1]).map(r=>({y:r[1],t:Math.log(r[5]/r[4])}))}
function stateRain(st,year){let best=null;for(const r of D.rows)if(r[3]===st&&r[1]<year&&(!best||r[1]>best[0]))best=[r[1],r[6]];return best}
/* Mirrors pipeline/features.py for the season after the last recorded year */
function feats(c,st,se,rain){
  const e=M.enc,year=M.lastYear+1,ec=e.c[c]??e.gm,ecs=e.cs[c+'|'+st]??ec,ecse=e.cse[c+'|'+se]??ec,css=e.css[c+'|'+st+'|'+se]??ecs,rn=e.rain[st]??rain;
  const h=seriesHist(c,st,se),n=h.length,ts=h.map(x=>x.t),last=n?ts[n-1]:css,gap=n?year-h[n-1].y:99;
  const diffs=ts.slice(1).map((v,i)=>v-ts[i]),d3=diffs.slice(-3),pr=stateRain(st,year);
  const F={enc_css:css,enc_cs:ecs,enc_c:ec,enc_cse:ecse,last,lag1:last,mean3:n?mean(ts.slice(-3)):css,gap:Math.min(gap,99),n_hist:n,
    trend3:d3.length?mean(d3):0,last_minus_enc:last-css,rain,rain_anom:rain/rn-1,prev_rain_anom:pr?pr[1]/rn-1:0,year};
  return {x:M.features.map(f=>F[f]),F,h,year,rn};
}
function adjust(x){let v=M.init;for(const[f,th,l,r,val]of M.trees){let n=0;while(l[n]!==-1)n=x[f[n]]<=th[n]?l[n]:r[n];v+=M.lr*val[n]}return v}
const forecast=fx=>fx.F.last+adjust(fx.x);
const seasonsFor=(c,st)=>{const m=new Map();for(const r of D.rows)if(r[0]===c&&r[3]===st)m.set(r[2],(m.get(r[2])||0)+r[4]);return[...m].sort((a,b)=>b[1]-a[1]).map(x=>x[0])};
const pct=v=>`${v>=0?'+':'−'}${nf(Math.abs(v)*100,1)}%`;
function estFill(keepSeason){
  const ss=seasonsFor(E.crop,E.state);
  $('#eSeason').innerHTML=ss.map(i=>`<option value="${i}">${esc(D.seasons[i])}</option>`).join('');
  if(!keepSeason||!ss.includes(E.season))E.season=ss[0]??0;$('#eSeason').value=E.season;
  const n=M.enc.rain[E.state];if(n){E.rain=Math.round(n/10)*10;$('#eRain').value=E.rain}
  estimate();
}
function estimate(){
  const out=$('#estOut'),c=D.crops[E.crop],u=unitOf(c);
  if(!seasonsFor(E.crop,E.state).length){out.innerHTML=`<div class="k-lab">No history here</div><p>${esc(D.states[E.state])} has no recorded ${esc(c.toLowerCase())}, so there is nothing local to forecast from. Pick another state.</p>`;$('#resp').innerHTML='';$('#why').innerHTML='';return}
  const area=Math.max(0,parseFloat($('#eArea').value)||0),rain=+$('#eRain').value;E.rain=rain;
  const fx=feats(E.crop,E.state,E.season,rain),t=forecast(fx),y=Math.exp(t),lo=Math.exp(t+M.band[0]),hi=Math.exp(t+M.band[1]);
  $('#eRainV').textContent=nf(rain);$('#eRainN').textContent=fx.rn?`(state normal ${nf(fx.rn)})`:'';
  const h=fx.h,L=h[h.length-1];
  out.innerHTML=`<div class="k-lab">${fx.year} forecast: ${esc(c)}, ${esc(D.seasons[E.season].toLowerCase())}, ${esc(D.states[E.state])}</div>
  <div class="big" style="color:var(--wheat)">${nf(y,dp(y))} ${u}/ha</div>
  <div class="k-lab">${L?`${pct(Math.exp(t-L.t)-1)} on ${L.y} (${nf(Math.exp(L.t),dp(Math.exp(L.t)))} ${u}/ha)`:'No earlier season on record; the forecast uses the long-run history only'}</div>
  <div class="range"><div><span class="k-lab">Low end</span><b>${big(area*lo)} ${u}</b></div><div><span class="k-lab">Expected from ${nf(area,1)} ha</span><b>${big(area*y)} ${u}</b></div><div><span class="k-lab">High end</span><b>${big(area*hi)} ${u}</b></div></div>
  <p class="note" style="margin-top:0">Low and high ends cover 80% of the model's errors in the 2012 to 2019 backtest.</p>`;
  /* why */
  const atNormal=Math.exp(forecast(feats(E.crop,E.state,E.season,fx.rn||rain))),F=fx.F,ex=v=>nf(Math.exp(v),dp(Math.exp(v)));
  $('#why').innerHTML=`<dl class="why">
    <dt>Last season (${L?L.y:'none'})</dt><dd>${L?ex(L.t)+' '+u+'/ha':'–'}</dd>
    <dt>Average of last 3 seasons</dt><dd>${h.length?ex(F.mean3)+' '+u+'/ha':'–'}</dd>
    <dt>Recent trend</dt><dd>${h.length>1?pct(Math.exp(F.trend3)-1)+' a season':'–'}</dd>
    <dt>Long-run level for this series</dt><dd>${ex(F.enc_css)} ${u}/ha</dd>
    <dt>Seasons on record</dt><dd>${F.n_hist}</dd>
    <dt>Your rainfall vs state normal</dt><dd>${pct(F.rain_anom)}</dd>
    <dt>Last year's rainfall vs normal</dt><dd>${pct(F.prev_rain_anom)}</dd>
    <span class="sep"></span>
    <dt>Model's adjustment to last season</dt><dd>${L?pct(Math.exp(t-F.last)-1):'–'}</dd>
    <dt>Effect of your rainfall setting</dt><dd>${pct(y/atNormal-1)}</dd></dl>`;
  /* rainfall response */
  const xs=[];for(let r=200;r<=4000;r+=50)xs.push(r);
  lineChart($('#resp'),[{name:'Forecast',cls:'s2',col:'var(--leaf)',data:xs.map(r=>({x:r,v:Math.exp(forecast(feats(E.crop,E.state,E.season,r)))}))}],{u:u+'/ha',zoom:true,xfmt:v=>nf(v)+' mm',mark:{x:Math.round(rain/50)*50,v:y},xstep:1000});
}
function modelPanel(){
  const b=M.backtest,cmp=[...b.comparison].sort((a,c)=>c.within20-a.within20),ship=cmp.find(r=>r.model===SHIP),last=cmp.find(r=>r.model===LAST);
  $('#modelTitle').textContent=`Within 20% on ${nf(ship.within20*100)}% of forecasts, with ${nf((1-ship.rmse_log/last.rmse_log)*100)}% smaller misses than last season's yield`;
  $('#modelSub').textContent=`Walk-forward backtest: for each year from ${b.years[0]} to ${b.years[1]}, every approach was trained only on earlier years and then forecast that year, ${nf(b.records)} records in all. Last season's yield is a hard baseline to beat; the model matches it on typical accuracy and cuts the large misses.`;
  bars($('#cmpBars'),cmp.map(r=>({n:r.model.replace(' (shipped)',''),v:r.within20*100,me:r.model===SHIP})),v=>nf(v,1)+'%',100);
  $('#cmpTbl').innerHTML=`<thead><tr><th>Approach</th><th>Median error</th><th>Worst 10% beyond</th><th>Log RMSE</th></tr></thead><tbody>${cmp.map(r=>`<tr class="${r.model===SHIP?'me':''}"><td>${esc(r.model.replace(' (shipped)',' (used here)'))}</td><td>${nf(r.median_error*100,1)}%</td><td>${nf(r.p90_error*100,1)}%</td><td>${nf(r.rmse_log,3)}</td></tr>`).join('')}</tbody>`;
  lineChart($('#yearChart'),[{name:'Model',cls:'s2',col:'var(--leaf)',data:b.perYear.map(p=>({x:p.year,v:p.model.within20*100}))},{name:'Last season',cls:'s3',col:'var(--mute)',data:b.perYear.map(p=>({x:p.year,v:p.last_season.within20*100}))}],{u:'%',endLab:true,xstep:2,ymin:50,ymax:90});
  const imp=Object.entries(b.importance).map(([n,v])=>({n,v:Math.max(0,v)})).sort((a,c)=>c.v-a.v),top=imp[0].v||1;
  bars($('#impBars'),imp.map(i=>({n:i.n,v:i.v/top*100})),v=>nf(v)+'');
  $('#impBars').querySelectorAll('.v').forEach((e,k)=>e.textContent=imp[k].v<0.0005?'~0':'+'+nf(imp[k].v,3));
}

/* ---------- boot ---------- */
function opts(sel,list,allLabel,val){sel.innerHTML=(allLabel?`<option value="">${allLabel}</option>`:'')+list.map((n,i)=>`<option value="${i}">${esc(n)}</option>`).join('');sel.value=val===ALL?'':String(val)}
Promise.all([fetch('data.json').then(r=>r.json()),fetch('model.json').then(r=>r.json())]).then(([d,mo])=>{
  D=d;M=mo;S.crop=D.crops.indexOf('Rice');S.state=D.states.indexOf('Odisha');
  try{const s=JSON.parse(localStorage.getItem('hl-filter')||'null');if(s&&D.crops[s.crop]!=null)Object.assign(S,s)}catch(e){}
  opts($('#fCrop'),D.crops,null,S.crop);opts($('#fState'),D.states,'All India',S.state);opts($('#fSeason'),D.seasons,'All seasons',S.season);
  E.crop=S.crop;E.state=S.state===ALL?D.states.indexOf('Odisha'):S.state;opts($('#eCrop'),D.crops,null,E.crop);opts($('#eState'),D.states,null,E.state);
  const rd=v=>v===''?ALL:+v;
  $('#fCrop').onchange=e=>{S.crop=+e.target.value;save()};$('#fState').onchange=e=>{S.state=rd(e.target.value);save()};$('#fSeason').onchange=e=>{S.season=rd(e.target.value);save()};
  $('#eCrop').onchange=e=>{E.crop=+e.target.value;estFill(true)};$('#eState').onchange=e=>{E.state=+e.target.value;estFill(true)};$('#eSeason').onchange=e=>{E.season=+e.target.value;estimate()};$('#eRain').oninput=estimate;
  $('#eArea').oninput=estimate;$('#estForm').onsubmit=e=>e.preventDefault();
  $('#stateBars').onclick=$('#areaBars').onclick=e=>{const b=e.target.closest('[data-id]');if(!b)return;S.state=+b.dataset.id;syncF();save()};
  $('#cropRows').onclick=e=>{const b=e.target.closest('[data-crop]');if(!b)return;S.crop=+b.dataset.crop;syncF();save();$('#top').scrollIntoView()};
  $('#srcNote').insertAdjacentHTML('beforeend',`<br>${nf(D.rows.length)} records used; ${nf(D.removed)} with zero production or a yield more than three times off their crop, state and season median were set aside.`);
  $('#loading').hidden=true;$('#heroGrid').hidden=false;
  render();estFill(false);modelPanel();
}).catch(err=>{console.error(err);$('#loading').textContent='Could not load the data files. Serve this folder over http (for example: python -m http.server).'});
function syncF(){$('#fCrop').value=S.crop;$('#fState').value=S.state===ALL?'':S.state;$('#fSeason').value=S.season===ALL?'':S.season}
function save(){try{localStorage.setItem('hl-filter',JSON.stringify(S))}catch(e){}render()}
}
