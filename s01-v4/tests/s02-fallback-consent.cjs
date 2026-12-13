/* S02: 自带Key失败后禁止静默转免费第三方发图。
   模拟Key失败,断言未授权时免费通道请求=0;授权(仅本次/本会话)后才请求;一次性授权序列结束失效。 */
const fs=require('fs'),vm=require('vm'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','source','batch5.js'),'utf8');
let pass=0,fail=0;function ok(c,n){if(c){pass++;console.log('PASS',n)}else{fail++;console.log('FAIL',n)}}
function makeEnv(choice){ // choice: 'no'|'once'|'session'
  const calls=[];let dialogs=0;
  const store={};const session={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  function el(){const e={style:{},children:[],parentNode:null,_q:{},
    setAttribute(){},appendChild(c){c.parentNode=e;e.children.push(c)},
    removeChild(c){e.children=e.children.filter(x=>x!==c)},
    querySelector(sel){if(!e._q[sel])e._q[sel]={onclick:null};return e._q[sel]}};return e}
  const body=el();
  const document={readyState:'complete',body,createElement:()=>el(),addEventListener(){}};
  // 弹窗出现时按 choice 自动点击
  const origAppend=body.appendChild.bind(body);
  body.appendChild=c=>{origAppend(c);if(c._q!==undefined&&c.innerHTML&&String(c.innerHTML).includes('s02once')){dialogs++;
    setTimeout(()=>{const b=c.querySelector(choice==='no'?'#s02no':choice==='once'?'#s02once':'#s02session');b.onclick&&b.onclick()},0)}};
  const fetchMock=(url)=>{calls.push(String(url));
    if(String(url).includes('own.example'))return Promise.resolve({ok:false,status:401,json:()=>Promise.resolve({})});
    return Promise.resolve({ok:true,status:200,json:()=>Promise.resolve({choices:[{message:{content:JSON.stringify({desc:'柜门把手',zh:'柜子',en:'cabinet',alt:[]})}}]})})};
  const window={__keyStore:{getSettings:()=>({apiKey:'sk-fake',baseURL:'https://own.example/v1',model:'m'})}};
  const sandbox={window,document,fetch:fetchMock,sessionStorage:session,localStorage:{getItem:()=>null,setItem(){}},
    console,setTimeout,clearTimeout,AbortController,Image:class{set src(v){setTimeout(()=>this.onerror&&this.onerror(),0)}},createImageBitmap:()=>Promise.reject(new Error('x'))};
  sandbox.globalThis=sandbox;vm.createContext(sandbox);vm.runInContext(src,sandbox);
  return{calls,window,store,dialogs:()=>dialogs,
    freeCalls:()=>calls.filter(u=>u.includes('ovh.net')||u.includes('pollinations')).length,
    ownCalls:()=>calls.filter(u=>u.includes('own.example')).length};
}
(async()=>{
  // 1 未授权:免费请求必须为0,明确报错,弹窗只问一次(拒绝后重试不重复问)
  let env=makeEnv('no');let err=null;
  try{await env.window.__batch5.visionLLM('data:image/jpeg;base64,x')}catch(e){err=e}
  ok(env.ownCalls()>=1,'own-key attempted first');
  ok(env.freeCalls()===0,'no free-channel request without consent');
  ok(!!err&&/未授权/.test(err.message),'explicit stop error, image not sent');
  ok(env.dialogs()===1,'consent dialog shown once per sequence');
  // 2 仅本次授权:授权后才发免费通道并成功;序列结束一次性失效,下一次重新弹窗
  env=makeEnv('once');
  const r=await env.window.__batch5.visionLLM('data:image/jpeg;base64,x');
  ok(r.zh==='柜子'&&env.freeCalls()>=1,'after one-time consent free channel used');
  ok(env.window.__batch5._s02.oneTime()===false,'one-time grant expired after sequence');
  const d1=env.dialogs();await env.window.__batch5.visionLLM('data:image/jpeg;base64,x');
  ok(env.dialogs()===d1+1,'next recognition asks again');
  const rec=JSON.parse(env.store['s02.freeFallbackConsent.v1']||'{}');
  ok(rec.scope==='vision-free-fallback'&&rec.mode==='once','consent scope/mode recorded');
  // 3 本会话授权:记录session,后续不再弹窗
  env=makeEnv('session');
  await env.window.__batch5.visionLLM('data:image/jpeg;base64,x');
  await env.window.__batch5.visionLLM('data:image/jpeg;base64,x');
  ok(env.dialogs()===1,'session grant: no repeat dialog');
  ok(JSON.parse(env.store['s02.freeFallbackConsent.v1']).mode==='session','session mode recorded');
  ok(env.window.__batch5._s02.sessionGrant()===true,'sessionGrant true');
  env.window.__batch5._s02.revoke();
  ok(env.window.__batch5._s02.sessionGrant()===false,'revoke clears grant');
  console.log(`S02 TEST ${pass}/${pass+fail} PASS`);process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
