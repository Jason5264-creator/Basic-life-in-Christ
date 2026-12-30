function createNoteRestore(app){
  const {HUB,toast,all,get,calM,calImport,gpImport,mnImport,closeSheet}=app;
  // 일반 백업 복원 전용. 변경할 키만 준비하고 노트와 첨부는 마지막에 함께 확정한다.
  let restoring=false;
  async function importJSON(file){
    if(restoring){ toast('복원이 진행 중이에요');return false; }
    restoring=true;
    const run=()=>restoreFile(file);
    try{return await (BLRestore.lock(run));}
    finally{restoring=false;}
  }
  async function restoreFile(file){
    let data;
    try {
      data=await BLValidation.read(file);
      if(!app.database()||!HUB.bible||!HUB.memo)throw Error();
    } catch(e){toast('백업 형식이나 첨부파일을 확인해 주세요. 복원을 시작하지 않았어요.');return false;}
    const rows=[],pending=new Map(),undo=[];
    const write=(k,v)=>pending.set(k,v),save=(k,v)=>write(k,JSON.stringify(v));
    const put=(s,v)=>rows.push([s,v.id,v]);
    const state={write,save,undo,kv:[],previous:[]};
    const oldInert=document.body.inert;
    document.body.inert=true;
    let added=0,updated=0,kept=0,removed=0;
    try {
      toast('가져오는 중…');
      await app.invalidateBackup();
      // 기존에 손상된 저장값을 빈 목록으로 덮어쓰지 않는다.
      for(const key of ['bn-deleted','bn-gp','bn-calmemo','bn-money']){
        const raw=localStorage.getItem(key);
        if(raw==null)continue;
        const value=JSON.parse(raw);
        if(!value||typeof value!=='object'||Array.isArray(value)||
           (key==='bn-money'&&!Array.isArray(value.tx))||
           (key==='bn-gp'&&!Array.isArray(value.list)))throw Error('기존 저장 형식 오류');
      }
      const existing=await all('records'), records=new Map(existing.map(r=>[r.id,r]));
      const tombs=JSON.parse(localStorage.getItem('bn-deleted')||'{}');
      for(const [id,t] of Object.entries(data.deleted||{}))if(!tombs[id]||tombs[id]<t)tombs[id]=t;
      save('bn-deleted',tombs);
      const AUD=new Map((data.audios||[]).map(a=>[a.id,a])),PH=new Map((data.photos||[]).map(p=>[p.id,p]));
      for(const r of existing)if(tombs[r.id]&&tombs[r.id]>=(r.updated||0)){
        records.delete(r.id);rows.push(['records',r.id,undefined]);removed++;
      }
      for(const r of data.records){
        if(tombs[r.id]&&tombs[r.id]>=(r.updated||0))continue;
        const loc=records.get(r.id);
        if(loc&&(loc.updated||0)>=(r.updated||0)){kept++;continue;}
        for(const [s,map] of [['audios',AUD],['photos',PH]])for(const id of r[s]||[]){
          if(!(await get(s,id))){
            const {data:url,...rest}=map.get(id);
            put(s,{...rest,blob:await (await fetch(url)).blob()});
          }
        }
        put('records',r);records.set(r.id,r);loc?updated++:added++;
      }
      if(data.bible)await HUB.bible.importData(data.bible,state);
      if(data.memo)HUB.memo.importData(data.memo,state);
      if(data.cal){
        undo.push(app.prepareCalendar());
        await calImport(data.cal,AUD,PH,put,save);
      }
      if(data.gp)gpImport(data.gp,save);
      if(data.money)await mnImport(data.money,PH,put,save);
      const pf=data.profile||{};
      if(typeof pf.name==='string'&&pf.name)write('hub-name',pf.name.trim().slice(0,20));
      if(typeof pf.logo==='string'&&/^data:image\/(png|jpeg|webp|gif);base64,/.test(pf.logo))write('hub-logo',pf.logo);

      // 공유 중인 달력·거래·다른 기록 첨부는 삭제하지 않는다.
      const live={audios:new Set(),photos:new Set()};
      const keep=(a,p)=>{for(const i of a||[])live.audios.add(i);for(const i of p||[])live.photos.add(i)};
      for(const r of records.values())keep(r.audios,r.photos);
      for(const m of Object.values(calM()))if(!m.del)keep(m.a,m.h);
      for(const t of JSON.parse(pending.get('bn-money')||localStorage.getItem('bn-money')||'{}').tx||[])keep([],t.ph);
      for(const r of existing)for(const s of ['audios','photos'])for(const i of r[s]||[])if(!live[s].has(i))rows.push([s,i,undefined]);

      await BLRestore.apply(app.database(),pending,state,rows,HUB.writeBatch);
      app.setRecords(Array.from(records.values()));
    }catch(e){
      let failed=BLRestore.blocked;
      for(const revert of undo.reverse())try{await revert()}catch(_){failed=true}
      toast(failed?'복구가 완전하지 않아요. 작업을 멈추고 백업을 보관해 주세요.':'복원 실패 · 이전 상태를 유지했어요. 파일과 저장 공간을 확인해 주세요.');
      return false;
    }finally{document.body.inert=BLRestore.blocked||oldInert;}
    state.afterMemo?.(); HUB.paintHead();
    {
      const parts = [`새 기록 ${added}개`, `더 최신으로 바뀐 기록 ${updated}개`];
      if(kept) parts.push(`이 기기가 더 최신이라 그대로 둔 기록 ${kept}개`);
      if(removed) parts.push(`다른 기기에서 지운 기록 ${removed}개 정리`);
      toast(parts.join(' · '));
      closeSheet();
      if(data.bible) setTimeout(()=>location.reload(), 2600);
      return true;
    }
  }
  return importJSON;
}
