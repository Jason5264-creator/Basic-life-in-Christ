// 입력 확인과 저장 성공 안내는 앱별 화면에서 담당한다.
const BLNotes = (() => {
  function append(notes,id,text,english) {
    const s=text.trim();
    if (!s) return false;
    const d=new Date().toLocaleDateString(english?'en-US':'ko-KR');
    (notes[id]||(notes[id]=[])).push({d,s});
    return true;
  }
  function remove(notes,id,index) {
    if (!notes[id]) return;
    notes[id].splice(index,1);
    if (!notes[id].length) delete notes[id];
  }
  const filter=(list,state,notes)=>list.filter(v=>BLDeck.selected(v,state)&&(notes[v.i]||[]).length);
  return Object.freeze({append,remove,filter});
})();
