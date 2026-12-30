// 두 앱이 사용하는 IndexedDB 연결과 단일 트랜잭션 쓰기.
const BLDatabase = (() => {
  const request=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  function open(name,version){
    const r=indexedDB.open(name,version);
    r.onupgradeneeded=()=>{
      if(name==='basic-note'){
        for(const k of ['records','audios','photos'])if(!r.result.objectStoreNames.contains(k))r.result.createObjectStore(k,{keyPath:'id'});
      }else r.result.createObjectStore('kv');
    };
    return request(r);
  }
  function batch(db,stores,rows,insert=false){
    if(!rows.length)return Promise.resolve();
    return new Promise((ok,no)=>{
      const tx=db.transaction(stores,'readwrite',{durability:'strict'});
      tx.oncomplete=()=>ok();
      tx.onabort=()=>no(tx.error||Error('저장 취소'));
      try{
        for(const [name,id,value] of rows){
          const store=tx.objectStore(name);
          if(value===undefined)store.delete(id);
          else if(insert)store.add(value);
          else if(store.keyPath===null)store.put(value,id);
          else store.put(value);
        }
      }catch(e){try{tx.abort()}catch(_){}no(e)}
    });
  }
  return Object.freeze({request,open,batch});
})();
