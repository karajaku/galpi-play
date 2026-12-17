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

// One source range can appear on several screens. Only real forks create a choice.
export function readingCards(m,id,limit=240,columns=18){
  const parts=m.path(id), cards=[]
  let card
  function start(fork=null){
    card={fork,pieces:[],size:0}
    cards.push(card)
  }
  start()
  function append(s,from,to){
    if(from>=to)return
    const edges=ends(s.body.slice(from,to)).map(n=>n+from)
    let i=0
    while(from<to){
      if(card.size>=limit || (card.size && to-from>limit-card.size && card.size>limit*.52))start()
      const room=limit-card.size
      let stop=to
      let j=i,cost=0
      // Line breaks consume space even in a paragraph with few characters.
      while(j<edges.length){
        const begin=j===i?from:edges[j-1]
        const step=s.body[edges[j]-1]==='\n'?columns:edges[j]-begin
        if(j>i&&cost+step>room)break
        cost+=step
        j++
      }
      if(j<edges.length){
        j--
        // Prefer paragraph breaks, then sentences, then a whole grapheme.
        const floor=from+(edges[j]-from)*.48
        let sentence=0,paragraph=0
        for(let k=j;k>=i&&edges[k]>floor;k--){
          const n=edges[k]
          if(s.body[n]==='\n'&&s.body[n-1]!=='\n'){paragraph=n;break}
          if(!sentence&&/[.!?。…”’]/u.test(s.body[n-1]))sentence=n
        }
        stop=paragraph||sentence||edges[j]
        if(!s.body.slice(stop,to).trim())stop=to
        while(i<edges.length&&edges[i]<=stop)i++
      }
      card.pieces.push({s,from,to:stop,text:s.body.slice(from,stop)})
      card.size+=Math.min(room,cost)
      from=stop
      if(from<to)start()
    }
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
      start({id:s.id,pos,active,keys})
    }
    append(s,from,cut)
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
