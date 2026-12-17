const symbols={
  home:'M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6v14',
  shelf:'M4 4v16M9 4v16M14 5l6 14',
  write:'m4 16 12-12q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4',
  heart:'M20 5C16 1 12 6 12 6S8 1 4 5C-2 11 8 18 12 21 16 18 26 11 20 5Z',
  comment:'M5 18a9 9 0 1 1 4 2.5L3 22Z',
  back:'m15 5-7 7 7 7',arrow:'M4 12h16m-7-7 7 7-7 7',
  branch:'M6 4v12q0 3 3 3h10m-4-4 4 4-4 4M6 14q0-4 4-5l9-4m-5-2 5 2-2 5',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
  more:'M5 12h.1m7 0h.1m7 0h.1',close:'m6 6 12 12M6 18 18 6',
  share:'M12 15V3m-5 5 5-5 5 5M5 12H3v9h18v-9h-2',
  plus:'M4 12h16M12 4v16',flag:'M5 22V4q4-3 8-1t7 0v11q-4 2-7 0t-8 1',
  check:'M4 12l5 5L20 6', bookmark:'M5 4q0-1 1-1h12q1 0 1 1v17l-7-5-7 5Z'
}
export const icon=(name,size=20,fill=false)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill?'currentColor':'none'}" stroke="currentColor" stroke-width="${name==='more'?3.5:1.8}" stroke-linecap="round" stroke-linejoin="round"><path d="${symbols[name]}"/></svg>`
export const logo=`<svg viewBox="0 0 32 34" width="30" height="33" aria-hidden="true"><path fill="#6551cf" d="M1 4Q9 2 15 8V32Q9 26 1 27ZM17 11Q19 2 30 1v22q-8 0-13 7Z"/><path d="M17 23Q20 12 29 6Q27 16 17 23Z" fill="#ffcf7a"/></svg>`
export function avatar(id){
 const c=['#f7d6c0','#d7dbfc','#c9e6de','#e8d8ff','#ffdbdf','#ffe5ae','#cce1fb'][id%7]
 const coat=['#283756','#fff9f0','#d38f5a'][id%3]
 const ears=id%3===1?'M10 21Q2 -4 13 6L19 18 24 8Q35 -5 30 20':'M9 22 9 8 18 15 28 8 31 23'
 const ink=id%3===0?'#fff':'#302139'
 return `<svg aria-hidden="true" class="avatar" viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="${c}"/><path fill="${coat}" d="${ears}"/><ellipse cx="20" cy="23" rx="13" ry="11" fill="${coat}"/><path stroke="${ink}" stroke-width="2" stroke-linecap="round" d="M15 21v1m10-1v1"/><path fill="none" stroke="${ink}" d="M18 25q2 3 4 0"/><path stroke="#ed977e" stroke-width="2" d="M11 25h3m12 0h3"/></svg>`
}
