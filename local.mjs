import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import worker from './dist/server/index.js'

const sqlite=new DatabaseSync('local.sqlite')
const DB={prepare(sql){
  const statement=sqlite.prepare(sql)
  return {
    run:()=>statement.run(),
    bind(...args){return {
      run:()=>statement.run(...args),
      first:()=>statement.get(...args),
      all:()=>({results:statement.all(...args)})
    }}
  }
}}
const port=Number(process.env.PORT||3000)
const url='http://127.0.0.1:'+port
createServer(async(req,res)=>{
  try {
    let body=''
    for await(const chunk of req)body+=chunk
    const request=new Request(url+req.url,{method:req.method,body:body||undefined,
      headers:{'oai-authenticated-user-id':process.env.LOCAL_PLAYER||'demo'}})
    const response=await worker.fetch(request,{DB})
    res.writeHead(response.status,Object.fromEntries(response.headers))
    res.end(await response.text())
  } catch(error){
    console.error(error)
    res.writeHead(500)
    res.end()
  }
}).listen(port,'127.0.0.1',()=>console.log('Play Kickognito at '+url))
