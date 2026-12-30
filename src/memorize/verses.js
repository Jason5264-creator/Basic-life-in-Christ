// i는 복습·묵상·번역 본문이 공유하는 영구 번호다.
const BLVerses = (() => {
  function parse(raw, series) {
    const extended = series === '180';
    return raw.split('\n').map((line, index) => {
      const [key,t,r,x,en] = line.split('|');
      const code = extended ? key.slice(0,2)+'-'+key.slice(2) : key[0]+'-'+key[1];
      return {i:(extended ? 100 : 0)+index,c:key[0],code,t,r,x,e:extended ? en||'' : en,sr:series};
    });
  }

  function rebuild(list, first, second, user, edits) {
    // 다른 화면이 보관한 배열 참조를 유지한다.
    list.length = 0;
    for (const v of first.concat(second)) list.push({r0:v.r,t0:v.t,...v});
    for (const u of user) {
      const c = /^u/.test(u.c) ? u.c : 'u'+u.c;
      list.push({r0:u.r,t0:u.t,...u,sr:'U',c,code:c.slice(1)+'★'});
    }
    if (edits) for (const v of list) {
      const change = edits[v.i];
      if (change) {
        v.r = change.r || v.r;
        v.t = change.t || v.t;
      }
    }
  }

  function add(user,c,t,r,x,e) {
    const i = user.reduce((max,v)=>Math.max(max,v.i),999)+1;
    const item = {i,c,t,r,x,e,u:1,code:c+'★'};
    user.push(item);
    return item;
  }
  return Object.freeze({parse,rebuild,add});
})();
