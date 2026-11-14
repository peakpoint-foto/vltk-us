import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {trainingMapGuide} from '../src/game/training-guide.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
export function sourceTrainingGuide(){return{_nguon:'assets/web/map/map.json + assets/data/maplist.json autoLevel/sourceLevelRange; training-guide.js (same levels as Xa phu)',ds:trainingMapGuide(read('assets/web/map/map.json').zones,read('assets/data/maplist.json'))};}
const file=path.join(root,'assets/data/map-luyen-cap.json'),encoded=JSON.stringify(sourceTrainingGuide());
if(process.argv.includes('--sinh')){fs.writeFileSync(file,encoded);console.log('Published '+sourceTrainingGuide().ds.length+' unique training maps with aligned source levels');}
else if(process.argv.includes('--kiem')){if(fs.readFileSync(file,'utf8')!==encoded)throw Error('Published training guide differs');console.log('Training guide matches source levels and complete directly accessible map list');}
