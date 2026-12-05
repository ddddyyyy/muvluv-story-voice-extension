const assert = require("node:assert/strict");
const fs = require("node:fs");
const { spawn } = require("node:child_process");
const path = require("node:path");
const os = require("node:os");

const sleep = (ms) => new Promise(resolve=>setTimeout(resolve,ms));
async function wait(fn, name) {
  let error;
  for(let i=0;i<100;i++){
    try { const value=await fn(); if(value)return value; } catch(e){error=e;}
    await sleep(100);
  }
  throw Error(name+(error?": "+error.message:""));
}
class CDP {
  constructor(url) {
    this.ws=new WebSocket(url);
    this.open=new Promise((resolve,reject)=>{this.ws.onopen=resolve;this.ws.onerror=reject;});
    this.pending=new Map(); this.next=0;
    this.ws.onmessage=({data})=>{
      const {id,error,result}=JSON.parse(data), call=this.pending.get(id);
      if(!call)return;
      clearTimeout(call.timer);
      this.pending.delete(id);
      if(error)call.reject(Error(error.message));else call.resolve(result);
    };
  }
  async send(method,params={},sessionId) {
    await this.open;
    const id=++this.next;
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{this.pending.delete(id);reject(Error(method+" timed out"));},6000);
      this.pending.set(id,{resolve,reject,timer});
      this.ws.send(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})}));
    });
  }
}
async function verify(requested, expected, ext) {
  const messages=JSON.parse(fs.readFileSync(path.join(ext,"_locales",expected.replace("-","_"),"messages.json")));
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),"muv-popup-native-"));
  const cp=spawn(process.argv[2],["--disable-dev-shm-usage","--no-sandbox","--disable-gpu","--no-first-run","--no-default-browser-check","--disable-background-networking","--remote-debugging-port=0","--user-data-dir="+profile,"--disable-extensions-except="+ext,"--load-extension="+ext,"--lang="+requested,"about:blank"],{
    env:{...process.env,LANGUAGE:requested.replace("-","_")+":en",XDG_CACHE_HOME:profile+"/cache"},
    stdio:["ignore","ignore","pipe"]
  });
  let logs="",cdp;
  cp.stderr.on("data",d=>{logs=(logs+d).slice(-6000);});
  try{
    const [port,name]=await wait(()=>fs.readFileSync(profile+"/DevToolsActivePort","utf8").trim().split("\n"),"Chrome startup");
    cdp=new CDP("ws://127.0.0.1:"+port+name);
    const find=async predicate=>(await cdp.send("Target.getTargets")).targetInfos.find(predicate);
    const worker=await wait(()=>find(t=>t.type==="service_worker"&&t.url.startsWith("chrome-extension://")&&t.url.endsWith("/tab-audio.js")),"extension service worker");
    const attach=async ({targetId})=>(await cdp.send("Target.attachToTarget",{targetId,flatten:true})).sessionId;
    const evalAt=async (sessionId,expression)=>{
      const v=await cdp.send("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true},sessionId);
      if(v.exceptionDetails)throw Error(v.exceptionDetails.exception?.description??v.exceptionDetails.text);
      return v.result.value;
    };
    const extensionUrl=worker.url.replace("tab-audio.js","popup.html");
    const {targetId}=await cdp.send("Target.createTarget",{url:extensionUrl+"?test=launcher",background:false});
    const session=await attach({targetId});
    await cdp.send("Page.bringToFront",{},session);
    await wait(()=>evalAt(session,"typeof chrome !== 'undefined' && typeof chrome.action?.openPopup === 'function'"),"extension launcher ready");
    await evalAt(session,"chrome.action.openPopup()");
    const popup=await wait(()=>find(t=>t.url===worker.url.replace("tab-audio.js","popup.html")),"actual Chrome toolbar popup");
    const popupSession=await attach(popup);
    const m=await wait(()=>evalAt(popupSession,"("+(()=>{
      if(document.readyState!=="complete"||document.title!==chrome.i18n.getMessage("extensionName")||innerWidth===0)return null;
      const get=e=>e.getBoundingClientRect().toJSON(), h=document.querySelector("h1"), banner=h.querySelector("img"), heading=h.querySelector("span");
      return {locale:document.documentElement.lang,chromeLocale:chrome.i18n.getUILanguage(),width:innerWidth,height:innerHeight,rootWidth:document.documentElement.scrollWidth,rootHeight:document.documentElement.scrollHeight,
        body:get(document.body),heading:get(heading),headingLine:parseFloat(getComputedStyle(heading).lineHeight),
        banner:get(banner),bannerVisible:getComputedStyle(banner).display!=="none"&&banner.naturalWidth>0,
        labels:[...document.querySelectorAll("label")].map(l=>({row:get(l),text:get(l.firstElementChild),toggle:get(l.lastElementChild),value:l.firstElementChild.textContent}))};
    }).toString()+")()"),"popup DOM");
    console.log(requested+" => "+m.locale+" ("+m.chromeLocale+"), actual popup "+m.width+" x "+m.height+", banner "+m.banner.width+" x "+m.banner.height+" px, title lines: "+Math.round(m.heading.height/m.headingLine));
    assert.equal(m.locale,expected);
    assert.equal(m.width,336);
    assert.equal(m.body.width,336);
    assert.ok(m.rootWidth<=m.width && m.rootHeight<=m.height+1,JSON.stringify({w:m.rootWidth,h:m.rootHeight}));
    assert.ok(m.bannerVisible&&m.banner.width===108&&m.banner.height===42);
    assert.ok(m.heading.height<=2*m.headingLine+1&&m.heading.right<m.banner.left);
    assert.deepEqual(m.labels.map(x=>x.value),["continuePreference","mutePreference","showControlsPreference"].map(k=>messages[k].message));
    for(const {row,text,toggle} of m.labels){
      assert.ok(text.left>=row.left&&text.right+9<=toggle.left&&toggle.right<=row.right);
      assert.ok(text.bottom<=row.bottom && toggle.bottom<=row.bottom);
      assert.equal(toggle.width,34);
      assert.equal(toggle.right,m.labels[0].toggle.right);
    }
  } catch(e) { console.error(e.stack,logs.slice(0,1300));throw e; }
  finally { cdp?.ws.close(); cp.kill(); }
}
(async()=>{
  const ext=path.resolve(process.argv[3]??".");
  const cases=[["en-US","en"],["zh-CN","zh-CN"],["zh-TW","zh-TW"],["ja","ja"],["ko","ko"],["fr","en"]];
  for(const [actual,want] of cases)await verify(actual,want,ext);
  console.log("6 native toolbar popup configurations passed");
})().catch(()=>{process.exitCode=1;});
