// BL recovery start — both offline entry points carry this identical bootstrap.
window.BLRestore=(()=>{
  const key=['basic-life','restore-v1']; // 일반 사진의 문자열·숫자 ID와 겹치지 않는다.
  const lock=fn=>navigator.locks?navigator.locks.request('basic-life-restore',fn):fn();
  const {request,open,batch}=BLDatabase;
  const read=db=>request(db.transaction('photos').objectStore('photos').get(key));
  const done=['photos',key,undefined];
  async function recover(db){
    const log=await read(db);
    if(!log)return false;
    if(log.version!==1)throw Error('복구 기록 형식 확인 필요');
    // 재시도 시 이미 원복된 항목은 그대로 두고, 다른 탭의 새 값은 덮어쓰지 않는다.
    const pending=[];
    for(const [k,before,after] of log.settings){
      const now=localStorage.getItem(k);
      if(now===before)continue;
      if(now!==after&&now!==null)throw Error('다른 창의 설정 변경');
      pending.push([k,before]);
    }
    if(log.previous.length){
      const bible=await open('malsseum-viewer',1);
      try{await batch(bible,['kv'],log.previous)}finally{bible.close()}
    }
    for(const [k] of pending)localStorage.removeItem(k);
    for(const [k,before] of pending)if(before!==null)localStorage.setItem(k,before);
    await batch(db,['photos'],[done]);
    return true;
  }
  function halt(){
    document.body.inert=true;
    const box=document.createElement('div');
    box.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#fff;color:#123;padding:12vh 8vw;font:18px/1.6 sans-serif';
    box.textContent='복원을 안전하게 마칠 수 없어 편집을 중지했어요. 다른 앱 창을 닫고 저장 공간을 확인한 뒤 다시 열어 주세요. 사이트 데이터는 지우지 마세요.';
    document.body.appendChild(box);
  }
  async function apply(db,settings,state,rows,write=batch){
    if(api.blocked)throw Error('복구 확인 필요');
    const changes=[];
    for(const [k,v] of settings){
      const old=localStorage.getItem(k);
      if(old!==v)changes.push([k,old,v]);
    }
    const log={id:key,version:1,previous:state.previous,settings:changes};
    // add rejects if an earlier recovery is still pending.
    await batch(db,['photos'],[['photos',key,log]],true);
    try{
      if(state.kv.length)await write(state.db,['kv'],state.kv);
      for(const [k,,v] of changes)localStorage.setItem(k,v);
      // 이 트랜잭션 완료가 확정 지점이다.
      await write(db,['records','audios','photos'],[...rows,done]);
    }catch(e){
      try{await recover(db)}catch(_){api.blocked=true;halt()}
      throw e;
    }
  }
  // 구형 암송 백업에 일정이 없으면 기존 일정과 새 진도를 쓰기 전에 조정한다.
  function schedule(value,changes,deck,tomorrow){
    const ids=deck.filter(v=>!v.u).map(v=>v.i).concat(value.U.map(x=>x.i));
    const rv=value.RV||JSON.parse(localStorage.getItem('rv61')||'{}');
    for(const i of Object.keys(rv))if(!value.M[i])delete rv[i];
    let n=0;
    for(const i of ids)if(value.M[i]&&!rv[i])rv[i]={n:0,due:tomorrow(1+(n++%7))};
    value.RV=rv;
    changes.set('rv61',JSON.stringify(rv));
  }
  const api={lock,batch,apply,schedule,blocked:false};
  document.body.inert=true;
  api.ready=lock(async()=>{
    const db=await open('basic-note',2);
    db.onversionchange=()=>db.close();
    if(await recover(db)){
      db.close();
      try{sessionStorage.setItem('bl-recovered','1')}catch(_){}
      location.reload();
      return new Promise(()=>{});
    }
    document.body.inert=false;
    return db;
  }).catch(()=>{api.blocked=true;halt();return new Promise(()=>{})});
  return api;
})();
// BL recovery end
