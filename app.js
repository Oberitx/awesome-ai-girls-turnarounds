'use strict';
const $ = s => document.querySelector(s);
const {groups, files, cc, date} = catalog;
const q = $('#query'), category = $('#category'), size = $('#size'), only = $('#only');
const viewer = $('#viewer'), info = $('#info'), results = $('#results');
const local = new Map();
let mode = 'gallery', shown = [], active = 0, opener;
const norm = s => s.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
const esc = v => String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const outbound = (url,label,cls='') => '<a class="'+cls+'" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' ↗</a>';
const imageFor = r => local.get(r.id) || r.original || '';
const previewFor = r => local.get(r.id) || r.thumb || (r.policy ? 'previews/'+r.id+'.jpg' : '');
const dims = r => r.w+' × '+r.h;
const words = new Map(files.map(r=>[r.id,norm([r.title,r.tags,r.id,groups[r.cat],r.credit,
  r.cat===6?'六视图':'三视图',...r.links.map(x=>x[0]).filter(n=>n!=='蓝色大肥鱼')].join(' '))]));
const picks = ['A-27','Q-02','F-03','F-28','X-02','F-05','H-03','F-31','F-40','F-08','L-03','F-33','F-22','F-18','F-12'];
function rank(r){
  if(imageFor(r)) return 0;
  const pos = picks.indexOf(r.id);
  if(!previewFor(r))return 100;
  return pos<0?80:pos+1;
}
function links(r){
  const full = imageFor(r);
  return (full?outbound(full,'打开原图','local'):'')+
    r.links.map(([source,url])=>outbound(url,source)).join('');
}
function conditions(r){
  if(!r.policy)return '使用条件见出处';
  return outbound(cc,'CC BY-NC-SA 4.0')+' · '+outbound(r.policy,'许可说明');
}
function renderRow(r,idx){
  const url = previewFor(r);
  const meta='<span class="id">'+r.id+'</span><span>'+esc(groups[r.cat])+'</span><span class="px">'+dims(r)+'</span>';
  const title='<button class="title" data-show="'+idx+'">'+esc(r.title)+'</button>';
  const start='<article id="ref-'+r.id+'" class="'+(url?'illustrated':'linkonly')+'">';
  if(mode==='sources')return start+'<div><div class="meta">'+meta+'</div>'+title+'<div class="by">'+esc(r.credit)+'</div></div>'+
    '<div class="license">'+conditions(r)+'</div><div class="source">'+links(r)+'</div></article>';
  const art=url?'<button class="art" data-show="'+idx+'" aria-label="预览 '+esc(r.title)+'"><img alt="'+esc(r.title)+'" loading="'+(idx<6?'eager':'lazy')+'" src="'+esc(url)+'"></button>':'';
  return start+art+'<div class="cardbody"><div class="meta">'+meta+'</div>'+title+
    '<div class="credit"><span>'+esc(r.credit)+'</span>'+outbound(r.links[0][1],'出处')+'</div></div></article>';
}
function shareState(){
  const params=new URLSearchParams();
  if(mode==='sources')params.set('view',mode);
  if(q.value.trim())params.set('q',q.value.trim());
  if(category.value)params.set('group',category.value);
  if(size.value!=='0')params.set('min',size.value);
  if(only.checked)params.set('preview','1');
  const hash=params.toString();
  try{history.replaceState(null,'',location.href.split('#')[0]+(hash?'#'+hash:''))}catch{}
}
function draw(keep=false){
  const boundary=$('.toolbar').getBoundingClientRect().bottom;
  const prev=keep&&scrollY>120?[...results.children].find(el=>el.tagName==='ARTICLE'&&el.getBoundingClientRect().bottom>boundary+20):null;
  const terms=q.value.trim().split(/\s+/).map(norm);
  shown=files.filter(r=>
    (!category.value||r.cat===Number(category.value)) &&
    Math.max(r.w,r.h)>=Number(size.value) &&
    (!only.checked||previewFor(r)) &&
    terms.every(t=>words.get(r.id).includes(t))
  ).sort((a,b)=>rank(a)-rank(b));
  const count=shown.filter(previewFor).length;
  results.className=mode==='gallery'?'cards':'listing';
  results.innerHTML=shown.map((r,i)=>{
    const separator=i===count&&mode==='gallery'?'<h2 class="linktitle">到出处看图 · '+(shown.length-count)+' 张</h2>':'';
    return separator+renderRow(r,i);
  }).join('');
  $('#empty').hidden=shown.length>0;
  $('output').textContent=shown.length+' / '+files.length+' 张';
  $('#counts').textContent=count+' 张可预览 · '+(shown.length-count)+' 张仅列出处';
  for(const b of document.querySelectorAll('#quick button'))b.setAttribute('aria-pressed',String(b.dataset.key===q.value));
  for(const b of document.querySelectorAll('.switch button'))b.setAttribute('aria-pressed',String(b.id===mode));
  shareState();
  if(prev)document.getElementById(prev.id)?.scrollIntoView({block:'start'});
  else if(!keep)window.scrollTo(0,0);
}
function openDetail(idx){
  if(idx<0||idx>=shown.length)return;
  const r=shown[idx], thumb=previewFor(r), full=imageFor(r);
  active=idx;
  $('#position').textContent=(idx+1)+' / '+shown.length;
  $('#prev').disabled=idx===0;
  $('#next').disabled=idx===shown.length-1;
  const img=thumb?'<img alt="'+esc(r.title)+'" src="'+esc(full||thumb)+'">':'';
  const detail=full?'本机原图':thumb?'等比缩略图，原尺寸作品请打开出处':'本条仅提供链接，请前往作品页查看图片与使用条件';
  $('#detail').innerHTML=img+'<div class="notes"><h2>'+esc(r.title)+'</h2><div class="meta">'+
    '<span class="id">'+r.id+'</span>'+esc(groups[r.cat])+' · '+dims(r)+'</div><p>'+esc(r.credit)+'<br>'+detail+'</p>'+
    '<div class="biglinks">'+links(r)+'</div><p>'+conditions(r)+'</p></div>';
  if(!viewer.open){opener=document.activeElement;viewer.showModal()}
  viewer.scrollTop=0;
}
results.onclick=e=>{
  const btn=e.target.closest('[data-show]');
  if(btn)openDetail(Number(btn.dataset.show));
};
$('#next').onclick=()=>openDetail(active+1);
$('#prev').onclick=()=>openDetail(active-1);
viewer.onclose=()=>{
  const back=$('#ref-'+shown[active]?.id+' .title');
  if(back&&opener?.closest('article')!==back.closest('article')){
    back.closest('article').scrollIntoView({block:'center'});
    back.focus({preventScroll:true});
  }
  $('#detail').replaceChildren();
};
for(const d of [viewer,info]){
  d.querySelector('.close').onclick=()=>d.close();
  d.onclick=e=>{
    if(e.target!==d)return;
    const rect=d.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)d.close();
  };
}
document.onkeydown=e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||info.open)return;
  if(viewer.open){
    if(e.key==='ArrowLeft')openDetail(active-1);
    if(e.key==='ArrowRight')openDetail(active+1);
  }else if(e.key==='/'&&document.activeElement!==q){
    e.preventDefault();q.focus();q.select();
  }
};
let swipe;
viewer.addEventListener('touchstart',e=>{swipe=e.touches.length===1?e.touches[0]:null},{passive:true});
viewer.addEventListener('touchend',e=>{
  if(!swipe)return;
  const dx=e.changedTouches[0].clientX-swipe.clientX,dy=e.changedTouches[0].clientY-swipe.clientY;
  if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*2)openDetail(active+(dx<0?1:-1));
  swipe=null;
},{passive:true});
function reset(){
  q.value='';category.value='';size.value='0';only.checked=false;
  draw();
}
$('#about').onclick=()=>info.showModal();
$('#reset').onclick=$('#again').onclick=reset;
$('#toplink').onclick=e=>{e.preventDefault();scrollTo(0,0)};
for(const button of document.querySelectorAll('.switch button'))button.onclick=()=>{
  if(mode!==button.id){mode=button.id;draw(true)}
};
q.oninput=()=>draw();
for(const control of [category,size,only])control.onchange=()=>draw();
groups.forEach((name,i)=>category.add(new Option(name+' ('+files.filter(r=>r.cat===i).length+')',String(i))));
for(const text of ['全部','小白龙','哈基米','小克','大肥鱼','Codex','Q版','ZipZipPipe','六视图']){
  const b=document.createElement('button');
  b.textContent=text;b.dataset.key=text==='全部'?'':text;
  b.onclick=()=>{q.value=q.value===b.dataset.key?'':b.dataset.key;draw()};
  $('#quick').append(b);
}
function loadState(){
  const params=new URLSearchParams(location.hash.slice(1));
  mode=params.get('view')==='sources'?'sources':'gallery';
  q.value=params.get('q')||'';
  for(const [input,key] of [[category,'group'],[size,'min']]){
    input.value=params.get(key)||'';
    if(input.selectedIndex<0)input.selectedIndex=0;
  }
  only.checked=params.get('preview')==='1';
  if(viewer.open)viewer.close();
  draw();
}
const fileInput=$('#files');
if(!window.crypto?.subtle||files.every(r=>r.original))$('#importer').hidden=true;
fileInput.onchange=async()=>{
  const selected=Array.from(fileInput.files);
  if(!selected.length)return;
  fileInput.disabled=true;
  const shaMap=new Map(files.map(r=>[r.sha,r.id])), matches=new Set();
  let checked=0;
  for(const file of selected){
    $('#progress').textContent='正在比对 '+(++checked)+' / '+selected.length;
    if(file.size>64*1024*1024)continue;
    try{
      const hash=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
      const id=shaMap.get(Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join(''));
      if(id&&!local.has(id)){
        local.set(id,URL.createObjectURL(new Blob([file],{type:file.type.startsWith('image/')?file.type:'image/png'})));
      }
      if(id)matches.add(id);
    }catch{}
  }
  $('#progress').textContent='本次匹配 '+matches.size+' 张，已加载 '+local.size+' 张本机原图。';
  fileInput.disabled=false;fileInput.value='';
  if(viewer.open)viewer.close();
  draw();
};
const six=files.filter(r=>r.cat===6).length;
$('#summary').textContent='共 '+files.length+' 张，含 '+(files.length-six)+' 张三视图和综合设定图、'+six+' 张六视图。多图原帖可按标题定位。';
$('#edition').textContent='非官方同人索引　·　收录于 '+date+'　·　'+(files.every(r=>r.original)?'本机版':'公开版');
window.onhashchange=loadState;
loadState();
