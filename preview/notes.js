HUB.previewAudio=async id=>(await get('audios',id)).blob;
HUB.previewNotes=()=>RECS.filter(r=>['word','prayer'].includes(r.cat)).map(r=>({
  label:r.date+' · '+(r.cat==='word'?'말씀':'기도'),text:Object.values(r.f||{}).join(' '),ids:r.audios,audio:r.audios?.length||0
}));
