// Every slide of a PowerPoint file as a picture, drawn by the Mac's own previewer. That draws only the first slide, so each is put first in a copy of its own.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

export function drawn(file) {
  if (process.platform !== 'darwin') throw new Error('Only a Mac can draw a PowerPoint file by itself. Open it in PowerPoint, Keynote or Google Slides, and go through every slide.');
  const files = unzipSync(readFileSync(file)), main = 'ppt/presentation.xml', xml = files[main] && strFromU8(files[main]), list = xml?.match(/<p:sldIdLst>([\s\S]*?)<\/p:sldIdLst>/)?.[1], ids = list?.match(/<p:sldId\b[^>]*\/>/g);
  if (!ids) throw new Error('There are no slides in ' + file);
  const at = mkdtempSync(join(tmpdir(), 'ok-slides-'));
  try {
    const copies = ids.map((id, i) => { const copy = join(at, `s${i + 1}.pptx`); writeFileSync(copy, zipSync({ ...files, [main]: strToU8(xml.replace(list, () => [id, ...ids.filter((other) => other !== id)].join(''))) }, { level: 0 })); return copy; });
    spawnSync('qlmanage', ['-t', '-s', '1600', '-o', at, ...copies], { timeout: 120000 });
    return copies.map((copy, i) => { if (!existsSync(copy + '.png')) throw new Error(`The previewer could not draw slide ${i + 1}.`); return readFileSync(copy + '.png'); });
  } finally { rmSync(at, { recursive: true, force: true }); }
}
