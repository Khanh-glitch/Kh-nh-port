// The deployed HX-9 has its own authored JS modules. Do not overwrite it with
// source/immersive (the legacy cockpit) when synchronizing the island.
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
const root=new URL('../',import.meta.url)
const rootHtml=readFileSync(new URL('index.html',root),'utf8')
const vendorBlock=/<script id="orbita-vendor-map" type="application\/json">([\s\S]*?)<\/script>/.exec(rootHtml)
if(!vendorBlock)throw Error('index.html orbita-vendor-map missing; run scripts/build-vendor.mjs')
const vendorMap=JSON.parse(vendorBlock[1])
const path=new URL('assets/immersive/index.html',root)
let html=readFileSync(path,'utf8')
const pattern=/<script type="importmap">([\s\S]*?)<\/script>/
if(!pattern.test(html))throw Error('HX-9 import map missing')
html=html.replace(pattern,(_,json)=>{
  const map=JSON.parse(json)
  for(const spec of Object.keys(map.imports)){
    if(spec.startsWith('ship/'))continue
    if(!vendorMap[spec])throw Error('HX-9 third-party specifier missing from vendor map: '+spec)
    map.imports[spec]=vendorMap[spec].replace(/^\.\//,'../../')
  }
  for(const [id,file] of [['ship/App','App'],['ship/components/SpaceScene','SpaceScene'],['ship/portfolioData','portfolioData']]){
    if(!map.imports[id])throw Error('Missing original HX-9 module '+id)
    map.imports[id]='data:text/javascript;base64,'+readFileSync(new URL('assets/immersive/src/'+file+'.js',root)).toString('base64')
  }
  map.imports['ship/voice']='./src/voice.js'
  map.imports['ship/cabinInstruments']='./src/cabin-instruments.js?v='+createHash('sha256').update(readFileSync(new URL('assets/immersive/src/cabin-instruments.js',root))).digest('hex').slice(0,12)
  map.imports['ship/prepareModel']='data:text/javascript;base64,'+readFileSync(new URL('assets/immersive/src/prepareModel.js',root)).toString('base64')
  map.imports['ship/displays']='data:text/javascript;base64,'+readFileSync(new URL('assets/immersive/src/displays.js',root)).toString('base64')
  delete map.imports['ship/Brief']
  // The live exhibition imports sibling ES modules; a data URL has no relative base.
  map.imports['ship/exhibition']='./src/exhibition.js?deck=1210-'+createHash('sha256').update(readFileSync(new URL('assets/immersive/src/exhibition.js',root))).digest('hex').slice(0,12)
  map.imports['ship/spatialText']='./src/hx9-text.js'
  map.imports['ship/lite-portfolio']='./src/lite-portfolio.js?v='+createHash('sha256').update(readFileSync(new URL('assets/immersive/src/lite-portfolio.js',root))).digest('hex').slice(0,12)
  delete map.imports['ship/spatialScreens']
  map.imports['ship/readingView']='data:text/javascript;base64,'+readFileSync(new URL('assets/immersive/src/readingView.js',root)).toString('base64')
  map.imports['ship/optics']='data:text/javascript;base64,'+readFileSync(new URL('assets/immersive/src/optics.js',root)).toString('base64')
  // A new module rather than a rewritten one: the exit gesture lives in its own
  // file so it can be tested in Node, and the cockpit loads it like any other.
  map.imports['ship/exitRules']='data:text/javascript;base64,'+readFileSync(new URL('assets/immersive/src/exitRules.js',root)).toString('base64')
  const content=JSON.parse(readFileSync(new URL('assets/immersive/portfolio/cockpit_content.json',root),'utf8'))
  if(content.works.length!==20 || content.sections.length!==6)throw Error('Incomplete cockpit content')
  map.imports['ship/content']='./src/cockpit-public-content.js'
  return '<script type="importmap">'+JSON.stringify(map)+'</script>'
})
const cssVersion=createHash('sha256').update(readFileSync(new URL('assets/immersive/src/cockpit.css',root))).digest('hex').slice(0,12)
const stylesheet='<link rel="stylesheet" href="src/cockpit.css?v='+cssVersion+'">'
if(html.includes('src/cockpit.css'))html=html.replace(/<link\b[^>]*href="src\/cockpit\.css(?:\?[^"]*)?"[^>]*>/,stylesheet)
else html=html.replace('</head>',stylesheet+'</head>')
writeFileSync(path,html)
console.log('HX9_RUNTIME_SYNCED '+fileURLToPath(path))
