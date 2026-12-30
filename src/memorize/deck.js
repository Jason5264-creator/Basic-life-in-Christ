const BLDeck = (() => {
  const rank = n => (n*2654435761)%4093;
  const selected = (v,state) => v.sr==state.sr && (state.cat=='*'||v.c==state.cat);

  function cards(list,state,marked,due,plan) {
    if (state.due) return due();
    if (state.pl) return plan();
    const result = list.filter(v=>selected(v,state) && (!state.only||!marked[v.i]));
    if (state.shuf) result.sort((a,b)=>rank(a.i+state.seed)-rank(b.i+state.seed));
    return result;
  }

  function move(state,count,offset) {
    state.ed=false;
    state.pos=(state.pos+offset+count)%count;
    state.rev=false;
  }
  return Object.freeze({rank,selected,cards,move});
})();
