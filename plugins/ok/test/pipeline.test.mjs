import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {zipSync,strToU8} from 'fflate'
const run=(file,...args)=>execFileSync(process.execPath,['skills/'+file+'.mjs',...args],{encoding:'utf8',timeout:60000})
function scratch(t){
 const dir=mkdtempSync(join(tmpdir(),'ok-qa-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 return dir
}
test('Word joins runs and decodes entities',t=>{
 const doc=join(scratch(t),'excerpt.docx')
 writeFileSync(doc,zipSync({'word/document.xml':strToU8('<w:p><w:r><w:t>One &amp; </w:t></w:r><w:r><w:t>two</w:t></w:r></w:p>')}))
 assert.equal(run('research/read',doc).trim(),'[document 1] One & two')
})
test('film exports exact frame count and dimensions',t=>{
 const dir=scratch(t),out=join(dir,'clip.mp4')
 run('sizzle/render','skills/design/examples/tide-study.html',out,'--seconds','0.3','--size','480x270')
 const [s]=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',out])).streams
 assert.deepEqual([s.codec_name,s.width,s.height,s.nb_frames],['h264',480,270,'9'])
})
