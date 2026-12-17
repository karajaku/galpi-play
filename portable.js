import samples from './samples.js?v=ed21'
import { ends, model } from './model.js?v=ed21'

const key='galpi:v1:sample-library'
const me=1000000
const copy=value=>JSON.parse(JSON.stringify(value))

function visible(library){
  const skip=new Set(library.blocked.map(u=>u.id))
  const ids=new Set()
  const scenes=[]
  for(const s of library.scenes){
    if(skip.has(s.user)||(s.parent&&!ids.has(s.parent)))continue
    ids.add(s.id)
    scenes.push({...s,comments:s.comments.filter(c=>!skip.has(c.user)),likes:s.likes.filter(l=>!skip.has(l.user))})
  }
  return {...library,scenes,readerVersion:2,demo:true}
}

function apply(data,request){
  const {op,id,on,body,kind,pos}=request
  const found=visible(data).scenes.find(s=>s.id===id)
  const s=found&&data.scenes.find(row=>row.id===id)
  const time=Date.now(), name=data.me.name
  const valid=(text,max)=>typeof text==='string'&&text.trim().length&&text.length<=max
  const check=(ok,msg='내용과 글자 위치를 확인해 주세요.')=>{if(!ok)throw Error(msg)}
  if(op==='name'){
    check(valid(request.name,14))
    data.me.name=request.name.trim()
    for(const row of data.scenes){
      if(row.user===me)row.name=data.me.name
      for(const c of [...row.comments,...(row.notes||[])])if(c.user===me)c.name=data.me.name
    }
    return
  }
  if(op==='block'){
    const author=data.scenes.find(row=>row.user===id)
    check(author&&id!==me)
    data.blocked=data.blocked.filter(u=>u.id!==id)
    if(on)data.blocked.push({id,name:author.name})
    return
  }
  if(op==='post'){
    const {title='',cut=null,parent=null,end=false}=request
    const p=visible(data).scenes.find(row=>row.id===parent)
    check(parent===null||p&&ends(p.body).includes(cut))
    check(valid(body,10000)&&title.length<=60)
    const prior=data.scenes.find(row=>row.request===request.key)
    if(prior)return prior.id
    const next=data.scenes.at(-1).id+1
    data.scenes.push({id:next,user:me,name,time,body,title,parent,cut,end,likes:[],comments:[],request:request.key})
    return next
  }
  check(s,'지금은 볼 수 없는 장면이에요.')
  if(op==='like'){
    check(s.user!==me,'내 장면에는 좋아요를 누를 수 없어요.')
    s.likes=s.likes.filter(v=>v.user!==me)
    if(on)s.likes.push({user:me,time})
  }else if(op==='bookLike'){
    check(s.end&&!model(data.scenes).path(id).some(p=>p.s.user===me),'참여한 작품에는 한 편 좋아요를 누를 수 없어요.')
    s.bookLikes=on?[me]:[]
  }else if(op==='note'){
    check(ends(s.body).includes(pos)&&valid(body,500)&&['path','scene'].includes(kind))
    const list=kind==='scene'?s.comments:(s.notes??=[])
    if(!list.some(c=>c.key===request.key))list.push({user:me,name,body,time,pos,key:request.key})
  }else throw Error('체험판에서 지원하지 않는 기능이에요.')
}

export function browserState(request){
  let stored
  try{stored=localStorage.getItem(key)}catch{}
  const library=stored?JSON.parse(stored):{me:{id:me,name:'새 독자'},scenes:copy(samples),blocked:[]}
  if(stored){
    // Older libraries can already have private posts at 28 and above.
    const existing=new Map(library.scenes.map(s=>[s.id,s]))
    for(const sample of samples){
      if(sample.id<1000000000)continue
      const prior=existing.get(sample.id)
      if(!prior)library.scenes.unshift(copy(sample))
      // Only extend a published text with an identical prefix. Keep cuts and reactions.
      else if(prior.user===sample.user&&prior.body.length<sample.body.length&&sample.body.startsWith(prior.body))
        prior.body=sample.body
    }
  }
  const result=request?apply(library,request):undefined
  if(request){
    try{localStorage.setItem(key,JSON.stringify(library))}
    catch{throw Error('브라우저에 저장할 수 없어요. 저장 공간과 설정을 확인해 주세요.')}
  }
  return {...visible(library),result}
}
