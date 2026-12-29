import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
const file=existsSync('worker/questions.json')?'worker/questions.json':'worker/sample.json'
const pools=JSON.parse(readFileSync(file,'utf8'))
if(pools.length!==7||pools.some(group=>!Array.isArray(group)||!group.length)) throw Error('Provide seven non-empty pools')
const html=readFileSync('worker/game.html','utf8')
const api=readFileSync('worker/api.js','utf8')
mkdirSync('dist/server',{recursive:true})
writeFileSync('dist/server/index.js','const html='+JSON.stringify(html)+';\nconst pools='+JSON.stringify(pools)+';\n'+api)
