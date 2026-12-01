/* Contact form validation (no backend yet: opens the visitor's mail app) */
(function(){
  document.querySelectorAll('.qa-toggle').forEach(button=>{
    button.addEventListener('click',()=>{
      const item=button.closest('.qa');
      const answer=item.querySelector('.qa-answer');
      const open=item.classList.toggle('open');
      button.setAttribute('aria-expanded',open);
      answer.hidden=!open;
    });
  });

  const form=document.getElementById('contact-form');if(!form)return;
  const ok=document.getElementById('form-ok');
  const rules={name:v=>v.trim().length>=2||'Enter your full name.',email:v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)||'Enter a valid email address.',message:v=>v.trim().length>=10||'Write at least 10 characters.'};
  form.addEventListener('submit',e=>{
    e.preventDefault();let valid=true;
    Object.keys(rules).forEach(k=>{const el=form.elements[k],r=rules[k](el.value),box=el.closest('.f');box.classList.toggle('invalid',r!==true);box.querySelector('.err').textContent=r===true?'':r;if(r!==true)valid=false;});
    if(!valid){form.querySelector('.invalid input,.invalid textarea').focus();return;}
    const s=encodeURIComponent('[Odyssey] '+form.elements.subject.value),b=encodeURIComponent(form.elements.message.value+'\n\n— '+form.elements.name.value+' ('+form.elements.email.value+')');
    ok.classList.add('show');form.reset();location.href=`mailto:odyssey.ph@gmail.com?subject=${s}&body=${b}`;
  });
})();
