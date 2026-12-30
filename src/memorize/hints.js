const BLHints = (() => {
  const levels=[100,80,60,40,20];
  function hide(state,seed) {
    if (!state.show) state.pct=levels[(levels.indexOf(state.pct)+1)%levels.length];
    state.show=false;
    state.rev=false;
    state.seed=seed;
  }
  function mask(words,id,offset,state) {
    const count=Math.round(words.length*state.pct/100);
    const rank=k=>BLDeck.rank(id*31+k+offset+state.seed);
    return new Set(words.map((_,k)=>k).sort((a,b)=>rank(a)-rank(b)).slice(0,count));
  }
  return Object.freeze({hide,mask});
})();
