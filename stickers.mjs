import {deflateSync} from 'node:zlib';

const crcTable = Uint32Array.from({length:256}, (_, value) => {
  let crc = value;
  for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  return crc >>> 0;
});
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type),data]);
  let crc = 0xffffffff;
  for (const byte of body) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
  const size = Buffer.alloc(4);
  const check = Buffer.alloc(4);
  size.writeUInt32BE(data.length);
  check.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([size,body,check]);
}
function inkDrawing(width,height,paint) {
  const scale = 2, w = width * scale, h = height * scale;
  const pixels = Buffer.alloc((w * 4 + 1) * h);
  const dab = (x,y,r) => {
    x *= scale; y *= scale; r *= scale;
    for (let row = Math.max(0,Math.floor(y-r-1)); row < Math.min(h,Math.ceil(y+r+1)); row++) {
      for (let col = Math.max(0,Math.floor(x-r-1)); col < Math.min(w,Math.ceil(x+r+1)); col++) {
        const opacity = Math.round(255 * Math.max(0,Math.min(1,r+.65-Math.hypot(col-x,row-y))));
        if (!opacity) continue;
        const pixel = row*(w*4+1)+1+col*4;
        pixels[pixel] = 22; pixels[pixel+1] = 21; pixels[pixel+2] = 16;
        pixels[pixel+3] = Math.max(pixels[pixel+3],opacity);
      }
    }
  };
  const line = (weight,points) => {
    for (let i=1;i<points.length;i++) {
      const [x0,y0] = points[i-1], [x1,y1] = points[i];
      const count = Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)*2));
      for (let k=0;k<=count;k++) {
        const t=k/count;
        dab(x0+(x1-x0)*t,y0+(y1-y0)*t,weight*(.5+.04*Math.sin(i+t*3)));
      }
    }
  };
  const curve = (weight,...coords) => {
    const points=[];
    let [x,y] = coords[0];
    points.push([x,y]);
    for (const segment of coords.slice(1)) {
      if(segment.length===2){[x,y]=segment;points.push([x,y]);continue;}
      const [cx,cy,nx,ny] = segment;
      for(let k=1;k<=24;k++){
        const t=k/24,u=1-t;
        points.push([u*u*x+2*u*t*cx+t*t*nx,u*u*y+2*u*t*cy+t*t*ny]);
      }
      x=nx;y=ny;
    }
    line(weight,points);
  };
  const oval = (x,y,rx,ry,weight,twist=0) => {
    const points = Array.from({length:65},(_,i)=>{
      const a=i*Math.PI/32, px=rx*Math.cos(a)*(1+.026*Math.sin(a*3)), py=ry*Math.sin(a);
      return [x+px*Math.cos(twist)-py*Math.sin(twist),y+px*Math.sin(twist)+py*Math.cos(twist)];
    });
    line(weight,points);
  };
  paint({curve,oval,dab});
  const header=Buffer.alloc(13);
  header.writeUInt32BE(w);header.writeUInt32BE(h,4);header[8]=8;header[9]=6;
  return 'data:image/png;base64,'+Buffer.concat([
    Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),
    chunk('IDAT',deflateSync(pixels,{level:9})),chunk('IEND',Buffer.alloc(0)),
  ]).toString('base64');
}

const mascot = inkDrawing(390,300,({curve:c,oval:o,dab:d})=>{
  // Three takoyaki in a paper boat, with a face and running legs.
  c(9,[70,142],[83,201,119,224],[187,248,258,220],[289,194,316,139],[235,156,70,142]);
  c(7,[89,165],[177,189,298,157]);
  c(8,[92,143],[75,120,93,88],[119,54,147,76],[169,87,169,122]);
  c(8,[163,122],[155,80,181,57],[203,38,231,54],[252,69,249,107]);
  c(8,[243,124],[238,87,264,77],[288,67,310,89],[323,104,309,132]);
  c(5,[96,102],[108,82,126,88],[143,101,149,91]);
  c(5,[175,82],[186,63,201,70],[214,78,229,72]);
  c(5,[253,100],[268,85,282,94],[296,105,305,99]);
  o(186,100,7,11,4,.25);o(213,100,7,11,4,.25);d(188,102,3.5);d(215,102,3.5);
  c(5,[188,118],[200,135,212,117]);
  c(7,[68,158],[49,168,36,146],[28,126,20,125],[8,128,19,138]);
  c(7,[315,155],[333,165,348,140],[361,131,367,115],[369,103,360,111]);
  c(7,[349,134],[351,116,343,112]);
  c(9,[139,230],[137,255,119,263],[87,257,79,272],[89,285,124,281],[140,276,150,263]);
  c(9,[238,231],[242,251,259,256],[277,247,292,252],[307,265,282,274],[262,289,247,271]);
  c(6,[32,197],[49,177,58,213],[35,207],[55,193,69,200]);
  c(6,[323,203],[344,201,348,182],[351,202,373,205],[350,211,351,229],[344,213,323,203]);
  c(6,[67,62],[45,43]);c(6,[87,49],[82,28]);c(6,[318,56],[336,42]);c(5,[332,76],[351,75]);
  c(4,[166,271],[180,273,192,274]);c(4,[197,264],[212,258,223,261]);
});

const deer = inkDrawing(72,66,({curve:c,oval:o,dab:d})=>{
  c(3.8,[26,27],[15,27,12,17],[23,15,30,23],[39,18,45,23],[52,13,64,16],[59,27,47,29]);
  c(4,[25,27],[20,40,28,52],[34,59,44,53],[51,48,48,28]);
  c(3.4,[29,19],[25,11,28,4]);c(3.4,[28,13],[19,10,18,5]);c(3.4,[43,18],[49,11,45,4]);c(3.4,[47,11],[54,9,55,4]);
  d(30,36,2.1);d(42,35,2.2);o(37,44,4,2.4,2.8,.2);c(2.6,[36,45],[36,51,41,49]);
});
const tram = inkDrawing(72,66,({curve:c,oval:o})=>{
  c(4.3,[16,51],[10,48,10,39],[9,22,14,17],[27,10,52,15],[61,16,61,27],[64,45,58,51],[35,57,16,51]);
  c(3.5,[13,32],[31,35,59,31]);c(3.3,[35,33],[35,15]);c(3.3,[29,11],[36,4],[45,11]);
  o(22,42,4,4,2.6);o(48,41,4,4,2.6);c(3.4,[25,53],[14,63]);c(3.4,[47,53],[58,62]);c(3,[9,64],[63,64]);
});
const plane = inkDrawing(72,66,({curve:c,oval:o})=>{
  c(3.8,[8,40],[29,28,50,15],[64,7,65,15],[64,21,56,26],[48,31],[46,51],[41,55],[37,38],[22,45],[18,54],[13,54],[14,44],[8,40]);
  c(3.8,[37,24],[19,14],[22,10],[32,12,47,18]);
  o(52,20,1.5,1.5,2);c(3,[26,53],[12,61]);c(3,[32,57],[24,63]);
});
const snack = inkDrawing(72,66,({curve:c,oval:o,dab:d})=>{
  c(3.8,[7,34],[17,54,25,55],[46,59,59,38],[63,32],[36,38,7,34]);
  c(3.7,[12,33],[11,18,22,17],[30,18,32,30]);c(3.7,[31,31],[29,15,40,12],[52,10,52,28]);c(3.7,[51,27],[59,16,66,23],[69,28,63,33]);
  d(37,23,1.8);d(44,21,1.8);c(2.8,[36,27],[41,33,46,27]);c(3,[17,9],[12,6]);c(3,[58,8],[62,4]);
});
export const stickerImages = {mascot,deer,tram,plane,snack};
