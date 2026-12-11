import {createHash} from 'node:crypto';
// Pure structural translation: only prose, alt text and titles may change.
// Unknown/new prose is an error, never a silent English or stale-VI fallback.
export function translateReadme(doc,dictionary){
 if(dictionary.language!=='vi'||dictionary.sourceSha256!==doc.sha256)throw Error('Vietnamese translation is out of date for '+doc.source);
 const translations=dictionary.translations,keep=new Set(dictionary.preserve),used=new Set();
 const translate=value=>{
  if(!value?.trim()||!/[\p{L}]/u.test(value))return value;
  used.add(value);
  if(Object.hasOwn(translations,value))return translations[value];
  if(keep.has(value))return value;
  throw Error('Untranslated current README text: '+value.slice(0,180));
 };
 const visit=(node,code=false)=>{
  if(typeof node==='string')return code?node:translate(node);
  const held=code||['pre','code','kbd'].includes(node.t);
  return {...node,...(node.alt?{alt:translate(node.alt)}:{}),...(node.title?{title:translate(node.title)}:{}),children:(node.children||[]).map(n=>visit(n,held))};
 };
 const tree=doc.tree.map(n=>visit(n));
 for(const source of [...Object.keys(translations),...keep])if(!used.has(source))throw Error('Stale translation entry: '+source.slice(0,120));
 return {...doc,language:'vi',sourceLanguage:'en',translationSha256:createHash('sha256').update(JSON.stringify(dictionary)).digest('hex'),tree};
}
