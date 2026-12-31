// 저장소별 접근 방법을 분리한다. 이름·키·직렬화 형식은 기존 앱과 동일하다.
const BLStorage = (() => {
  const {request:req,open} = BLDatabase;

  function notes(database, hub, onError) {
    const store = (name,mode='readonly') => database().transaction(name,mode).objectStore(name);
    const get = (name,id) => req(store(name).get(id));
    const all = name => req(store(name).getAll());
    const del = (name,id) => req(store(name,'readwrite').delete(id));
    const put = (name,value) => hub.writeBatch(database(),[name],[[name,value.id,value]])
      .catch(error=>{onError(error);throw error;});
    return {store,req,get,all,del,put};
  }

  function bible(onError) {
    let connection;
    async function db(){
      if(!connection)connection=await open('malsseum-viewer',1);
      return connection;
    }
    async function idbGet(key){
      const d=await db();
      return req(d.transaction('kv').objectStore('kv').get(key));
    }
    async function change(operation){
      const d=await db();
      return new Promise((resolve,reject)=>{
        const tx=d.transaction('kv','readwrite');
        tx.oncomplete=()=>resolve();
        tx.onabort=()=>reject(tx.error||Error('저장 취소'));
        operation(tx.objectStore('kv'));
      });
    }
    const idbSet=(key,value)=>change(s=>s.put(value,key));
    const idbDel=key=>change(s=>s.delete(key));
    const LS={
      get(key,fallback){
        try{
          const raw=localStorage.getItem(key);
          return raw==null?fallback:JSON.parse(raw);
        }catch(_){return fallback;}
      },
      set(key,value){
        try{localStorage.setItem(key,JSON.stringify(value));return true;}
        catch(error){onError(error);return false;}
      }
    };
    return {db,idbGet,idbSet,idbDel,LS};
  }
  return Object.freeze({notes,bible});
})();
