// node assets-src/tools/check-c33.mjs 단계 갤러리에서_캡처한_임시그림.json
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { PNG } from 'pngjs';
import { ASSETS } from '../../src/game/assets.ts';
import { canvas, label } from '../../scripts/build-assets.mjs';

const read = path => JSON.parse(readFileSync(path, 'utf8'));
const stage = Number(process.argv[2]), old = read(process.argv[3]);
const manifest = read('public/assets/manifest.json'), atlas = read('public/assets/atlas.json');
const start = ASSETS.findIndex(s => s.key === 'icon-item-echo-crystal');
const groups = [[],[0,8],[8,18],[23,29],[31,35],[18,23,29,31]];
const indices = groups[stage];
const specs = ASSETS.slice(start).filter((_, i) => i >= indices[0] && i < indices[1] || i >= indices[2] && i < indices[3]);
const png = key => PNG.sync.read(readFileSync('public/assets/' + manifest.assets.find(a => a.key === key).file));
const dark = [35,42,60], cream = [255,244,214];
const hero = png('char-player'), tile = png('tile-grass');
const sheet = canvas(1440, 80 + 108 * (specs.length + 1), dark);
const draw = (src, x, y, width, height = width, f = 0, count = 1) => {
  const sw = src.width / count;
  for (let v = 0; v < height; v++) for (let u = 0; u < width; u++) {
    const off = 4 * (Math.floor(v * src.height / height) * src.width + sw*f + Math.floor(u * sw / width));
    if (src.data[off+3]) sheet.data.set(src.data.subarray(off,off+4), 4*((y+v)*sheet.width+x+u));
  }
};
assert(Math.max(atlas.meta.size.w, atlas.meta.size.h) <= 4096);
function overlay(src, x, y) {
  for (let f = 0; f < 10; f++) {
    draw(hero, x + 68*f, y, 64, 96, f, 10);
    draw(src, x + 68*f, y, 64, 96, f, 10);
  }
}
function prop(src, x, y, w, h, count = 1) {
  draw(tile,x+20,y+61,84,42);
  draw(src,x+62-w/2,y+84-h,w,h,0,count);
}
for (const [side,title] of ['BEFORE','AFTER'].entries()) {
  const x = 12 + side*720;
  label(sheet,title,x,8,cream);
  for (const [i,s] of specs.entries()) {
    const y = 40 + i*108;
    const src = side ? png(s.key) : PNG.sync.read(Buffer.from(old[s.key][2], 'base64'));
    if (side) {
      assert.equal(manifest.assets.find(a => a.key === s.key).density, 2);
      const frame = atlas.frames[s.key].frame;
      assert.deepEqual([src.width,src.height,frame.w,frame.h], [2*s.w*s.frames,2*s.h,2*s.w*s.frames,2*s.h]);
      for(let p = 3; p < src.data.length; p+=4) assert([0,255].includes(src.data[p]));
    }
    if (s.kind === 'overlay') {
      overlay(src,x,y);
      label(sheet,s.key.toUpperCase(),x,y+96,cream,1);
    } else {
      label(sheet,s.key.toUpperCase(),x,y+35,cream,1);
      if (s.kind === 'icon') {
        draw(canvas(160,78,cream),x+465,y,160,78);
        for (const shift of [260,480]) {
          draw(src,x+shift,y+15,48);
          draw(src,x+shift+88,y+27,24);
        }
      } else {
        prop(src,x+200,y,s.w*2,s.h*2);
        for (const [j,key] of ['prop-fountain','prop-crystal','prop-banner'].entries()) {
          const spec = ASSETS.find(a => a.key === key);
          prop(png(key),x+325+120*j,y,spec.w*2,spec.h*2,spec.frames);
        }
      }
    }
  }
  const y = 40 + specs.length*108;
  if(stage === 1) ['icon-item-vine',...specs.map(s=>s.key)].forEach((key,i)=>draw(side || !i ? png(key) : PNG.sync.read(Buffer.from(old[key][2],'base64')),x+i*75,y,48));
  if(stage === 3 || stage === 5) {
    overlay(png('equip-hat-ranger'),x,y);
    label(sheet,'RANGER',x,y+96,cream,1);
  }
}
mkdirSync('assets-preview',{recursive:true});
writeFileSync('assets-preview/compare-33-'+stage+'.png',PNG.sync.write(sheet));
console.log(specs.length,atlas.meta.size);
