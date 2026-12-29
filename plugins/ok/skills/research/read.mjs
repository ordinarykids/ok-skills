import {unzipSync,strFromU8} from 'fflate'
import {readFileSync} from 'node:fs'
import {resolve,extname} from 'node:path'
import {execFileSync} from 'node:child_process'
const file=process.argv[2]
if(!file)throw Error('Use read.mjs file.pptx|docx|pdf|txt|md')
const kind=extname(file).toLowerCase()
if(kind==='.pdf'){
 const pages=execFileSync('pdftotext',['-layout',resolve(file),'-'],{encoding:'utf8',maxBuffer:64*1024*1024}).split('\f')
 if(!pages.at(-1).trim())pages.pop()
 pages.forEach((p,i)=>console.log('## Page '+(i+1)+'\n'+(p.trim()||'[Inspect scan visually]')))
}else if(['.txt','.md'].includes(kind))process.stdout.write(readFileSync(file))
else if(['.pptx','.docx'].includes(kind)){
 const deck=kind==='.pptx'
 const filter=deck?/^ppt\/(slides\/slide\d+|notesSlides\/notesSlide\d+|slides\/_rels\/slide\d+\.xml\.rels|presentation|_rels\/presentation\.xml\.rels)(?:\.xml)?$/:/^word\/(document|footnotes|endnotes)\.xml$/
 let total=0
 const zip=unzipSync(readFileSync(file),{filter(f){
  if(!filter.test(f.name))return false
  if((total+=f.originalSize)>64000000)throw Error('XML too large to inspect safely')
  return true
 }})
 const xml=path=>zip[path]?strFromU8(zip[path]):''
 const decode=s=>s.replace(/&#(x[0-9a-f]+|\d+);/gi,(_,n)=>String.fromCodePoint(n.startsWith('x')?parseInt(n.slice(1),16):Number(n))).replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&')
 const paragraphs=path=>[...xml(path).replace(/<p:sp\b[\s\S]*?<\/p:sp>/g,shape=>path.includes('notesSlides/')&&/<p:ph\b[^>]*type="sldNum"/.test(shape)?'':shape).matchAll(/<(a|w):p\b[^>]*>([\s\S]*?)<\/\1:p>/g)].map(m=>[...m[2].matchAll(/<(?:a|w):t\b[^>]*>([\s\S]*?)<\/(?:a|w):t>/g)].map(x=>decode(x[1])).join('')).filter(s=>s.trim())
 if(deck){
  const links=Object.fromEntries([...xml('ppt/_rels/presentation.xml.rels').matchAll(/<Relationship\b[^>]+>/g)].map(([s])=>[s.match(/\bId="([^"]+)"/)?.[1],s.match(/slides\/slide(\d+)\.xml/)?.[1]]))
  let order=[...xml('ppt/presentation.xml').matchAll(/<p:sldId\b[^>]*r:id="([^"]+)"/g)].map(m=>links[m[1]])
  if(!order.length)order=Object.keys(zip).flatMap(k=>k.match(/^ppt\/slides\/slide(\d+)\.xml$/)?.slice(1)??[]).sort((a,b)=>a-b)
  if(!order.length||order.includes(undefined))throw Error('Could not determine slide order')
  order.forEach((id,i)=>{
   const notes=xml('ppt/slides/_rels/slide'+id+'.xml.rels').match(/notesSlides\/notesSlide(\d+)\.xml/)?.[1]
   const body=paragraphs('ppt/slides/slide'+id+'.xml')
   console.log('## Slide '+(i+1)+'\n'+(body.join('\n')||'[Inspect graphics visually]'))
   if(notes)console.log('Notes — '+paragraphs('ppt/notesSlides/notesSlide'+notes+'.xml').join(' '))
  })
 }else for(const name of ['document','footnotes','endnotes'])paragraphs('word/'+name+'.xml').forEach((p,i)=>console.log('['+name+' '+(i+1)+'] '+p))
}else throw Error('Export legacy documents to DOCX or PPTX first')
