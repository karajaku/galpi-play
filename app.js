import {model, ends, readingCards, continuation} from './model.js?v=pg1'
import {icon,logo,avatar} from './icons.js?v=pg1'

const portable=document.documentElement.hasAttribute('data-portable')
const storagePrefix=portable?'galpi:v1:':''
const $ = sel => document.querySelector(sel)
const app = $('#app'), sheet = $('#sheet')
const esc = v => String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const short = (v,n=65) => v.length>n ? v.slice(0,n)+'…' : v
const btn = (a,label,cls='',title='') => `<button type="button" data-do="${a}" class="${cls}" ${title?'aria-label="'+title+'"':''}>${label}</button>`
const square = (a,i,label) => btn(a,icon(i,22),'square',label)
const link = (href,label,cls='') => `<a href="#${href}" class="${cls}">${label}</a>`
const small = t=>`<span class="meta">${t}</span>`
const tag = t=>`<span class="chip">${t}</span>`
let db, m, latest=false, shelfTab=0, form, timer, pending=false
const storage = {
  read(key,def){try{return JSON.parse(localStorage.getItem(storagePrefix+db.me.id+':'+key))??def}catch{return def}},
  save(key,v){try{localStorage.setItem(storagePrefix+db.me.id+':'+key,JSON.stringify(v));return true}catch{toast('이 기기에서 저장할 수 없어요.');return false}}
}
function toast(msg) {
  if (sheet.open) { $('#sheet .error').textContent=msg;return }
  clearTimeout(timer)
  $('#notice').textContent=msg
  timer=setTimeout(()=>$('#notice').textContent='',2450)
}
function time(t) {
  const diff=Math.max(0,Math.floor((Date.now()-t)/60000))
  return diff<1?'방금':diff<60?diff+'분 전':diff<1440?Math.floor(diff/60)+'시간 전':Math.floor(diff/1440)+'일 전'
}
function show(title,html) {
  sheet.innerHTML=`<div class="bar"><h2 id="dialogTitle">${title}</h2>${square('close','close','닫기')}</div><div class="error" role="alert"></div>${html}`
  sheet.setAttribute('aria-labelledby','dialogTitle')
  if(!sheet.open) sheet.showModal()
  sheet.scrollTop=0
}
function setData(data){db=data;m=model(db.scenes)}
async function api(body) {
  if(portable){
    const {browserState}=await import('./portable.js?v=pg1')
    const data=browserState(body)
    setData(data)
    return data.result
  }
  const res=await fetch('/api',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'})
  const data=await res.json()
  if (!res.ok) throw Error(data.error)
  setData(data)
  return data.result
}
function title(s){const r=m.path(s.id)[0].s;return esc(r.title||short(r.body,22))}
function header(text,action=''){
  return `<header class="inner">${square('back','back','뒤로')}<strong>${text}</strong>${action||'<span style="width:38px"></span>'}</header>`
}
function nav(page='home'){
  const write=page==='read'?btn('compose',icon('write',19)+'나도 쓰기','compose')
    :'<a class="new" href="#write" aria-label="새 글">'+icon('plus',26)+'</a>'
  return `<nav class="nav">${link('home',icon('home',23)+'발견',page==='home'?'active':'')}${write}${link('shelf',icon('shelf',23)+'내 서재',page==='shelf'?'active':'')}</nav>`
}
function composeMenu(){
  if($('.reading .write-here'))return writeFromSentence()
  show('나도 쓰기',
    btn('chooseSentence',icon('branch',23)+'<span>읽던 이야기에서 다르게 쓰기<small>원하는 문장 뒤에 내 이야기를 이어 가요.</small></span>'+icon('arrow',17),'compose-option')+
    link('write',icon('write',22)+'<span>새 이야기 시작하기<small>빈 페이지에서 첫 문장을 써요.</small></span>'+icon('arrow',17),'compose-option'))
}
function author(s){
  return `<div class="bar meta"><div class="row">${avatar(s.user)}<div><div class="row"><strong>${esc(s.name)}</strong>· ${time(s.time)}</div><small>${title(s)}</small></div></div>${square('more:'+s.id,'more','장면 메뉴')}</div>`
}
function actions(s,cut=s.body.length){
  const liked=s.likes.some(v=>v.user===db.me.id)
  return `<div class="actions">${btn('like:'+s.id,icon('heart',20,liked)+s.likes.length,liked?'liked':'',liked?'좋아요 취소':'좋아요')}
    ${btn('comments:'+s.id+':'+cut,icon('comment')+visibleComments(s,cut).length,'','댓글')}
    ${btn('share:'+s.id,icon('share',19),'','경로 공유')}
    ${link('write/'+s.id+'/'+cut,icon('write',16)+'이어쓰기','cta')}</div>`
}
function card(s){
  const prefix=s.parent?m.get(s.parent).body.slice(0,s.cut).slice(-55):''
  return `<article>${author(s)}${link('read/'+s.id,(prefix?'<span class="context">'+esc(prefix)+'</span>':'')+esc(short(s.body.trim(),200)),'excerpt')}${actions(s)}</article>`
}
function home(){
  const root=m.get(1), best=m.routes(1)[0]
  return `<header><a class="brand" href="#home">${logo}갈피</a><div class="row">${square('search','search','검색')}${btn('profile',avatar(db.me.id),'square','내 프로필')}</div></header>
   ${!root?'':`<section class="hero"><span class="tag">${icon('book',16)} 오늘의 소설</span>
     <a class="cover" href="#read/${continuation(m,{id:root.id},0)}"><h1>마지막 문자</h1><p>죽은 엄마에게서 문자가 왔다.<br>‘문 열지 마.’</p></a>
     ${link('read/'+best.id,(best.end?'추천 완결본 읽기':'연재 중인 이야기 읽기')+icon('arrow',17))}</section>`}
   <div class="tabs">${btn('hot','추천',latest?'':'active')}${btn('latest','최신',latest?'active':'')}</div>
   ${m.feed(latest).map(card).join('')||'<p class="empty">새 글로 이야기를 시작해 보세요.</p>'}${nav()}`
}
function pick(s,label='',active=false){
  return link('read/'+s.id,`<span>${esc(short(s.body.trim()))}</span>${small((label?label+' · ':'')+esc(s.name)+' · '+(s.end?'완결':'이어 쓰는 중'))}`,'pick'+(active?' selected':''))
}
function branchLinks(s,limit) {
  const groups=new Map()
  for(const child of m.next(s.id)){
    if(child.cut>limit)continue
    groups.set(child.cut,(groups.get(child.cut)||0)+1)
  }
  return [...groups].sort(([a],[b])=>a-b).map(([pos,count])=>{
    const alts=count+(pos<s.body.length?1:0)-1
    if(!alts)return ''
    const quote=Array.from(s.body.slice(0,pos)).slice(-18).join('')
    return btn('point:'+s.id+':'+pos,esc('“'+quote+'” 뒤')+' · 다른 전개 '+alts,'point')
  }).join('')
}
function pointList(id,pos) {
  const s=m.get(id)
  const kids=m.next(id).filter(k=>k.cut===pos)
  show('이 지점에서 갈라진 글',
    '<p class="meta">'+esc(s.body.slice(0,pos).slice(-50))+'</p>'+
    (pos<s.body.length ? pick({...s,body:s.body.slice(pos)},'원문 계속') : '')+
    kids.map(k=>pick(k)).join('')+link('write/'+id+'/'+pos,'이 위치에서 이어쓰기','primary wide'))
}
let peek=null, pages=[], readingLimit
const atFork=(page,p)=>page.fork?.id===p.id&&page.fork.pos===p.pos
const anchorId=p=>'fork-'+p.id+'-'+p.pos
const cardLimit=()=>Math.max(105,Math.min(280,Math.floor((Math.min(innerWidth,480)-82)/18)*Math.floor((innerHeight-410)/36)))
function visibleComments(s,pos){
  return s.comments.filter(c=>(c.pos??s.body.length)<=pos)
}
let expanded=null
function sentenceSelection(leaf,sentence){
  const index=+leaf.dataset.page, piece=sentence.closest('.passage')
  const id=+piece.dataset.scene, from=+sentence.dataset.from, to=+sentence.dataset.to
  const {limit}=pages[index].pieces.find(p=>p.s.id===id)
  // Save a source anchor, since a new branch can change pagination.
  const offset=Math.max(from,+piece.dataset.offset)
  const top=sentence.getBoundingClientRect().top
  return {index,id,from,to,offset,top,y:scrollY,route:'fork/'+id+'/'+limit+'/at/'+to}
}
function sentenceAction(){
  if(!expanded.id)return ''
  const {id,from,to,route}=expanded, s=m.get(id)
  const quote=esc(s.body.slice(from,to))
  const label='<span>'+icon('write',17)+'여기서 다르게 쓰기</span>'
  return link(route,
    label+'<small>'+esc(s.name)+' · '+quote+'</small>','write-here')
}
function reactionBar(page,index){
  const {pieces}=page
  return '<div class="reactions">'+sentenceAction()+pieces.map(({s,text,to},i)=>{
    const liked=s.likes.some(v=>v.user===db.me.id)
    const count=visibleComments(s,to).length+(s.notes||[]).filter(n=>n.pos<=to).length
    const quote=pieces.length>1?'<small>'+esc(short(text.trim(),28))+'</small>':''
    return `<div class="credit">${btn('line:'+index+':'+i,avatar(s.user)+'<span>'+esc(s.name)+quote+'</span>','byline')}
      ${btn('like:'+s.id,icon('heart',19,liked)+s.likes.length,liked?'reacted':'',liked?'좋아요 취소':'좋아요')}
      ${btn('comments:'+s.id+':'+to,icon('comment',19)+count,'','댓글과 전개 감상')}</div>`
  }).join('')+'</div>'
}
function passage(piece,first,open){
  const {s,from,to,sentences}=piece
  const breaks=first?piece.text.match(/^\s*\n/)?.[0]:''
  let offset=from,html=''
  if(breaks){
    html='<span class="line-breaks">'+breaks+'</span>'
    offset+=breaks.length
  }
  for(const range of sentences){
    const start=Math.max(from,range.from), end=Math.min(to,range.to)
    const selected=open&&expanded.id===s.id&&expanded.to===range.to
    html+=esc(s.body.slice(offset,start))
    html+=`<span class="sentence" role="button" tabindex="0" aria-pressed="${selected}" data-from="${range.from}" data-to="${range.to}">${esc(s.body.slice(start,end))}</span>`
    offset=end
  }
  return `<span class="passage" data-scene="${s.id}" data-offset="${from}">${html}${esc(s.body.slice(offset,to))}</span>`
}
function cardProgress({current,total}){
  return `<div class="card-progress"><span aria-hidden="true">${current} / ${total}</span><span class="sr-only">전체 ${total}장 중 ${current}번째 카드</span></div>`
}
function spread(page,index,preview=peek,incoming=false){
  const {fork,pieces}=page
  const alt=preview&&atFork(page,preview)
  const open=!incoming&&expanded?.index===index
  let nav='',position=''
  if(fork){
    const {keys,active}=fork
    const at=keys.indexOf(alt?preview.key:active)
    position=(at+1)+' / '+keys.length
    const marks=keys.length<=8
      ?keys.map((_,i)=>`<i class="${at===i?'here':''}"></i>`).join('')
      :`<span class="range"><i class="here" style="left:${at/(keys.length-1)*90}%"></i></span>`
    nav=`<div class="markers" role="group" aria-label="다른 전개 ${position}">
      ${marks}
      ${btn('left:'+index,icon('back'),'turn prev','이전 전개')}
      ${btn('right:'+index,icon('back'),'turn next','다음 전개')}</div>`
  }
  const body=pieces.map((p,i)=>passage(p,i===0,open)).join('')
  const leaf=`<section class="leaf${fork?' choice':''}${alt?' peeking':''}${incoming?' incoming':''}" data-page="${index}" ${incoming?'inert aria-hidden="true"':fork?'id="'+anchorId(fork)+'" tabindex="-1"':''}>
    ${nav}<div class="card-body">
      <div class="prose" role="group" aria-label="문장을 선택해 다르게 쓰기 또는 반응 보기">${body}</div>
      ${pieces.length&&page.progress?cardProgress(page.progress):''}
    </div>
    ${pieces.length?(open?reactionBar(page,index):''):'<p class="hint">여기까지 읽었어요. 옆으로 넘겨 다음 이야기를 보세요.</p>'}
    ${alt?`<div class="preview-position" role="status">다른 전개 ${position}</div><div class="decision">${btn('cancelPeek','비교 닫기','secondary') }${btn('keepPeek','이 전개로 계속 읽기','primary')}</div>`:''}
  </section>`
  return fork&&!incoming?'<div class="carousel"><div class="track">'+leaf+'</div></div>':leaf
}
function toggleCredit(leaf,sentence){
  const index=+leaf.dataset.page
  if(window.getSelection().toString())return
  const tip=$('.write-tip')
  if(tip){
    if(!sentence)return
    return run(()=>writeFromSentence(sentenceSelection(leaf,sentence)))
  }
  const close=expanded?.index===index&&(!sentence||sentence.getAttribute('aria-pressed')==='true')
  const before=leaf.getBoundingClientRect().top
  $('.reading .reactions')?.remove()
  $('.reading [aria-pressed="true"]')?.setAttribute('aria-pressed','false')
  expanded=null
  if(close||!pages[index].pieces.length)return
  const delta=leaf.getBoundingClientRect().top-before
  if(delta)window.scrollBy(0,delta)
  expanded={index}
  if(sentence){
    expanded=sentenceSelection(leaf,sentence)
    sentence.setAttribute('aria-pressed','true')
  }
  leaf.querySelector('.card-body').insertAdjacentHTML('afterend',reactionBar(pages[index],index))
  const bar=leaf.querySelector('.reactions')
  const bottom=bar.getBoundingClientRect().bottom
  const room=Math.max(0,(expanded.top??before)-72)
  if(bottom>innerHeight-90){
    const action=bar.querySelector('.write-here')
    const needed=action?Math.max(0,action.getBoundingClientRect().bottom-innerHeight+90):0
    window.scrollBy(0,Math.max(needed,Math.min(bottom-innerHeight+90,room)))
  }
}
function variantPage({fork,progress},target,limit){
  const variant=readingCards(m,target,limit).find(p=>atFork(p,fork))
  return {fork,progress,pieces:variant?.pieces||[]}
}
function cardReader(id){
  const limit=readingLimit
  pages=readingCards(m,id,limit)
  // Number the chosen path before a preview temporarily hides the later cards.
  const numbered=pages.filter(page=>page.pieces.length)
  numbered.forEach((page,i)=>{page.progress={current:i+1,total:numbered.length}})
  const idx=peek?pages.findIndex(p=>atFork(p,peek)):-1
  if(peek){
    const fork=pages[idx]?.fork
    if(!fork||!fork.keys.includes(peek.key)||!m.get(peek.target))peek=null
    else{
      pages=pages.slice(0,idx+1)
      pages[idx]=variantPage(pages[idx],peek.target,limit)
    }
  }
  return '<div class="reading">'+pages.map((page,index)=>spread(page,index)).join('')+'</div>'
}
function adjacent(index,offset){
  const p=pages[index].fork
  const keys=p.keys
  const key=keys[(keys.indexOf(peek?.key??p.active)+offset+keys.length)%keys.length]
  if(key===p.active)return null
  return {...p,key,target:continuation(m,p,key),y:peek?.y??window.scrollY}
}
function flip(index,offset){
  const p=pages[index]?.fork
  if(!p)return
  if(peek&&!atFork(pages[index],peek)){restorePeek();return}
  const next=adjacent(index,offset)
  if(!next)return restorePeek()
  const y=window.scrollY
  peek=next
  expanded=null
  render()
  const el=document.getElementById(anchorId(p))
  window.scrollTo(0,y)
  if(el.getBoundingClientRect().top>innerHeight*.55||el.getBoundingClientRect().top<52)
    el.scrollIntoView({block:'start'})
  el.focus({preventScroll:true})
}
function restorePeek(){
  if(!peek)return
  const p=peek
  expanded=null
  peek=null
  render()
  window.scrollTo(0,p.y)
  document.getElementById(anchorId(p))?.focus({preventScroll:true})
}
async function keepPeek(){
  if(!peek)return
  const p=peek
  await api()
  if(!m.get(p.target)||!m.get(+location.hash.split('/')[1])){
    peek=null;render();return toast('지금은 볼 수 없는 전개예요.')
  }
  const back={hash:location.hash,y:p.y}
  history.replaceState({...history.state,y:p.y,readingLimit},'')
  history.pushState({back:true,returnTo:back},'','#read/'+p.target)
  paint()
  const el=document.getElementById(anchorId(p))
  el?.scrollIntoView({block:'start'})
  el?.focus({preventScroll:true})
}
function ending(parts,tail){
  if(!tail.end||!db.readerVersion)return ''
  const liked=tail.bookLikes?.includes(db.me.id)
  const writers=new Map(parts.map(({s})=>[s.user,s.name]))
  return `<section class="ending">
    <div class="eyebrow">완결</div>
    <details class="credits"><summary>함께 쓴 작가와 한 편 평가</summary><p>${[...writers.values()].map(esc).join(' · ')}</p>
    ${writers.has(db.me.id)?'<p>내가 참여한 한 편 · 좋아요 '+(tail.bookLikes?.length||0)+'</p>':
    btn('bookLike:'+tail.id,icon('heart',18,liked)+(liked?'한 편 좋아요 취소':'이 한 편이 좋아요')+' '+(tail.bookLikes?.length||0),liked?'book voted':'book')}
    <small>작가별 좋아요와 별개로 저장되며 추천에는 반영되지 않아요.</small></details>
  </section>`
}
function reader(id) {
  const parts=m.path(id), root=parts[0].s, routes=m.routes(root.id), best=routes[0], tail=m.get(id)
  const label=best.end?(best.votes?'추천 완결본':'첫 완결본'):'연재 중'
  const historyIds=storage.read('read',[]).filter(n=>n!==id)
  storage.save('read',[id,...historyIds].slice(0,60))
  const long=parts.reduce((n,p)=>n+p.cut,0)>=1000
  const alternatives=routes.some(r=>r.id!==id)?btn('routes:'+id,icon('branch',17)+'다른 전개 '+routes.filter(r=>r.id!==id).length,'secondary'):''
  const content=cardReader(id)
  const follow=m.next(id).filter(k=>k.cut===tail.body.length)
  const returning=history.state?.returnTo
  const count=pages.filter(p=>p.fork).length
  return header(peek?btn('cancelPeek','읽던 곳으로','cta'):returning?btn('return','읽던 곳으로','cta'):portable?'체험판 · 이 브라우저에만 저장':db.demo?'작품 읽기 · 체험판':'작품 읽기',square('share:'+(peek?.target??id),'share','경로 공유'))+
    `<section class="book-view">
    <div class="book-title${root.id===1?' moon':''}">
      <div>${id===best.id?label:tail.end?'다른 결말':'이야기'}</div>
      <h1>${title(root)}</h1>
    </div>
    ${long?`<div class="book-tools">${btn('authors',icon('book',17)+'장면별 작가','secondary')}${alternatives}${count?btn('jump','갈림길로 ↓','cta'):''}</div>`:''}
    ${content}
    ${peek?'':`${ending(parts,tail)}
      ${follow.length===1?link('read/'+continuation(m,{id},follow[0].id),(tail.end?'후일담 읽기':'다음 장면 읽기')+icon('arrow',16),'secondary wide'):''}
      <div class="row">${link('write/'+id+'/'+tail.body.length,icon('write',18)+'이어쓰기','primary')}
      ${long?'':alternatives}</div>
      ${id!==best.id?link('read/'+best.id,label+' 읽기 '+icon('arrow',16),'secondary wide'):''}
      <details id="authors" tabindex="-1"><summary>장면별로 보기 · 작가와 이어쓰기</summary>${long?btn('start','처음으로 ↑','cta'):''}
      ${parts.map(({s,cut,text})=>`<section class="unit">${author(s)}<p>${esc(short(text,85))}</p>
        ${branchLinks(s,cut)}<div class="bar">${link('fork/'+s.id+'/'+cut,icon('branch',16)+'여기서 다르게 쓰기','cta')}
          ${s.id!==id?link('read/'+s.id,'원문 보기','meta'):''}</div>
        ${actions(s,cut)}</section>`).join('')}</details>`}
    </section>`+nav('read')
}
function routeList(id){
  const routes=m.routes(m.path(id)[0].s.id)
  show('다른 전개',routes.map((s,i)=>pick(s,(i===0?'추천 · ':'')+(s.id===id?'읽는 중':s.id===2?'원래 결말':s.end?'다른 결말':'연재 중'),s.id===id)).join(''))
}
const drafts=new Map()
function lineMenu(index,i){
  const p=pages[index].pieces[i]
  const {s,to}=p
  const liked=s.likes.some(r=>r.user===db.me.id)
  show(esc(s.name)+'의 장면',`<div class="snippet">${esc(short(p.text.trim(),100))}</div>
    <div class="row">${btn('lineLike:'+index+':'+i,icon('heart',18,liked)+(liked?'좋아요 취소':'좋아요')+' '+s.likes.length,'secondary')}
    ${btn('comments:'+s.id+':'+to,icon('comment',18)+'댓글 '+visibleComments(s,to).length,'primary')}</div>
    ${db.readerVersion?btn('pathNote:'+s.id+':'+to,'여기까지의 전개에 감상 남기기','pick'):''}`)
}
function comments(id,pos,kind='scene'){
  const s=m.get(id)
  if(!s){sheet.close();return toast('지금은 볼 수 없는 장면이에요.')}
  if(!db.readerVersion&&pos&&pos<s.body.length){
    return show('원문 장면 댓글',link('read/'+id,'전체 장면에서 댓글 보기','primary wide'))
  }
  const cut=pos||s.body.length
  const group=kind==='path'
  const notes=(s.notes||[]).filter(n=>n.pos<=cut)
  const rows=group?notes:visibleComments(s,cut)
  const key=[db.me.id,kind,id,cut].join(':')
  const quote=v=>esc(Array.from(s.body.slice(0,v).trim()).slice(-44).join(''))
  const tabs=db.readerVersion?`<div class="tabs note-tabs">
    ${btn('comments:'+id+':'+cut,'이 장면',group?'':'active')}
    ${btn('pathNote:'+id+':'+cut,'여기까지의 전개'+(notes.length?' '+notes.length:''),group?'active':'')}</div>`:''
  show(group?'전개 감상 '+rows.length:'댓글 '+rows.length,
    tabs+(portable?'<p class="meta">이 브라우저에만 저장되며 다른 독자에게 전송되지 않아요.</p>':'')+`<div class="snippet"><b>${group?'함께 쓴 전개':esc(s.name)+'의 장면'}</b><br>${quote(cut)}</div>
    <form id="comment" class="row" data-id="${id}" data-pos="${cut}" data-key="${key}" data-kind="${kind}">
    <input aria-label="댓글 내용" placeholder="${group?'전개에 감상 남기기':'댓글 남기기'}" maxlength="500" required><button class="primary">등록</button></form>`+
    (rows.slice().reverse().map(c=>`<div class="comment"><strong>${esc(c.name)}</strong>${c.pos&&c.pos!==cut?'<small>“'+quote(c.pos)+'”</small>':''}${esc(c.body)}</div>`).join('')||'<p class="empty">'+(group?'첫 감상을 남겨 보세요.':'첫 댓글을 남겨 보세요.')+'</p>'))
  const input=$('#comment input')
  input.value=drafts.get(key)?.body||''
  input.oninput=()=>drafts.set(key,{body:input.value,key:crypto.randomUUID()})
}
function shelf() {
  const mine=db.scenes.filter(s=>s.user===db.me.id).reverse()
  const replies=db.scenes.filter(s=>s.parent && m.get(s.parent).user===db.me.id && s.user!==db.me.id).reverse()
  const rows=[storage.read('read',[]).map(id=>m.get(id)).filter(Boolean),mine,replies][shelfTab]
  return `<header><h1>내 서재</h1>${btn('profile',avatar(db.me.id)+esc(db.me.name))}</header>
    <div class="tabs">${['최근 읽은 글','내 글','이어진 글'].map((v,i)=>btn('tab:'+i,v,i===shelfTab?'active':'')).join('')}</div>
    <section class="section">${rows.map(s=>pick(s,title(s))).join('')||'<p class="empty">아직 글이 없어요. 발견에서 시작해 보세요.</p>'}
    ${db.blocked.length?'<h2>차단한 작가</h2>'+db.blocked.map(u=>btn('unblock:'+u.id,esc(u.name)+' · 차단 해제','pick')).join(''):''}</section>${nav('shelf')}`
}
function editor(s,max,fork,selected) {
  const base=s?.body.slice(0,max)||'', key='draft:'+location.hash
  const old=storage.read(key,{})
  const points=ends(base)
  const sentence=base.search(/[.!?。]/)+1
  const writing=points.includes(selected)
  const start=writing?selected:fork&&sentence&&sentence<max&&points.includes(sentence)?sentence:max
  const prefix=s ? m.path(s.id).slice(0,-1).map(part=>part.text).join('') : ''
  form={key,s,base,prefix,points,mode:'draft',request:old.request||crypto.randomUUID()}
  const subject=s?title(s):'새 이야기'
  const left=btn('draft',icon('back',21)+'계속 쓰기','resume')
  return `<form id="write">
    <section class="draft pane">
      ${header(subject,btn('review','읽어보기','review-btn'))}
      <div class="paper">
        ${s?`<div class="source-heading"><span>${icon('branch',16)}${esc(s.name)}의 원문</span>
          ${btn('adjust','위치 조정'+icon('arrow',15),'adjust-btn')}</div>
          <div class="tail prose" aria-label="이어받은 원문 끝"><span></span></div>`
          :`<input id="title" aria-label="제목" placeholder="제목 (선택)" maxlength="60" value="${esc(old.title)}" enterkeyhint="next">`}
        <textarea id="body" aria-label="본문" maxlength="10000" required placeholder="${s?'이어서 내 이야기를 써 보세요.':'어떤 이야기로 시작할까요?'}"></textarea>
      </div>
      <footer class="writer-tools"><span class="saved"></span><span class="length"></span>
        ${btn('hideKeys','키보드 내리기','hide-keys')}
      </footer>
    </section>
    ${s?`<section class="adjust pane" hidden>
      <header>${left}<strong>이어받을 위치</strong></header>
      <p>남길 원문의 마지막 글자를 누르세요.</p>
      <div id="cut" class="cut"></div>
      <div class="row">${square('minus','back','한 글자 앞으로')}<input type="range" aria-label="이어받을 위치" id="at" min="0" max="${points.length-1}" value="${old.at??points.indexOf(start)}">${square('plus','arrow','한 글자 뒤로')}</div>
      ${small('첫 글자 앞에서 쓰려면 '+link('write','새 글')+'을 선택하세요.')}
      ${btn('draft','여기까지 이어받기','secondary wide')}
    </section>`:''}
    <section class="review pane" hidden>
      <header>${left}<strong>읽어보기</strong></header>
      <article tabindex="0"><h2>${s?subject:''}</h2><div class="prose preview"></div></article>
      <footer><label class="row"><input type="checkbox" id="end" ${old.end?'checked':''}>여기서 완결</label>
      <p class="meta">${portable?'이 브라우저에만 저장돼요. 다른 사람에게 공개되지 않아요.':'게시한 글은 고정되며 다른 사람이 이어 쓸 수 있어요.'}</p>
      <button type="submit" class="primary wide">${portable?'이 기기에 저장':'게시하기'}</button></footer>
    </section>
  </form>`
}

// Safari can move the visual viewport without resizing the layout viewport.
function revealCaret(body){
  if(!body.clientHeight||body.scrollHeight<=body.clientHeight)return
  // Measure wrapping outside the native control. Don't change the selection
  // or rewrite the textarea while an IME is composing Korean characters.
  const mirror=document.createElement('div')
  mirror.className='measure'
  mirror.style.width=body.clientWidth+'px'
  mirror.textContent=body.value+'\u200b'
  body.after(mirror)
  const index=body.selectionDirection==='backward'?body.selectionStart:body.selectionEnd
  const range=document.createRange()
  range.setStart(mirror.firstChild,index)
  range.collapse(true)
  const line=parseFloat(getComputedStyle(body).lineHeight)
  const top=range.getBoundingClientRect().top-mirror.getBoundingClientRect().top
  mirror.remove()
  if(top<body.scrollTop)body.scrollTop=Math.max(0,top-line*.5)
  else if(top+line>body.scrollTop+body.clientHeight)
    body.scrollTop=top+line*1.3-body.clientHeight
}
function fitEditor(){
  const editor=$('#write')
  if(!editor)return
  const view=window.visualViewport
  const height=view?.height||innerHeight
  editor.style.height=height+'px'
  editor.style.top=(view?.offsetTop||0)+'px'
  editor.classList.toggle('compact',height<545)
  editor.classList.toggle('short',height<360)
  const body=$('#body')
  if(body===document.activeElement)revealCaret(body)
}
window.visualViewport?.addEventListener('resize',fitEditor)
window.visualViewport?.addEventListener('scroll',fitEditor)
window.addEventListener('resize',fitEditor)

function bindEditor() {
  const {base,prefix,points,key,s}=form, at=$('#at'), body=$('#body')
  const editor=$('#write'), review=$('.review article')
  const original=()=>s?prefix+base.slice(0,points[+at.value]):''
  body.value=storage.read(key,{})?.body||''
  let selection
  function displayCut(){
    const cut=points[+at.value]
    $('.tail span').textContent=original().trimEnd().slice(-500)
    const box=$('#cut')
    box.innerHTML='<mark>'+esc(base.slice(0,cut))+'</mark><span>'+esc(base.slice(cut))+'</span>'
    const end=box.querySelector('mark').getClientRects()
    const last=end[end.length-1], bounds=box.getBoundingClientRect()
    if(last&&(last.bottom>bounds.bottom||last.top<bounds.top))
      box.scrollTop+=last.bottom-bounds.top-box.clientHeight/2
  }
  function update(e){
    if(s&&(!e||e.target===at))displayCut()
    const count=Array.from(body.value).length
    $('.length').textContent=count.toLocaleString('ko')+'자'
    if(e){
      form.request=crypto.randomUUID()
      const saved=storage.save(key,{body:body.value,at:at?+at.value:null,title:$('#title')?.value,end:$('#end').checked,request:form.request})
      $('.saved').textContent=saved?'초안 저장됨':'초안 저장 실패'
    }else if(body.value)$('.saved').textContent='초안 저장됨'
  }
  form.switchTo=mode=>{
    if(mode==='review'&&!body.value.trim()){
      body.focus()
      $('.saved').textContent='본문을 먼저 입력해 주세요.'
      return
    }
    if(form.mode==='draft'){
      selection={start:body.selectionStart,end:body.selectionEnd,direction:body.selectionDirection,scroll:body.scrollTop}
      document.activeElement?.blur()
    }
    form.mode=mode
    for(const panel of editor.querySelectorAll('.pane'))panel.hidden=!panel.classList.contains(mode)
    fitEditor()
    if(mode==='draft'){
      body.focus({preventScroll:true})
      body.setSelectionRange(selection.start,selection.end,selection.direction)
      body.scrollTop=selection.scroll
      revealCaret(body)
    }else if(mode==='adjust')displayCut()
    else{
      if(!s)review.querySelector('h2').textContent=$('#title').value
      const box=$('.preview')
      box.innerHTML=esc(original())+'<b>'+esc(body.value)+'</b>'
      review.scrollTop=0
      const start=box.querySelector('b').getClientRects()[0]
      if(s&&start)review.scrollTop=start.top-review.getBoundingClientRect().top-review.clientHeight*.38
      review.focus({preventScroll:true})
    }
  }
  if(s)$('#cut').onclick=e=>{
    const caret=document.caretPositionFromPoint?.(e.clientX,e.clientY)
    const range=document.caretRangeFromPoint?.(e.clientX,e.clientY)
    const node=caret?.offsetNode||range?.startContainer
    if(!node||!$('#cut').contains(node))return
    const pos=(caret?.offset??range.startOffset)+(node.parentElement.tagName==='SPAN'?points[+at.value]:0)
    at.value=Math.max(0,points.findIndex(n=>n>=pos))
    update({target:at})
  }
  editor.oninput=update
  let caretFrame
  function queueCaret(){
    cancelAnimationFrame(caretFrame)
    caretFrame=requestAnimationFrame(()=>{
      if(document.activeElement===body)revealCaret(body)
    })
  }
  body.onfocus=queueCaret
  body.oninput=queueCaret
  editor.onkeydown=e=>{
    if(e.isComposing)return
    if(e.key==='Escape'&&form.mode!=='draft')form.switchTo('draft')
    if(e.key==='Enter'&&e.target.id==='title'){e.preventDefault();body.focus()}
  }
  fitEditor()
  update()
}

function render(){
  app.style.removeProperty('min-height')
  const [page,x,y,at,pos]=location.hash.slice(1).split('/')
  const s=m.get(+x)
  form=null
  if (['read','fork','write'].includes(page) && (page!=='write'||x) && !s)
    app.innerHTML=header('안내')+'<p class="empty">볼 수 없는 장면입니다.</p>'+link('home','발견으로','primary wide')
  else if(page==='read'&&s){
    const opened=app.querySelector('#authors[open]')&&app.dataset.route===location.hash
    const tip=app.dataset.route===location.hash&&$('.write-tip')
    app.dataset.route=location.hash
    app.innerHTML=reader(s.id)
    if(tip)$('.nav').before(tip)
    for(const leaf of app.querySelectorAll('.choice'))
      leaf.addEventListener('touchmove',guardSwipe,{passive:false})
    // A preview hides the rest of the story. Keep enough scroll range for
    // its card to land at the same height as the one being dragged.
    if(peek)app.style.minHeight=(peek.y+innerHeight)+'px'
    if(opened&&$('#authors'))$('#authors').open=true
  }
  else if(page==='write'||page==='fork'){
    const max=s && ends(s.body).includes(+y)?+y:s?.body.length
    app.innerHTML=editor(s,max,page==='fork',at==='at'?+pos:null)
    bindEditor()
  } else if(page==='shelf') app.innerHTML=shelf()
  else app.innerHTML=home()
}
function writeFromSentence(selection=expanded){
  if(!selection?.id||!m.get(selection.id))return toast('지금은 볼 수 없는 장면이에요.')
  const {id,offset,top,y}=selection
  const resume={id,offset,top,peek}
  history.replaceState({...history.state,readingLimit,y,i:-1,resume},'')
  history.pushState({back:true,fromSentence:true},'','#'+selection.route)
  // Use the displayed story. Keep focus inside the tap for the iOS keyboard.
  paint()
  const body=$('#body')
  body.focus({preventScroll:true})
  body.setSelectionRange(body.value.length,body.value.length)
}
function restoreSentence({id,offset,top}){
  const fragments=app.querySelectorAll('.passage[data-scene="'+id+'"]')
  const piece=[...fragments].find(el=>+el.dataset.offset<=offset&&offset<+el.dataset.offset+el.textContent.length)
  const sentence=piece&&[...piece.querySelectorAll('.sentence')].find(el=>
    +el.dataset.from<=offset&&offset<+el.dataset.to)
  if(sentence)window.scrollBy(0,sentence.getBoundingClientRect().top-top)
}
function paint(){
  // Safari's toolbar changes innerHeight mid-scroll. Keep page boundaries
  // stable for comparisons, reactions and returning to this reading position.
  readingLimit=history.state?.readingLimit||cardLimit()
  expanded=null
  const resume=history.state?.resume
  peek=resume?.peek??null
  sheet.close()
  $('#notice').textContent=''
  render()
  const state=history.state
  window.scrollTo(0,state?.y||0)
  if(resume)restoreSentence(resume)
  const deep=location.hash.match(/^#read\/\d+\/fork\/(\d+)$/)
  if(deep&&state?.y==null)app.querySelector('[id^="fork-'+deep[1]+'-"]')?.scrollIntoView({block:'center'})
  if (state?.i>=0) app.querySelectorAll('a,button')[state.i]?.focus({preventScroll:true})
}
function go(hash,replace=false){
  if(!replace) {
    const i=[...app.querySelectorAll('a,button')].indexOf(document.activeElement)
    history.replaceState({...history.state,y:scrollY,i,resume:null},'')
    history.pushState({back:true},'',hash)
  }else history.replaceState({back:history.state?.back},'',hash)
  paint()
}
async function boot(){
  try{await api();paint()}
  catch{app.innerHTML='<div class="empty">이야기를 불러오지 못했어요.<br>'+btn('retry','다시 시도','cta')+'</div>'}
}
async function run(task){
  if(pending)return
  pending=true
  try{await task()}catch(e){toast(e instanceof TypeError?'연결을 확인하고 다시 시도해 주세요.':e.message)}
  finally{pending=false}
}
async function act(action,id,pos) {
  const s=m.get(id)
  switch(action){
    case 'retry':return boot()
    case 'compose':return composeMenu()
    case 'chooseSentence':
      sheet.close()
      $('.write-tip')?.remove()
      $('.nav').insertAdjacentHTML('beforebegin',`<div role="status" class="write-tip"><span>문장을 누르면 바로 편집기가 열려요.<small>원래 이야기는 그대로 남아요.</small></span>${square('hideTip','close','문장 선택 취소')}</div>`)
      return
    case 'hideTip':return $('.write-tip')?.remove()
    case 'review':case 'adjust':case 'draft':return form.switchTo(action)
    case 'hideKeys':return document.activeElement?.blur()
    case 'close':return sheet.close()
    case 'back':if(peek)return restorePeek();return history.state?.back?history.back():go('#home',true)
    case 'hot':case 'latest':latest=action==='latest';await api();return render()
    case 'tab':shelfTab=id;await api();return render()
    case 'authors':{
      if(peek)restorePeek()
      const section=$('#authors')
      section.open=true
      section.focus({preventScroll:true})
      section.scrollIntoView()
      return
    }
    case 'start':
      window.scrollTo(0,0)
      return $('.book-tools button').focus({preventScroll:true})
    case 'routes':return routeList(id)
    case 'point':return pointList(id,pos)
    case 'left':case 'right':return flip(id,action==='left'?-1:1)
    case 'cancelPeek':return restorePeek()
    case 'keepPeek':return keepPeek()
    case 'jump':return $('.choice')?.scrollIntoView({block:'center'})
    case 'return':return history.back()
    case 'line':return lineMenu(id,pos)
    case 'lineLike':{
      const {s}=pages[id].pieces[pos]
      await api({op:'like',id:s.id,on:!s.likes.some(v=>v.user===db.me.id)})
      sheet.close();render()
      return toast(s.name+'의 장면에 '+(m.get(s.id)?.likes.some(v=>v.user===db.me.id)?'좋아요를 남겼어요.':'좋아요를 취소했어요.'))
    }
    case 'bookLike':
      await api({op:'bookLike',id,on:!s.bookLikes?.includes(db.me.id)})
      render();$('.credits').open=true;return
    case 'comments':return comments(id,pos)
    case 'pathNote':return comments(id,pos,'path')
    case 'like':
      await api({op:'like',id,on:!s.likes.some(v=>v.user===db.me.id)})
      return render()
    case 'profile':return show('내 프로필',`<form id="profile" class="stack"><p class="meta">이 브라우저에서 사용하는 로컬 필명이에요.</p><input aria-label="필명" value="${esc(db.me.name)}" maxlength="14" required><button class="primary wide">저장</button></form>`)
    case 'more':return show('장면 메뉴',link('read/'+id,'이 장면 읽기','pick')+(portable?'':btn('report:'+id,icon('flag')+'장면 신고','pick'))+
      (s.user===db.me.id?'':btn('block:'+s.user,esc(s.name)+' 작가 차단','pick')))
    case 'block':case 'unblock':
      await api({op:'block',id,on:action==='block'})
      sheet.close();render();return toast(action==='block'?'작가를 차단했어요. 서재에서 해제할 수 있어요.':'차단을 해제했어요.')
    case 'report':
      await api({op:'report',id});sheet.close();return toast('신고를 접수했어요.')
    case 'share':{
      if(portable&&s?.user===db.me.id)return toast('이 브라우저에서 쓴 글은 공유할 수 없어요.')
      const url=new URL('#read/'+id,location.href).href
      try{await navigator.clipboard.writeText(url);toast('경로 주소를 복사했어요.')}
      catch{show('경로 주소',`<input aria-label="경로 주소" readonly value="${url}">`);sheet.querySelector('input').select()}
      return
    }
    case 'search':
      show('작품과 장면 찾기','<input id="query" placeholder="제목, 본문, 작가 검색" aria-label="검색어"><div id="results"></div>')
      $('#query').oninput=()=>{
        const q=$('#query').value.toLowerCase().trim()
        $('#results').innerHTML=db.scenes.filter(s=>[s.name,s.title,s.body].join(' ').toLowerCase().includes(q)).map(s=>pick(s,title(s))).join('')||'<p class="empty">다른 검색어로 찾아보세요.</p>'
      }
      $('#query').focus();$('#query').oninput();return
    case 'minus':case 'plus':
      $('#at').value=Number($('#at').value)+(action==='plus'?1:-1)
      $('#at').dispatchEvent(new Event('input',{bubbles:true}))
  }
}
let gesture, settling=false, skipClick=false
const translate=x=>'translate3d('+x+'px,0,0)'
function drawDrag(g,dx){
  const dir=dx<0?1:-1
  if(dir!==g.dir){
    g.dir=dir
    g.other?.remove()
    const next=adjacent(g.index,dir)
    const target=next?.target??+location.hash.split('/')[1]
    const page=variantPage(pages[g.index],target,readingLimit)
    g.leaf.insertAdjacentHTML('afterend',spread(page,g.index,next,true))
    g.other=g.leaf.nextElementSibling
  }
  g.dx=Math.min(g.width,Math.max(-g.width,dx))
  g.leaf.style.transform=translate(g.dx)
  g.other.style.transform=translate(g.dx+g.dir*g.width)
}
async function settle(g,advance){
  if(!g.other)return
  settling=true
  try{
    const dest=advance?-g.dir*g.width:0
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const options={duration:Math.min(215,110+Math.abs(dest-g.dx)*.35),easing:'cubic-bezier(.19,.72,.27,1)',fill:'forwards'}
      const motions=[g.leaf,g.other].map((el,i)=>el.animate(
        [{transform:el.style.transform},{transform:translate(dest+i*g.dir*g.width)}],options))
      if(advance&&g.leaf.offsetHeight!==g.other.offsetHeight)
        motions.push(g.leaf.parentElement.animate(
          [{height:g.leaf.offsetHeight+'px'},{height:g.other.offsetHeight+'px'}],options))
      await Promise.allSettled(motions.map(a=>a.finished))
      for(const a of motions)a.cancel()
    }
    if(advance&&g.leaf.isConnected)flip(g.index,g.dir)
  }finally{
    g.other.remove()
    g.leaf.style.removeProperty('transform')
    settling=false
  }
}
function cancelDrag(){
  const g=gesture
  gesture=null
  if(g?.other)settle(g,false)
}
function horizontalDrag(g,point){
  if(g.horizontal)return true
  const x=Math.abs(point.clientX-g.x),y=Math.abs(point.clientY-g.y)
  if(Math.max(x,y)<8)return false
  skipClick=true
  if(g.touch?x<=y:x<y*1.25){
    // Leave near-diagonal touch starts undecided until the direction is clear.
    if(!g.touch||y>=x*1.25)gesture=null
    return false
  }
  g.horizontal=true
  return true
}
function guardSwipe(e){
  // Pointer capture alone cannot stop native scrolling from cancelling a drag.
  const g=gesture
  if(!g?.touch||g.leaf!==e.currentTarget||e.touches.length!==1||!e.cancelable)return
  if(horizontalDrag(g,e.touches[0]))e.preventDefault()
}
app.addEventListener('pointerdown',e=>{
  if(!e.isPrimary){cancelDrag();return}
  skipClick=false
  if(settling||pending||e.button!==0||e.target.closest('button:not(.turn),a'))return
  const leaf=e.target.closest('.choice')
  if(!leaf)return
  const index=+leaf.dataset.page
  if(peek&&!atFork(pages[index],peek))return
  const gap=parseFloat(getComputedStyle(leaf).getPropertyValue('--gap'))
  gesture={pointer:e.pointerId,touch:e.pointerType==='touch',index,leaf,width:leaf.getBoundingClientRect().width+gap,
    x:e.clientX,y:e.clientY,dx:0,lastX:e.clientX,lastTime:e.timeStamp,speed:0}
})
app.addEventListener('pointermove',e=>{
  const g=gesture
  if(!g||g.pointer!==e.pointerId)return
  if(!g.other){
    if(!horizontalDrag(g,e))return
    g.leaf.setPointerCapture(e.pointerId)
  }
  const dt=e.timeStamp-g.lastTime
  if(dt>0){
    g.speed=(e.clientX-g.lastX)/dt
    g.lastTime=e.timeStamp
    g.lastX=e.clientX
  }
  drawDrag(g,e.clientX-g.x)
})
app.addEventListener('pointerup',e=>{
  const g=gesture
  if(!g||g.pointer!==e.pointerId)return
  gesture=null
  if(!g.other)return
  const distance=Math.abs(g.dx)
  const speed=e.timeStamp-g.lastTime<90?-g.dir*g.speed:0
  const advance=distance>=g.width*.24||distance>=42&&speed>.55
  settle(g,advance&&speed>-.35)
})
for(const type of ['pointercancel','lostpointercapture']){
  app.addEventListener(type,e=>{
    // Touch starts with implicit capture on a text span. Transferring it to
    // the card also sends lostpointercapture to that span.
    if(gesture?.pointer===e.pointerId&&(type==='pointercancel'||e.target===gesture.leaf))cancelDrag()
  })
}
window.addEventListener('blur',cancelDrag)
document.addEventListener('keydown',e=>{
  if(sheet.open||settling||gesture||!$('.reading')||e.altKey||e.ctrlKey||e.metaKey)return
  if(['Enter',' '].includes(e.key)&&e.target.matches('.sentence')){
    e.preventDefault();toggleCredit(e.target.closest('.leaf'),e.target);return
  }
  if(e.key==='Escape'&&$('.write-tip'))return $('.write-tip').remove()
  if(e.key==='Escape'&&peek){restorePeek();return}
  if(!['ArrowRight','ArrowLeft'].includes(e.key))return
  const choice=e.target.closest('.choice')||[...app.querySelectorAll('.choice')].find(el=>{
    const r=el.getBoundingClientRect()
    return r.top<innerHeight-75&&r.bottom>60
  })
  if(choice){e.preventDefault();run(()=>flip(+choice.dataset.page,e.key==='ArrowRight'?1:-1))}
})
document.addEventListener('click',e=>{
  if(settling||skipClick&&e.detail){skipClick=false;e.preventDefault();return}
  const leaf=e.target.closest('.leaf')
  if(leaf&&!e.target.closest('button,a,.reactions,.decision')){
    if(leaf.classList.contains('choice')&&e.clientX>leaf.getBoundingClientRect().right)
      return run(()=>flip(+leaf.dataset.page,1))
    toggleCredit(leaf,e.target.closest('.sentence'))
    return
  }
  const a=e.target.closest('a[href^="#"]')
  if(a && !e.ctrlKey && !e.metaKey){
    e.preventDefault()
    if(a.classList.contains('write-here'))return run(()=>writeFromSentence())
    run(async()=>{await api();go(a.hash)})
    return
  }
  const button=e.target.closest('[data-do]')
  if(button){
    const [action,id,pos]=button.dataset.do.split(':')
    run(()=>act(action,+id,+pos))
  }
})
document.addEventListener('submit',e=>{
  e.preventDefault()
  const f=e.target
  run(async()=>{
    if(f.id==='write'){
      if(form.mode!=='review')return form.switchTo('review')
      const {s,key,points,request}=form
      const id=await api({op:'post',parent:s?.id,cut:points[$('#at')?.value],body:$('#body').value,
        title:$('#title')?.value,end:$('#end').checked,key:request})
      storage.save(key,null)
      if(history.state?.fromSentence){
        history.replaceState({back:true,returnTo:true},'','#read/'+id)
        paint()
        app.querySelector('.passage[data-scene="'+id+'"]')?.scrollIntoView({block:'center'})
      }else go('#read/'+id,true)
      toast(portable?'이 브라우저에 저장했어요.':'새 장면을 게시했어요.')
    }else if(f.id==='profile'){
      await api({op:'name',name:f.querySelector('input').value});sheet.close();render()
    }else if(f.id==='comment'){
      const id=+f.dataset.id
      const {kind,key}=f.dataset, pos=+f.dataset.pos
      const body=f.querySelector('input').value
      const draft=drafts.get(key)||{body,key:crypto.randomUUID()}
      drafts.set(key,draft)
      await api(db.readerVersion?{op:'note',id,pos,kind,body,key:draft.key}:{op:'comment',id,body})
      drafts.delete(key)
      render()
      if(sheet.open&&f.isConnected)comments(id,pos,kind)
    }
  })
})
if(portable&&!location.hash)history.replaceState(null,'','#read/2')
history.scrollRestoration='manual'
// On same-document navigation WebKit can restore the previous scroll offset
// after popstate. Let it finish before painting the locally available route.
window.addEventListener('popstate',()=>portable?setTimeout(boot,0):boot())
window.addEventListener('focus',async()=>{
  if(!db || form || sheet.open || pending)return
  run(async()=>{const last=JSON.stringify(db.scenes);await api();if(!form&&!sheet.open&&last!==JSON.stringify(db.scenes))render()})
})
boot()
