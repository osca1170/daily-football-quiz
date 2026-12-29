import {DatabaseSync} from 'node:sqlite'
import {readFileSync,existsSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
import worker from './dist/server/index.js'
const db=new DatabaseSync(':memory:')
const DB={prepare(sql){
 const stmt=db.prepare(sql)
 return {run(){stmt.run()},bind(...args){return {run:()=>stmt.run(...args),first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)})}}}
}}
let clock=Date.parse('2026-12-27T16:00Z');Date.now=()=>clock
const day=()=>new Date(clock).toISOString().slice(0,10)
const call=async(user,action,round,text='',skip=false)=>await (await worker.fetch(new Request('https://cult/daily',{method:'POST',headers:{'oai-authenticated-user-id':user},body:JSON.stringify({day:day(),action,round,text,skip})}),{DB})).json()
const pools=JSON.parse(readFileSync(existsSync('worker/questions.json')?'worker/questions.json':'worker/sample.json'))
const {schedule,grade}=runInNewContext(readFileSync('./worker/api.js','utf8').split('export default')[0]+';({schedule,grade})',{pools})
const days=new Set(),last=new Map()
for(let d=0;d<Math.min(...pools.map(p=>p.length));d++){
 const quiz=schedule(new Date(clock+d*86400000).toISOString().slice(0,10))
 const id=quiz.map(a=>a[0]).sort().join(';')
 assert(!days.has(id));days.add(id)
 for(let [question,_,period] of quiz){const q=question+period;assert(d-(last.get(q)??-500)>=2);last.set(q,d)}
}
console.log('Unique sets',days.size,'questions',last.size)
for(let q of pools.flat()){
 for(let row of q[1].split('|')){
  let name=row.split(':')[0]
  const r=grade(q,name)
  assert.equal(r[0],name,name)
 }
}
let deck=schedule(day())
for(let round=0;round<7;round++){
 const [a,b]=await Promise.all([call('one','start',round),call('one','start',round)])
 assert.equal(a.deadline,b.deadline);assert.equal(a.question[0],deck[round][0])
 clock+=5000
 assert.equal((await call('one','status')).deadline,a.deadline)
 let name=deck[round][1].split('|')[0].split(':')[0]
 if(!round)clock+=21000
 const res=await Promise.all([call('one','answer',round,name),call('one','answer',round,name)])
 for(let x of res){assert.equal(x.results.length,round+1);assert.equal(x.results[round][1],round?10:0)}
}
assert.equal((await call('one','start',0)).results.length,7)
assert.equal((await call('one','status')).question,null)
clock+=100
for(let i=0;i<7;i++){await call('two','start',i);await call('two','answer',i,'',true)}
assert.equal((await call('two','status')).previous[0].score,60)
clock+=86400000
assert.equal((await call('one','status')).results.length,0)
console.log('server tests OK')
const nodes={},q=k=>nodes[k]??={style:{},querySelectorAll(){return []},focus(){},classList:{add(){},remove(){}}}
const context={URLSearchParams,matchMedia:()=>({matches:true}),performance,document:{querySelector:q},console,Date,localStorage:{},setInterval(){},clearInterval(){},AbortSignal,fetch:async(url,opts)=>worker.fetch(new Request('https://test/daily',{...opts,headers:{'oai-authenticated-user-id':'client'}}),{DB})}
runInNewContext(readFileSync('worker/game.html','utf8').split('<script>')[1].split('</script>')[0],context)
const wait=()=>new Promise(r=>setTimeout(r,15))
await wait()
console.log(q('.game').innerHTML.slice(-120))
for(let i=0;i<7;i++){
 q('.go').onclick();await wait()
 assert(q('.game').innerHTML.includes('SUBMIT ANSWER'),q('.game').innerHTML)
 q('#skip').onclick();await wait()
 assert(q('.game').innerHTML.includes('id="sky"'),q('.game').innerHTML)
}
q('.go').onclick();await wait()
assert(q('.game').innerHTML.includes('Full time'))
console.log(q('#reset').textContent)

const guest=crypto.randomUUID()
const visit=async(id,action='status',round=0)=>await (await worker.fetch(new Request('https://test/daily',{method:'POST',body:JSON.stringify({guest:id,day:day(),round,action,skip:true})}),{DB})).json()
assert.equal((await visit(guest)).results.length,0)
for(let i=0;i<7;i++){
 const start=await visit(guest,'start',i)
 assert.equal((await visit(guest)).deadline,start.deadline)
 assert.equal((await visit(guest,'answer',i)).results.length,i+1)
}
assert.equal((await visit(guest,'start')).question,null)
assert.equal((await visit(crypto.randomUUID())).results.length,0)
console.log('Guest run and replay checks passed')
