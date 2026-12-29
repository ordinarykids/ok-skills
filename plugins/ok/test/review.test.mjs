import test from 'node:test'
import assert from 'node:assert/strict'
import {bundle} from '../system/tools/bundle.mjs'
import {loadLook,validateLook} from '../system/lib/look.mjs'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
test('compact references and inline module dependencies',()=>{
 for(const html of ['<img srcset="a.png 1x,https://example.org/x 2x">','<style>@import"https://example.org/x";</style>','<script type="module">import "./missing.js"</script>'])
 assert.match(bundle(html,'.').problems.join(),/example.org|missing.js/)
})
test('primary text stays visible on hover',()=>{
 const look=loadLook('paper')
 look.color.backgroundSecondary=look.color.contentPrimary
 assert.ok(validateLook(look).some(p=>p.includes('contentPrimary on backgroundSecondary')))
})
test('board has usable swatches before scripts',()=>{
 const dir=mkdtempSync(tmpdir()+'/swatches-')
 execFileSync(process.execPath,['system/tools/new.mjs','board',dir,'--look','ink'])
 assert.match(readFileSync(dir+'/index.html','utf8'),/data-value="--ok-background-primary">#181816/)
})
test('theme values cannot terminate embedded styles',()=>{
 const look=loadLook('paper')
 look.type.family='Arial</style>'
 look.shape.hairline='1px; color:red'
 assert.ok(validateLook(look).length>=2)
})
