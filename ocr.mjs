import {mkdirSync,copyFileSync,readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
const dir='public/ocr/';
mkdirSync(dir,{recursive:true});
for(const [name,file] of Object.entries({
 'tesseract.min.js':'tesseract.js/dist/tesseract.min.js',
 'worker.min.js':'tesseract.js/dist/worker.min.js',
 'core.js':'tesseract.js-core/tesseract-core-lstm.wasm.js',
 'jsQR.js':'jsqr/dist/jsQR.js',
 'LICENSE-core':'tesseract.js-core/LICENSE',
 'LICENSE-tesseract':'tesseract.js/LICENSE.md',
 'LICENSE-qr.txt':'jsqr/LICENSE'
}))copyFileSync('node_modules/'+file,dir+name);
writeFileSync(dir+'eng.traineddata',gunzipSync(readFileSync('node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz')));
