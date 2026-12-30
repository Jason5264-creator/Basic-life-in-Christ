const BLProgress = (() => {
  function series(list,marked,sr) {
    const cards=list.filter(v=>v.sr==sr);
    return {cards,done:cards.filter(v=>marked[v.i]).length};
  }
  function stats(list,marked) {
    const result={};
    for (const sr of ['60','180','U']) {
      const {cards,done}=series(list,marked,sr);
      result[sr]={n:cards.length,d:done};
    }
    return result;
  }
  const reviewed = (list,rv,date) => list.filter(v=>rv[v.i] && rv[v.i].d==date(0)).length;
  return Object.freeze({series,stats,reviewed});
})();
