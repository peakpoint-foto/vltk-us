// Structural checks and allocation bounds, not a pixel decoder.
// PNG: w3.org/TR/png/ ; WebP: RFC 9649. Only static raster uploads are accepted.
const MAX_SIDE=4096,MAX_PIXELS=16000000;
const text=(b,start,n)=>String.fromCharCode(...b.subarray(start,start+n));
export async function readImageForm(request) {
  const limit=9*1024*1024;
  const tooLarge=()=>Object.assign(new Error('Yêu cầu tải ảnh tối đa 9 MB'),{status:413});
  if(Number(request.headers.get('Content-Length'))>limit)throw tooLarge();
  if(!request.body)throw Object.assign(new Error('Thiếu nội dung tải ảnh'),{status:400});
  const reader=request.body.getReader(),chunks=[];let size=0;
  try {
    while(true){
      const {done,value}=await reader.read();if(done)break;
      size+=value.byteLength;
      if(size>limit){await reader.cancel().catch(()=>{});throw tooLarge();}
      chunks.push(value);
    }
  } finally {reader.releaseLock();}
  const bytes=new Uint8Array(size);let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  try {return await new Response(bytes,{headers:{'Content-Type':request.headers.get('Content-Type')||''}}).formData();}
  catch {throw Object.assign(new Error('Dữ liệu tải ảnh chưa hợp lệ'),{status:400});}
}
export function inspectRaster(bytes) {
  if(!(bytes instanceof Uint8Array)||bytes.length<12||bytes.length>8*1024*1024)return null;
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let result=null;
  if(text(bytes,0,8)==='\x89PNG\r\n\x1a\n'){
    let offset=8,width=0,height=0,data=false,end=false,chunks=0;
    while(offset+12<=bytes.length&&++chunks<=4096){
      const length=view.getUint32(offset),kind=text(bytes,offset+4,4);
      if(length>bytes.length-offset-12||kind==='acTL')return null;
      if(offset===8){
        if(kind!=='IHDR'||length!==13)return null;
        width=view.getUint32(offset+8);height=view.getUint32(offset+12);
        const depths={0:[1,2,4,8,16],2:[8,16],3:[1,2,4,8],4:[8,16],6:[8,16]};
        if(!depths[bytes[offset+17]]?.includes(bytes[offset+16]))return null;
        if(bytes[offset+18]!==0||bytes[offset+19]!==0||bytes[offset+20]>1)return null;
      } else if(kind==='IHDR')return null;
      if(kind==='IDAT'&&length>0)data=true;
      offset+=length+12;
      if(kind==='IEND'){if(length!==0||offset!==bytes.length)return null;end=true;break;}
    }
    if(data&&end)result={ext:'png',type:'image/png',width,height};
  } else if(bytes[0]===255&&bytes[1]===216&&bytes.at(-2)===255&&bytes.at(-1)===217){
    let offset=2,width=0,height=0,scanned=false;
    while(offset+4<=bytes.length){
      if(bytes[offset++]!==255)return null;
      while(bytes[offset]===255)offset++;
      const marker=bytes[offset++];
      if(offset+2>bytes.length)return null;
      const length=view.getUint16(offset);
      if(length<2||offset+length>bytes.length)return null;
      if(marker===0xc0||marker===0xc2){if(length<8||bytes[offset+2]!==8)return null;height=view.getUint16(offset+3);width=view.getUint16(offset+5);}
      if(marker===0xda){if(length<6||offset+length>=bytes.length-2)return null;scanned=true;break;}
      offset+=length;
    }
    if(scanned&&width&&height)result={ext:'jpg',type:'image/jpeg',width,height};
  } else if(text(bytes,0,4)==='RIFF'&&text(bytes,8,4)==='WEBP'&&view.getUint32(4,true)===bytes.length-8){
    let offset=12,width=0,height=0,canvas=null,frames=0,chunks=0;
    while(offset+8<=bytes.length){
      if(++chunks>4096)return null;
      const kind=text(bytes,offset,4),length=view.getUint32(offset+4,true),data=offset+8;
      if(length>bytes.length-data||kind==='ANIM'||kind==='ANMF')return null;
      if(kind==='VP8X'){
        if(canvas||offset!==12||length!==10||(bytes[data]&2))return null;
        canvas=[1+bytes[data+4]+(bytes[data+5]<<8)+(bytes[data+6]<<16),1+bytes[data+7]+(bytes[data+8]<<8)+(bytes[data+9]<<16)];
      }
      if(kind==='VP8 '){
        if(length<10||(bytes[data]&1)||text(bytes,data+3,3)!=='\x9d\x01\x2a')return null;
        width=view.getUint16(data+6,true)&0x3fff;height=view.getUint16(data+8,true)&0x3fff;frames++;
      }
      if(kind==='VP8L'){
        if(length<5||bytes[data]!==0x2f)return null;
        const bits=view.getUint32(data+1,true);if(bits>>>29)return null;
        width=1+(bits&0x3fff);height=1+((bits>>>14)&0x3fff);frames++;
      }
      offset=data+length+(length&1);
    }
    if(offset!==bytes.length||frames!==1||canvas&&(canvas[0]!==width||canvas[1]!==height))return null;
    result={ext:'webp',type:'image/webp',width,height};
  }
  return result&&result.width>0&&result.height>0&&result.width<=MAX_SIDE&&result.height<=MAX_SIDE&&result.width*result.height<=MAX_PIXELS?result:null;
}
