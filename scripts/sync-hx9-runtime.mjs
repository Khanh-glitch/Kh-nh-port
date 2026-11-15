// The deployed HX-9 has its own authored JS modules. Do not overwrite it with
// source/immersive (the legacy cockpit) when synchronizing the island.
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const root=new URL('../',import.meta.url)
const path=new URL('assets/immersive/index.html',root)
let html=readFileSync(path,'utf8')
const pattern=/<script type="importmap">([\s\S]*?)<\/script>/
if(!pattern.test(html))throw Error('HX-9 import map missing')
html=html.replace(pattern,(_,json)=>{
  const map=JSON.parse(json)
  for(const [id,file] of [['ship/App','App'],['ship/components/SpaceScene','SpaceScene'],['ship/portfolioData','portfolioData']]){
    if(!map.imports[id])throw Error('Missing original HX-9 module '+id)
    map.imports[id]='data:text/javascript;base64,'+readFileSync(new URL('assets/immersive/src/'+file+'.js',root)).toString('base64')
  }
  map.imports['ship/prepareModel']='data:text/javascript;base64,'+readFileSync(new URL('assets/immersive/src/prepareModel.js',root)).toString('base64')
  map.imports['ship/displays']='data:text/javascript;base64,'+readFileSync(new URL('assets/immersive/src/displays.js',root)).toString('base64')
  map.imports['ship/Brief']='data:text/javascript;base64,'+readFileSync(new URL('assets/immersive/src/Brief.js',root)).toString('base64')
  return '<script type="importmap">'+JSON.stringify(map)+'</script>'
})
if(!html.includes('src/cockpit.css'))html=html.replace('</head>','<link rel="stylesheet" href="src/cockpit.css"></head>')
writeFileSync(path,html)
console.log('HX9_RUNTIME_SYNCED '+fileURLToPath(path))
