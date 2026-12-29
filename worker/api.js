function norm(s){return s.replace(/[æÆ]/g,'ae').replace(/[øØ]/g,'o').replace(/ß/g,'ss').replace(/ł/g,'l').normalize('NFD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/\b(fc|afc|cf|sc|sv|vfb|as|ssc|ac|1)\b/g,'').replace(/[^a-z0-9]/g,'')}
function distance(a,b){
 const d=Array.from({length:a.length+1},(_,i)=>Array.from({length:b.length+1},(_,j)=>i+j))
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
  d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+Number(a[i-1]!==b[j-1]))
  if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1)
 }
 return d[a.length][b.length]
}
function grade([q,data,tag,type],text){
 const names=data.split('|').map(x=>x.split(':'))
const options=names.map(row=>row.flatMap(s=>{
 const parts=s.split(' '),alts=[norm(s)]
 if(type==='player'&&parts.length>1)alts.push(norm(parts[parts.length-1]))
 if(type==='club'&&['blackburn','leicester','atletico mineiro','deportivo','stuttgart'].includes(norm(parts[0])))alts.push(norm(parts[0]))
 return alts.filter(Boolean)
}))
 const v=norm(text),exact=names.findIndex(row=>row.some(a=>norm(a)===v)),hits=options.map((row,j)=>row.includes(v)?j:-1).filter(j=>j>=0),i=exact>=0?exact:(hits[0]??-1)
 if(!v)return {message:'Enter an answer first.'}
 if(exact<0&&hits.length>1)return {message:'Several players match. Enter the full name.'}
 if(i>=0){
let pts=i<0?0:i===names.length-1?100:names.length>=10?10+Math.round(85*i/(names.length-2)):Math.round(10+90*i/(names.length-1))
 return [names[i][0],pts]
 }
 let best=Infinity,match=-1
 if(v.length>=4)options.forEach((row,k)=>row.forEach(alias=>{
   if(alias.length<4)return
   const d=distance(v,alias)
   if(d>(Math.min(v.length,alias.length)>=8?2:1))return
   if(d<best){best=d;match=k}else if(d===best&&k!==match)match=-1
 }))
 return {message:'No match. Try another answer.',suggestion:match>=0?names[match][0]:null}
}
function schedule(day){
 let n=Date.parse(day)/86400000
 const questions=pools.map(pool=>pool[n%pool.length])
 // Shuffle only the order. The seven decks each rotate without replacement.
 let seed=n
 for(let i=6;i>0;i--){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  const j=seed%(i+1)
  ;[questions[i],questions[j]]=[questions[j],questions[i]]
 }
 return questions
}
export default {async fetch(request,env){
 const path=new URL(request.url).pathname
 if(path==='/'){
  const goal=new URL(request.url).searchParams.get('beat')||''
  const [date,score]=goal.split('.')
  const valid=/^\d{4}-\d\d-\d\d\.\d{1,3}$/.test(goal)&&date===new Date().toISOString().slice(0,10)&&Number(score)<=700
  const title=Number(score)===700?'Can you match 700?':'Can you beat '+Number(score)+' points?'
  const page=valid?html.replace('Kickognito • Daily football challenge','Kickognito • '+title):html
  return new Response(page,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}})
 }
 if(path!='/daily'||request.method!=='POST')return new Response('',{status:404})
 const body=await request.json().catch(()=>null)
 if(!body)return new Response('',{status:400})
 const guest=typeof body.guest==='string'&&/^[a-f0-9-]{36}$/.test(body.guest)?'guest:'+body.guest:null
 const uid=request.headers.get('oai-authenticated-user-id')||guest
 if(!uid)return new Response('',{status:400})
 const now=Date.now(),day=new Date(now).toISOString().slice(0,10),deck=schedule(day)
 const db=env.DB
 const sql=(s,...args)=>db.prepare(s).bind(...args)
 await db.prepare("CREATE TABLE IF NOT EXISTS daily_games (day TEXT,player TEXT,round INTEGER DEFAULT 0,deadline INTEGER DEFAULT 0,answers TEXT DEFAULT '[]',score INTEGER,finished INTEGER,PRIMARY KEY(day,player))").run()
 const read=()=>sql('SELECT * FROM daily_games WHERE day=? AND player=?',day,uid).first()
 let row=await read()
 if(body.day===day&&body.action==='start'&&Number.isInteger(body.round)){
  if(!row)await sql('INSERT OR IGNORE INTO daily_games(day,player) VALUES(?,?)',day,uid).run()
  await sql('UPDATE daily_games SET deadline=? WHERE day=? AND player=? AND round=? AND round<7 AND deadline=0',now+25000,day,uid,body.round).run()
  row=await read()
 }
 let message,suggestion
 if(row?.deadline&&(row.deadline<=now||(body.action==='answer'&&body.day===day&&body.round===row.round))){
  let result=row.deadline<=now?['Time’s up',0]:body.skip?['Skipped',0]:grade(deck[row.round],String(body.text||'').slice(0,90))
  if(Array.isArray(result)){
   const answers=[...JSON.parse(row.answers),result],last=answers.length===7
   await sql('UPDATE daily_games SET answers=?, round=round+1, deadline=0, score=?, finished=? WHERE day=? AND player=? AND round=? AND deadline=?',JSON.stringify(answers),last?answers.reduce((s,r)=>s+r[1],0):null,last?now:null,day,uid,row.round,row.deadline).run()
   row=await read()
  }else({message,suggestion}=result)
 }
 let previous=[]
 if(row?.round===7)previous=(await sql('SELECT score,count(*) AS n FROM daily_games WHERE day=? AND finished < ? GROUP BY score',day,row.finished).all()).results
 const question=row?.deadline?deck[row.round]:null
 return Response.json({day,now:Date.now(),results:JSON.parse(row?.answers||'[]'),deadline:row?.deadline||0,question:question&&[question[0],question[2],question[3]],previous,message,suggestion},{headers:{'cache-control':'no-store'}})
}}
