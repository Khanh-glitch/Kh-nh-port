import {readdirSync,lstatSync} from 'node:fs'
import {join,relative} from 'node:path'

// Restrict unused capabilities, not reading, links, downloads, pointer lock,
// autoplay, fullscreen, workers or the external project/video embeds.
// Deliberately no COEP/CORP, frame-ancestors or blanket resource allowlist:
// those would break remote games, provider players or the Arena preview.
export const publicSecurityHeaders = {
 'X-Content-Type-Options':'nosniff',
 'Referrer-Policy':'strict-origin-when-cross-origin',
 'Content-Security-Policy':"base-uri 'self'; object-src 'none'; form-action 'self'; script-src-attr 'none'",
 'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=()',
}

export function privatePublishPath(path) {
 const parts=path.replaceAll('\\','/').split('/')
 return parts.some(p=>['.git','.svn','.ssh','.npmrc','.netrc','.pypirc','.git-credentials','node_modules'].includes(p) || /^\.env(?:\.|$)/i.test(p)) ||
  /(?:\.map|\.(?:tsx?|jsx|pem|key|p12|pfx))$/i.test(path) ||
  /(?:^|\/)(?:id_rsa|id_ed25519|credentials\.json|service-account[^/]*\.json)$/i.test(path)
}

// Fail closed rather than silently publishing an accidental secret/source map
// from source/public or another newly copied asset directory. Public JS, JSON
// READMEs, artwork, PDF/CV, license notices and all navigation remain available.
export function assertPublicArtifact(root) {
 const visit=dir=>{
  for(const name of readdirSync(dir)){
   const path=join(dir,name),rel=relative(root,path)
   if(privatePublishPath(rel))throw Error('Private/debug file in public artifact: '+rel)
   const stat=lstatSync(path)
   if(stat.isSymbolicLink())throw Error('Symlink in public artifact: '+rel)
   if(stat.isDirectory())visit(path)
  }
 }
 visit(root)
}
