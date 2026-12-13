/* S02: 自带Key失败后禁止静默转免费第三方发图。
   覆盖:未授权零请求/准确停止文案/仅本次绑定当前任务且不落存储/并发串行隔离/
   本会话覆盖后续+撤销按钮/存储不可用降级不谎称保存/会话清除后重新询问。 */
const fs=require('fs'),vm=require('vm'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','source','batch5.js'),'utf8');
let pass=0,fail=0;function ok(c,n){if(c){pass++;console.log('PASS',n)}else{fail++;console.log('FAIL',n)}}
function makeEnv(choice,opts={}){ // choice: 'no'|'once'|'session' 或数组队列(逐个弹窗)
  const calls=[],notices=[];let dialogs=0;const queue=Array.isArray(choice)?choice.slice():null;
  const store=opts.store||{};
  const session={getItem:k=>store[k]??null,
    setItem:(k,v)=>{if(opts.storageFail)throw new Error('storage unavailable');store[k]=String(v)},
    removeItem:k=>{delete store[k]}};
  function el(){const e={style:{},children:[],parentNode:null,_q:{},id:'',textContent:'',innerHTML:'',
    setAttribute(){},appendChild(c){c.parentNode=e;e.children.push(c)},
    removeChild(c){e.children=e.children.filter(x=>x!==c)},
    querySelector(sel){if(!e._q[sel])e._q[sel]={onclick:null};return e._q[sel]}};return e}
  const body=el();
  const document={readyState:'complete',body,createElement:()=>el(),addEventListener(){},
    querySelector(sel){return body.children.find(c=>('#'+c.id)===sel)||null}};
  const origAppend=body.appendChild.bind(body);
  body.appendChild=c=>{origAppend(c);
    if(c.id==='s02notice')notices.push(c.textContent);
    if(c.innerHTML&&String(c.innerHTML).includes('s02once')){dialogs++;
      const ch=queue?(queue.shift()||'no'):choice;
      setTimeout(()=>{const b=c.querySelector(ch==='no'?'#s02no':ch==='once'?'#s02once':'#s02session');b.onclick&&b.onclick()},0)}};
  const fetchMock=(url)=>{calls.push(String(url));
    if(String(url).includes('own.example'))return Promise.resolve({ok:false,status:401,json:()=>Promise.resolve({})});
    if(opts.freeFail)return Promise.resolve({ok:false,status:429,json:()=>Promise.resolve({})});
    return Promise.resolve({ok:true,status:200,json:()=>Promise.resolve({choices:[{message:{content:JSON.stringify({desc:'柜门把手',zh:'柜子',en:'cabinet',alt:[]})}}]})})};
  const window={__s02WaitMs:10,__keyStore:{getSettings:()=>({apiKey:'sk-fake',baseURL:'https://own.example/v1',model:'m'})}};
  const sandbox={window,document,fetch:fetchMock,sessionStorage:session,localStorage:{getItem:()=>null,setItem(){}},
    console,setTimeout,clearTimeout,AbortController,Image:class{set src(v){setTimeout(()=>this.onerror&&this.onerror(),0)}},createImageBitmap:()=>Promise.reject(new Error('x'))};
  sandbox.globalThis=sandbox;vm.createContext(sandbox);vm.runInContext(src,sandbox);
  return{calls,window,store,notices,body,dialogs:()=>dialogs,
    freeCalls:()=>calls.filter(u=>u.includes('ovh.net')||u.includes('pollinations')).length,
    ownCalls:()=>calls.filter(u=>u.includes('own.example')).length,
    revokeBtn:()=>body.children.find(c=>c.id==='s02revoke')||null};
}
(async()=>{
  // 1 未授权:免费请求=0,准确停止文案,弹窗只问一次
  let env=makeEnv('no');let err=null;
  try{await env.window.__batch5.visionLLM('data:image/jpeg;base64,x')}catch(e){err=e}
  ok(env.ownCalls()>=1,'own-key attempted first');
  ok(env.freeCalls()===0,'no free-channel request without consent');
  ok(!!err&&err.message.includes('未发送给免费第三方，识别已停止'),'stop wording: 未发送给免费第三方，识别已停止');
  ok(env.dialogs()===1,'consent dialog shown once per sequence');
  // 2 仅本次:授权后才请求;不落sessionStorage;结束失效;下次重问
  env=makeEnv('once');
  const r=await env.window.__batch5.visionLLM('data:image/jpeg;base64,x');
  ok(r.zh==='柜子'&&env.freeCalls()>=1,'after one-time consent free channel used');
  ok(env.window.__batch5._s02.oneTime()===false,'one-time grant expired after sequence');
  ok(!env.store['s02.freeFallbackConsent.v1'],'one-time grant NOT persisted in sessionStorage');
  const d1=env.dialogs();await env.window.__batch5.visionLLM('data:image/jpeg;base64,x');
  ok(env.dialogs()===d1+1,'next recognition asks again');
  // 3 并发两张:一次授权只覆盖当前任务,第二张必须重新弹窗(串行隔离)
  env=makeEnv(['once','once']);
  const [a,b]=await Promise.all([env.window.__batch5.visionLLM('data:image/jpeg;base64,1'),
                                 env.window.__batch5.visionLLM('data:image/jpeg;base64,2')]);
  ok(a.zh==='柜子'&&b.zh==='柜子','concurrent: both eventually recognized');
  ok(env.dialogs()===2,'concurrent: one-time grant did NOT cover second photo (dialogs=2)');
  // 4 并发:第一张仅本次,第二张拒绝 -> 第二张免费请求=0
  env=makeEnv(['once','no']);
  const p1=env.window.__batch5.visionLLM('data:image/jpeg;base64,1');
  const p2=env.window.__batch5.visionLLM('data:image/jpeg;base64,2').then(()=>null,e=>e);
  await p1;const e2=await p2;const freeAfter=env.freeCalls();
  ok(!!e2&&e2.message.includes('未发送给免费第三方'),'concurrent: second photo denied stops');
  ok(freeAfter===1,'concurrent: denied photo made 0 free requests (total free=1 from first)');
  // 5 本会话:覆盖后续,撤销按钮出现,点撤销立即失效且后续重问
  env=makeEnv(['session','no']);
  await env.window.__batch5.visionLLM('data:image/jpeg;base64,x');
  await env.window.__batch5.visionLLM('data:image/jpeg;base64,x');
  ok(env.dialogs()===1,'session grant covers subsequent recognition');
  ok(JSON.parse(env.store['s02.freeFallbackConsent.v1']).mode==='session','session mode recorded');
  ok(env.window.__batch5._s02.sessionGrant()===true,'sessionGrant true');
  const btn=env.revokeBtn();
  ok(!!btn&&/撤销/.test(btn.textContent),'revoke button visible in UI after session grant');
  btn.onclick();
  ok(env.window.__batch5._s02.sessionGrant()===false,'revoke clears grant immediately');
  ok(!env.revokeBtn(),'revoke button removed after revoke');
  let e3=null;try{await env.window.__batch5.visionLLM('data:image/jpeg;base64,x')}catch(e){e3=e}
  ok(env.dialogs()===2&&!!e3,'after revoke next recognition asks again');
  // 6 sessionStorage不可用:选本会话不得谎称保存,降级仅本次+明确提示,下次重问
  env=makeEnv('session',{storageFail:true});
  const r6=await env.window.__batch5.visionLLM('data:image/jpeg;base64,x');
  ok(r6.zh==='柜子','storage unavailable: current photo still allowed once');
  ok(env.window.__batch5._s02.sessionGrant()===false&&!env.store['s02.freeFallbackConsent.v1'],'storage unavailable: grant NOT claimed saved');
  ok(env.notices.some(t=>t.includes('未能保存')&&t.includes('仅本次')),'storage unavailable: explicit downgrade notice');
  await env.window.__batch5.visionLLM('data:image/jpeg;base64,x');
  ok(env.dialogs()===2,'storage unavailable: next recognition asks again');
  // 7 关浏览器(sessionStorage清空)后授权失效:新会话重新弹窗
  env=makeEnv('session');
  await env.window.__batch5.visionLLM('data:image/jpeg;base64,x');
  ok(env.window.__batch5._s02.sessionGrant()===true,'before close: session grant active');
  const env2=makeEnv('no'); // 新会话=sessionStorage已清空
  let e7=null;try{await env2.window.__batch5.visionLLM('data:image/jpeg;base64,x')}catch(e){e7=e}
  ok(env2.dialogs()===1&&env2.freeCalls()===0&&!!e7,'after browser close (session cleared): asks again, 0 free requests');

  // 8 真机回归:拒绝后下一张重新弹窗,选仅本次可成功(拒绝状态不残留)
  env=makeEnv(['no','once']);
  let e8=null;try{await env.window.__batch5.visionLLM('data:image/jpeg;base64,x')}catch(e){e8=e}
  const r8=await env.window.__batch5.visionLLM('data:image/jpeg;base64,x');
  ok(!!e8&&r8.zh==='柜子'&&env.dialogs()===2,'deny then next photo re-asks and one-time succeeds (no denied residue)');
  // 9 真机回归:免费通道全失败多轮重试时,自带Key每任务只调用一次(不再每轮等假Key超时)
  env=makeEnv('once',{freeFail:true});
  let e9=null;try{await env.window.__batch5.visionLLM('data:image/jpeg;base64,x')}catch(e){e9=e}
  ok(!!e9&&env.ownCalls()===1&&env.freeCalls()===2&&/429/.test(e9.message),'free all-429: own-key once, free requests exactly 2 then stop (no retry burn) (ownCalls='+env.ownCalls()+', freeCalls='+env.freeCalls()+')');
  console.log(`S02 TEST ${pass}/${pass+fail} PASS`);process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
