import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inspectRaster} from '../src/image-upload.js';
const png=Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64'));
test('accept real PNG, JPEG and WebP and extract bounded dimensions',()=>{
  assert.deepEqual(inspectRaster(png),{ext:'png',type:'image/png',width:1,height:1});
  for(const [path,ext] of [['portal/public/og-cover.jpg','jpg'],['portal/public/reference/hero-mobile-v3.webp','webp']]){
    const result=inspectRaster(new Uint8Array(readFileSync(new URL('../../'+path,import.meta.url))));assert.equal(result.ext,ext);assert.ok(result.width>0&&result.height>0);
  }
});
test('reject spoofed, truncated, animated and oversized containers without decoding pixels',()=>{
  for(const bytes of [new TextEncoder().encode('<svg onload="alert(1)"/>'),png.slice(0,28),Uint8Array.from([255,216,255])])assert.equal(inspectRaster(bytes),null);
  const large=png.slice();new DataView(large.buffer).setUint32(16,100000);assert.equal(inspectRaster(large),null);
  const webp=new Uint8Array(readFileSync(new URL('../public/reference/hero-mobile-v3.webp',import.meta.url)));
  assert.equal(inspectRaster(webp.slice(0,-1)),null);
  const animated=png.slice();animated.set(new TextEncoder().encode('acTL'),37);assert.equal(inspectRaster(animated),null);
});
