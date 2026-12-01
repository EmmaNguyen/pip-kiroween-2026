import { spawn } from "node:child_process";
const CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const FPS=30, DUR=30, OUT=process.argv[2]||"video_only.mp4";
const ch=spawn(CHROME,["--headless=new","--disable-gpu","--hide-scrollbars","--remote-debugging-port=9333","--window-size=1920,1080","--force-device-scale-factor=1","about:blank"],{stdio:"ignore"});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let ws;for(let i=0;i<50;i++){try{const l=await (await fetch("http://127.0.0.1:9333/json")).json();const p=l.find(x=>x.type==="page");if(p){ws=new WebSocket(p.webSocketDebuggerUrl);break}}catch{}await sleep(200)}
await new Promise(r=>ws.onopen=r);
let id=0;const pend=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}};
const send=(method,params={})=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method,params}))});
await send("Emulation.setDeviceMetricsOverride",{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
await send("Page.enable");
await send("Page.navigate",{url:"http://localhost:8810/timeline.html?t=0"});
for(let i=0;i<100;i++){const r=await send("Runtime.evaluate",{expression:"window.READY===true",returnByValue:true});if(r.result?.result?.value)break;await sleep(200)}
const ff=spawn("ffmpeg",["-y","-loglevel","error","-f","image2pipe","-framerate",String(FPS),"-c:v","mjpeg","-i","-","-c:v","libx264","-preset","slow","-crf","17","-pix_fmt","yuv420p",OUT],{stdio:["pipe","inherit","inherit"]});
const N=FPS*DUR;
for(let f=0;f<N;f++){
  await send("Runtime.evaluate",{expression:`seek(${(f/FPS).toFixed(4)})`});
  const r=await send("Page.captureScreenshot",{format:"jpeg",quality:95,captureBeyondViewport:false});
  const buf=Buffer.from(r.result.data,"base64");
  if(!ff.stdin.write(buf))await new Promise(res=>ff.stdin.once("drain",res));
  if(f%150===0)console.log("frame",f);
}
ff.stdin.end();await new Promise(r=>ff.on("close",r));
ws.close();ch.kill();console.log("done",OUT);
