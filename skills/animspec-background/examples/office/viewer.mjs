// Bundle only these trusted project files for a self-contained, offline preview.
import {readFileSync,writeFileSync} from 'node:fs';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const source=['../../scripts/staging.mjs','../../scripts/layers.mjs','shot.mjs','art.mjs','office.mjs']
  .map(file=>read(file).replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n');
const setup='const layers='+read('set.json')+',sunrise='+read('dawn.json')+';\n';
const html=read('viewer.template.html').replace('/*SOURCE*/',()=> (setup+source).replace(/<\/script/gi,'<\\/script'));
writeFileSync(process.argv[2]||'Office-background.html',html);
