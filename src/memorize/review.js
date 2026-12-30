const BLReview = (() => {
  const intervals = Object.freeze([1,3,7,14,30,60,120]);
  function sync(list,marked,schedule,date) {
    let newlyScheduled=0, changed=false;
    for (const id in schedule) if (!marked[id]) {
      delete schedule[id];
      changed=true;
    }
    for (const {i} of list) if (marked[i] && !schedule[i]) {
      schedule[i]={n:0,due:date(1+(newlyScheduled++%7))};
      changed=true;
    }
    return changed;
  }
  const due = (v,marked,rv,date) => marked[v.i] && rv[v.i] && rv[v.i].due<=date(0);
  function queue(list,marked,rv,date) {
    return list.filter(v=>due(v,marked,rv,date)).sort((a,b)=>{
      const x=rv[a.i].due, y=rv[b.i].due;
      return x<y ? -1 : x>y ? 1 : a.i-b.i;
    });
  }
  function next(list,marked,rv,date) {
    const days=list.filter(v=>marked[v.i] && rv[v.i] && rv[v.i].due>date(0))
      .map(v=>rv[v.i].due).sort();
    return days.length ? {d:days[0],n:days.filter(d=>d==days[0]).length} : null;
  }
  function grade(previous,ok,date) {
    const n=ok ? Math.min(((previous||{}).n||0)+1,intervals.length-1) : 0;
    return {n,d:date(0),due:date(ok ? intervals[n] : 1)};
  }
  // 같은 날짜에는 같은 순서를 유지하고 오늘 계획에 포함된 구절은 제외한다.
  function daily(list,marked,today,plan,count,mode) {
    const day=Math.round(Date.parse(today+'T00:00Z')/864e5);
    const excluded=new Set(plan ? plan.vs.map(x=>x.i) : []);
    const choices=list.filter(v=>marked[v.i] && !excluded.has(v.i));
    const n=Math.min(count,choices.length);
    if (!n) return [];
    if (mode=='seq') {
      const len=choices.length, offset=((day*n)%len+len)%len;
      return Array.from({length:n},(_,k)=>choices[(offset+k)%len]);
    }
    function rank(x) {
      let a=(day*2654435761+x*40503)>>>0;
      a^=a>>>15;
      a=Math.imul(a,2246822519)>>>0;
      a^=a>>>13;
      return a;
    }
    return choices.sort((a,b)=>rank(a.i)-rank(b.i)).slice(0,n);
  }
  return Object.freeze({intervals,sync,due,queue,next,grade,daily});
})();
