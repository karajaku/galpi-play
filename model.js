const segmenter = new Intl.Segmenter('ko', {granularity: 'grapheme'})
export const ends = body => Array.from(segmenter.segment(body), s => s.index + s.segment.length)
export const day = 86400000

// Only a full scene carries its votes onto the next path.
export function model(scenes, now = Date.now()) {
  const byId = new Map(), children = new Map()
  for (const s of scenes) {
    byId.set(s.id, s)
    if (!children.has(s.parent)) children.set(s.parent, [])
    children.get(s.parent).push(s)
  }
  const next = id => children.get(id) || []
  function path(id) {
    const parts = []
    let s = byId.get(id), cut = s?.body.length
    while (s) {
      parts.push({s, cut, text:s.body.slice(0, cut)})
      cut = s.cut
      s = byId.get(s.parent)
    }
    return parts.reverse()
  }
  function routes(root) {
    const list = [], stack = [root]
    while (stack.length) {
      const id = stack.pop(), s = byId.get(id)
      if (!s) continue
      const kids = next(id)
      stack.push(...kids.map(c => c.id))
      if (!s.end && kids.some(c => c.cut === s.body.length)) continue
      const voters = new Set()
      for (const p of path(s.id)) if (p.cut === p.s.body.length)
        for (const v of p.s.likes) voters.add(v.user)
      list.push({...s, votes:voters.size})
    }
    return list.sort((a,b) => Number(b.end)-Number(a.end) || b.votes-a.votes ||
      b.likes.length-a.likes.length || a.id-b.id)
  }
  function score(s) {
    const fresh = r => now - r.time <= 7*day && r.user !== s.user
    const n = s.likes.filter(fresh).length + new Set(s.comments.filter(fresh).map(c=>c.user)).size
    return n / (1 + Math.max(0,now-s.time)/day)
  }
  const recent = (a,b) => b.time-a.time || b.id-a.id
  function feed(latest) {
    const rows = [...scenes].sort(latest ? recent : (a,b)=>score(b)-score(a)||recent(a,b))
    if (!latest) for (let i=4;i<rows.length;i+=5) {
      const fresh = rows.slice(i).filter(s=>now-s.time<=2*day).sort(recent)[0]
      if (fresh) rows.splice(i,0,rows.splice(rows.indexOf(fresh),1)[0])
    }
    return rows
  }
  return {get:id=>byId.get(id), next, path, routes, feed, score}
}

// Page breaks are presentation only. Retain exact source ranges for attribution.
function paginate(block,limit,columns){
  const text=block.pieces.map(p=>p.text).join('')
  if(!text)return [block]
  const bounds=ends(text)
  const cost=[0], ink=[0]
  for(const [i,end] of bounds.entries()){
    const glyph=text.slice(bounds[i-1]||0,end)
    cost.push(cost[i]+(glyph.includes('\n')?columns*.55:1))
    ink.push(ink[i]+(glyph.trim()?1:0))
  }
  // Allocate the whole interval before choosing breaks. Reserve a share for
  // the final page, even when a paragraph ends just before the end of a scene.
  const n=bounds.length, minimum=Math.ceil(limit*.43)
  let remaining=Math.min(Math.max(1,Math.round(cost[n]/limit)),Math.max(1,Math.floor(ink[n]/minimum)))
  const cards=[]
  let begin=0,source=0
  while(begin<n){
    let stop=n
    if(remaining>1){
      const goal=(cost[n]-cost[begin])/remaining
      let best=Infinity
      for(let j=begin+1;j<n;j++){
        if(ink[n]-ink[j]<minimum*(remaining-1))break
        if(ink[j]-ink[begin]<minimum)continue
        const pos=bounds[j-1],length=cost[j]-cost[begin]
        if(length>goal*1.3&&best<Infinity)break
        const penalty=text[pos]==='\n'&&text[pos-1]!=='\n'?0:
          /[.!?。…”’]/u.test(text[pos-1]) ? .12 : /\s/u.test(text[pos]) ? .26 : .38
        const score=Math.abs(length-goal)/goal+penalty
        if(score<best){stop=j;best=score}
      }
    }
    const start=bounds[begin-1]||0, end=bounds[stop-1]
    const pieces=[]
    let offset=start
    while(offset<end){
      const p=block.pieces[source]
      const from=p.from+offset-p.start
      const to=Math.min(p.to,from+end-offset)
      pieces.push({s:p.s,from,to,text:p.s.body.slice(from,to)})
      offset+=to-from
      if(to===p.to)source++
    }
    cards.push({fork:begin===0?block.fork:null,pieces,size:end-start})
    begin=stop
    remaining--
  }
  return cards
}

// Segment the inherited scene once, before clipping its sentences to pages.
// Offsets use the same UTF-16 indices as scene cuts and String.slice.
const sentences=new Intl.Segmenter('ko',{granularity:'sentence'})
export function sentenceRanges(text){
  const ranges=[]
  for(const {segment,index} of sentences.segment(text)){
    const clean=segment.trim()
    if(!clean)continue
    const from=index+segment.indexOf(clean)
    ranges.push({from,to:from+clean.length})
  }
  return ranges
}

export function readingCards(m,id,limit=240,columns=18){
  const parts=m.path(id), blocks=[]
  let block={fork:null,pieces:[],size:0}
  function append(s,from,to){
    if(from>=to)return
    const prev=block.pieces.at(-1)
    if(prev?.s===s&&prev.to===from){
      prev.to=to
      prev.text=s.body.slice(prev.from,to)
    }else block.pieces.push({s,from,to,start:block.size,text:s.body.slice(from,to)})
    block.size+=to-from
  }
  for(const [i,{s,cut}] of parts.entries()){
    let from=0
    const points=new Map()
    for(const child of m.next(s.id)){
      if(child.cut>cut)continue
      if(!points.has(child.cut))points.set(child.cut,[])
      points.get(child.cut).push(child)
    }
    for(const [pos,kids] of [...points].sort(([a],[b])=>a-b)){
      const mid=pos<s.body.length
      const active=pos<cut?0:parts[i+1]?.s.id??-1
      if(!mid&&kids.length===1)continue
      append(s,from,pos)
      from=pos
      const keys=kids.map(k=>k.id)
      if(mid)keys.unshift(0)
      else if(active===-1)keys.unshift(-1)
      const fork={id:s.id,pos,active,keys}
      // A short shared opening travels with every alternative, exactly once.
      if(!block.fork&&block.size<limit*.43)block.fork=fork
      else {
        blocks.push(block)
        block={fork,pieces:[],size:0}
      }
    }
    append(s,from,cut)
  }
  blocks.push(block)
  const cards=blocks.flatMap(b=>paginate(b,limit,columns))
  const sources=new Map(parts.map(({s,text,cut})=>[s.id,{cut,ranges:sentenceRanges(text),cursor:0}]))
  for(const card of cards)for(const piece of card.pieces){
    const source=sources.get(piece.s.id)
    piece.limit=source.cut
    piece.sentences=[]
    while(source.cursor<source.ranges.length){
      const range=source.ranges[source.cursor]
      if(range.from>=piece.to)break
      piece.sentences.push(range)
      if(range.to>piece.to)break
      source.cursor++
    }
  }
  return cards
}

// Continue only along an unambiguous chain. Stop at a choice or a marked ending.
export function continuation(m,point,key){
  let s=m.get(key>0?key:point.id)
  if(key!==-1)while(!s.end){
    const next=m.next(s.id).filter(k=>k.cut===s.body.length)
    if(next.length!==1)break
    s=next[0]
  }
  return s.id
}
