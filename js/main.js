/* Shared: keeps the layout intact if a photo ever fails to load. */
document.addEventListener('error',e=>{
  if(e.target.tagName==='IMG'){ e.target.style.background='linear-gradient(135deg,#145079,#082940)'; e.target.alt=e.target.alt||''; }
},true);
