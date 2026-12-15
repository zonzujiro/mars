const field=document.querySelector('[name=q]'), select=document.querySelector('select'), results=document.querySelector('#results');
const params=new URLSearchParams(location.search);
const old=['','sector','sector','sector','sector','groups','people','science','mutants','places','','mutants','events'];
field.value=params.get('q')||'';
select.value=params.get('cat')||old[Number(location.hash.split('section-')[1])]||'';
const norm=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'').replace(/x/g,'х');
const entries=book.map(([url,title,cat,group,text,aliases])=>({url,title,cat,group,text,key:norm(title),aliases:aliases.split('|').map(norm),content:norm(text)}));
function render(){
 const q=norm(field.value),cat=select.value;
 const state=new URLSearchParams();
 if(field.value)state.set('q',field.value);
 if(cat)state.set('cat',cat);
 if(location.protocol!=='file:')history.replaceState(null,'',location.pathname+(state.size?'?'+state:''));
 results.replaceChildren();
 let count=0;
 const direct=e=>e.key.includes(q)||e.aliases.some(a=>a.includes(q));
 const options=Array.from(select.options).slice(1);
 if(q)options.unshift({value:'direct',text:'Назви та позивні'});
 for(const option of options){
  const first=option.value==='direct';
  if(!first&&cat&&option.value!==cat)continue;
  const list=entries.filter(e=>(!cat||cat===e.cat)&&(first?direct(e):e.cat===option.value&&(!q||!direct(e)&&(e.content.includes(q)||norm(e.group).includes(q)))));
  if(!list.length)continue;
  count+=list.length;
  const title=document.createElement('h2'), shelf=document.createElement('div');
  title.textContent=option.text;
  shelf.className='shelf';
  results.append(title,shelf);
  for(const e of list){
   const a=document.createElement('a');
   a.href=e.url;
   a.textContent=e.title;
   if(e.group){const small=document.createElement('small');small.textContent=e.group;a.append(small)}
   if(q){
    const snip=document.createElement('small');
    const pos=e.text.toLowerCase().indexOf(field.value.trim().toLowerCase());
    const start=Math.max(0,pos-40);
    snip.textContent=(start?'…':'')+e.text.slice(start,start+130)+(start+130<e.text.length?'…':'');
    a.append(snip);
   }
   shelf.append(a);
  }
 }
 document.querySelector('#total').textContent=count?'Статей у добірці — '+count:'Збігів немає. Скороти запит або вибери всі розділи.';
}
field.oninput=select.onchange=render;
field.form.onsubmit=event=>{event.preventDefault();render()};
render();
