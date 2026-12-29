// Generates GitHub-native views and an offline copy. No network or external packages.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import path from 'node:path'

process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const read = name => fs.readFileSync('docs/'+name,'utf8')
const write = (name,content) => {
  if(process.argv.includes('--check')) assert.equal(fs.readFileSync(name,'utf8'),content,'Regenerate '+name+' with node build.mjs')
  else fs.writeFileSync(name,content)
}
const raw=read('catalog.js').trim()
assert(raw.startsWith('const catalog = ') && raw.endsWith(';'))
const data=JSON.parse(raw.slice(16,-1))
const {files,groups,cc}=data
const ids=new Set(), digests=new Set(), previews=new Set()
const web=s=>{const u=new URL(s);assert(u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!/[\s()<>]/.test(s));return s}
assert.equal(cc,'https://creativecommons.org/licenses/by-nc-sa/4.0/')
for(const r of files){
  assert.deepEqual(Object.keys(r).sort(),'cat credit h id links policy sha tags title w'.split(' '))
  assert(/^[A-Z]-\d{2,3}$/.test(r.id)&&!ids.has(r.id),r.id)
  ids.add(r.id)
  assert(/^[0-9a-f]{64}$/.test(r.sha)&&!digests.has(r.sha),r.id)
  digests.add(r.sha)
  assert(Number.isInteger(r.cat)&&groups[r.cat]&&Number.isInteger(r.w)&&r.w>0&&Number.isInteger(r.h)&&r.h>0)
  assert(r.title && r.credit && r.links.length>0)
  for(const [name,url] of r.links){assert(name);web(url)}
  if(r.policy){
    web(r.policy)
    const name=r.id+'.jpg'
    previews.add(name)
    const bytes=fs.readFileSync('docs/previews/'+name)
    assert.equal(bytes.readUInt16BE(0),0xffd8)
    assert(bytes.length<350000)
  }
}
assert.deepEqual(new Set(fs.readdirSync('docs/previews')),previews)
assert(!/file:|[a-z]:[\\/]Users|data:image|<script|https?:\/\/localhost/i.test(raw))
const md=s=>s.replaceAll('|','&#124;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const refs=r=>r.links.map(([name,url])=>'['+md(name)+']('+url+')').join(' · ')
const notice='公开预览均为等比缩小、合成白底并转码的 JPEG，保留原画幅，沿用 [CC BY-NC-SA 4.0]('+cc+')。使用前请核对[署名和许可说明](NOTICE.md)。'
function render(gallery){
  let out=gallery?'# 看图索引\n\n'+previews.size+' 张公开预览。另有 '+(files.length-previews.size)+' 张只列在[出处导航](SOURCES.md)。':'# 出处导航\n\n'+files.length+' 条资料，包含三视图、综合设定及六视图。也可以打开[看图索引](GALLERY.md)。'
  out+='\n\n'+notice+'\n\n署名栏可能列出收录方。多图原帖可按作品名定位。\n'
  for(const [i,g] of groups.entries()){
    const rows=files.filter(r=>r.cat===i&&(!gallery||r.policy))
    if(!rows.length)continue
    out+='\n## '+g+' · '+rows.length+'\n\n'
    out+=gallery?'| 预览 | 作品与出处 |\n|---|---|\n':'| 编号 | 作品 | 画布 | 署名或收录方 | 来源 | 使用条件 |\n|---|---|---|---|---|---|\n'
    for(const r of rows){
      const cond=r.policy?'[许可说明]('+r.policy+')':'见出处'
      const px=r.w+' × '+r.h
      if(gallery)out+='| <img src="docs/previews/'+r.id+'.jpg" width="320" alt="'+r.id+'"> | **'+r.id+' · '+md(r.title)+'**<br>'+px+'<br>'+md(r.credit)+'<br>'+refs(r)+' · '+cond+' |\n'
      else out+='| '+[r.id,md(r.title),px,md(r.credit),refs(r),cond].join(' | ')+' |\n'
    }
  }
  return out
}
write('GALLERY.md',render(true))
write('SOURCES.md',render(false))
if(!process.argv.includes('--check')){
  for(const r of files)if(r.policy)r.thumb='data:image/jpeg;base64,'+fs.readFileSync('docs/previews/'+r.id+'.jpg','base64')
  const page=read('index.html')
    .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
    .replace('<script src="catalog.js"></script>',()=>'<script>const catalog = '+JSON.stringify(data).replaceAll('<','\\u003c')+';</script>')
    .replace('<script src="app.js"></script>',()=>'<script>'+read('app.js')+'</script>')
  assert(!page.includes('<script src='))
  fs.mkdirSync('dist',{recursive:true})
  fs.writeFileSync(path.join('dist','AI-Girls-Index.html'),page)
}
console.log(files.length+' entries / '+previews.size+' previews / '+digests.size+' unique source files')
