// 일반 백업 v3. 화면과 파일 공유는 호출부가 담당한다.
const BLBackup = (() => {
  const blobToDataURL = b => new Promise(r => { const f=new FileReader(); f.onload=()=>r(f.result); f.readAsDataURL(b); });
  function create({HUB,all,records,getTombs,calExport,gpAll,mnAll}) {
    return async function buildBackup(){
      const auds = await all('audios'), phs = (await all('photos')).filter(p=>!Array.isArray(p.id)), out = {app:'basic-note', version:3, exported:new Date().toISOString(), records:records(), audios:[], photos:[], deleted:getTombs()};
      for(const a of auds){ const {blob, ...rest}=a; out.audios.push({...rest, data: await blobToDataURL(blob)}); }
      for(const ph of phs){ const {blob, ...rest}=ph; out.photos.push({...rest, data: await blobToDataURL(blob)}); }
      if(HUB.bible) out.bible = await HUB.bible.exportData();
      if(HUB.memo) out.memo = HUB.memo.exportData();
      out.cal = await calExport();
      out.gp = gpAll();
      out.money = mnAll();
      out.profile = {name: HUB.name(), logo: HUB.logo()};
      return JSON.stringify(out);
    };
  }
  return Object.freeze({create,blobToDataURL});
})();
