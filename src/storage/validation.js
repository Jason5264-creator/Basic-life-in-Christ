// 저장 장치에 쓰기 전에 백업 전체와 첨부 참조를 검사한다.
const BLValidation = (() => {
  function validateRestore(d){
    const obj=x=>x && typeof x==='object' && !Array.isArray(x);
    const id=x=>(typeof x==='string' && x.length>0 && !Object.hasOwn(Object.prototype,x)) || Number.isSafeInteger(x);
    function requireValid(ok){ if(!ok) throw Error('백업 형식 또는 첨부파일을 확인해 주세요'); }
    const binary=s=>typeof s==='string' && /^data:[^,]*;base64,[A-Za-z0-9+/]*={0,2}$/.test(s) && (s.length-s.indexOf(',')-1)%4===0;
    requireValid(d?.app==='basic-note' && Array.isArray(d.records) &&
      (d.version===undefined || [1,2,3].includes(d.version)));
    for(const k of ['deleted','cal','money','gp','profile','bible','memo'])
      if(d[k]!=null) requireValid(obj(d[k]));
    for(const t of Object.values(d.deleted||{})) requireValid(Number.isFinite(t)&&t>=0);
    for(const list of [d.records,d.audios??[],d.photos??[]]){
      requireValid(Array.isArray(list));
      const seen=new Set();
      for(const x of list){
        requireValid(obj(x)&&id(x.id)&&!seen.has(x.id));seen.add(x.id);
        if(list===d.records) requireValid(obj(x.f)&&typeof x.cat==='string'&&typeof x.date==='string'&&
          (x.updated==null||Number.isFinite(x.updated)));
        else requireValid(binary(x.data));
      }
    }
    const refs=(list,items)=>{
      if(list==null)return;
      requireValid(Array.isArray(list)&&list.every(k=>items.has(k)));
    };
    const audio=new Set((d.audios||[]).map(x=>x.id)),photo=new Set((d.photos||[]).map(x=>x.id));
    for(const r of d.records){refs(r.audios,audio);refs(r.photos,photo)}
    for(const c of Object.values(d.cal||{})){requireValid(obj(c));if(!c.del){refs(c.a,audio);refs(c.h,photo)}}
    if(d.gp) requireValid(Array.isArray(d.gp.list)&&d.gp.list.every(x=>obj(x)&&id(x.id)));
    if(d.money){
      requireValid(Array.isArray(d.money.tx));
      for(const x of d.money.tx){requireValid(obj(x)&&id(x.id));refs(x.ph,photo)}
    }
    for(const [part,app] of [[d.bible,'malsseum-viewer'],[d.memo,'memorize60']]){
      if(!part)continue;
      requireValid(!part.app||part.app===app);
      requireValid(obj(part.ls||{}));
      for(const [key,v] of Object.entries(part.ls||{})){
        requireValid(typeof v==='string');
        if(key==='mv-mdhint'&&['on','off','auto'].includes(v))continue;
        const parsed=JSON.parse(v,(k,value)=>{
          requireValid(!['__proto__','prototype','constructor'].includes(k));return value;
        });
        if(['mv-bms','mv-trs','mv-cmts','mv-mycmt','u61'].includes(key))requireValid(Array.isArray(parsed));
        if(['mv-read','mv-vmk','mv-chx','mv-recs2','m61','x61','h61','e61','n61','w61','rv61','c61'].includes(key))requireValid(obj(parsed));
      }
    }
    const kv=d.bible?.kv??[],keys=new Set();
    requireValid(Array.isArray(kv));
    for(const pair of kv){
      requireValid(Array.isArray(pair)&&pair.length===2);
      const [k,v]=pair;
      requireValid(typeof k==='string'&&k.length&&!keys.has(k));keys.add(k);
      if(v?._blob)requireValid(binary(v.blob));
    }
    for(const [k,v] of kv)if(k.startsWith('memo:')){
      requireValid(obj(v)&&typeof v.text==='string'&&Array.isArray(v.clips||[]));
      for(const clip of v.clips||[])requireValid(keys.has('clip:'+clip.id));
    }
    if(d.memo?.ls?.u61){
      const u=JSON.parse(d.memo.ls.u61);
      requireValid(Array.isArray(u)&&u.every(x=>obj(x)&&id(x.i)&&Number.isSafeInteger(+x.i)&&+x.i>=1000&&typeof x.c==='string'&&typeof x.r==='string'&&typeof x.x==='string')&&new Set(u.map(x=>String(x.i))).size===u.length);
    }
  }
  async function read(file){
    const data=JSON.parse(await file.text(),(k,v)=>{
      if(k==='__proto__'||k==='prototype'||k==='constructor')throw Error();
      return v;
    });
    validateRestore(data);
    return data;
  }
  return Object.freeze({read,validateRestore});
})();
