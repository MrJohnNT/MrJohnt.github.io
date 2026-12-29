'use strict';
// One renderer for the classroom display, student devices and the private practice preview.
const Rounds = (() => {
  function el(tag, cls='', text='') {
    const node = document.createElement(tag);
    node.className = cls;
    node.textContent = text;
    return node;
  }
  function button(text, action, cls='') {
    const node = el('button',cls,text);
    node.type = 'button';
    node.addEventListener('click',action);
    return node;
  }
  function render(root,q,done) {
    root.replaceChildren();
    const play = Boolean(done);
    let finished = false;
    function submit(correct) {
      if (!play || finished) return;
      finished = true;
      for (const item of root.querySelectorAll('button,input')) item.disabled = true;
      done(correct);
    }
    const note = el('p','act-note');
    note.setAttribute('role','status');
    if (q.passage) root.append(el('p','act-passage',q.passage));
    root.append(el('h2','act-question',q.word));
    if (q.options) {
      const row = el('div','act-options');
      q.options.forEach((option,i)=>{
        const label = 'ABCD'[i]+'. '+option;
        const cls = 'act-option option-'+i;
        row.append(play ? button(label,()=>submit(i===q.correctIndex),cls) : el('div',cls,label));
      });
      root.append(row);
    } else if (q.tiles) {
      const sentence = q.type==='sentence';
      const pool = el('div','act-tiles'), tray = el('div','act-tiles act-tray');
      const chosen = [];
      const check = button('Check answer',()=>submit(chosen.map(i=>q.tiles[i]).join(sentence?' ':'')===q.answer.replace(/\s+/g,' ')),'act-primary');
      const draw = ()=>{
        pool.replaceChildren(); tray.replaceChildren();
        q.tiles.forEach((text,i)=>{
          const tile = play ? button(text,()=>{chosen.push(i);draw()}) : el('span','',text);
          tile.disabled = chosen.includes(i);
          pool.append(tile);
        });
        chosen.forEach((i,pos)=>tray.append(button(q.tiles[i],()=>{chosen.splice(pos,1);draw()})));
        if (!chosen.length) tray.append(el('span','act-tip','Tap tiles below to begin'));
        check.disabled = chosen.length!==q.tiles.length;
      };
      draw();
      if (play) root.append(el('p','act-tip','Tap a chosen tile to return it.'),tray);
      root.append(pool);
      if (play) root.append(check);
    } else if (q.type==='hang') {
      const found = new Set();
      const masked = el('div','act-mask'), keys=el('div','act-keyboard');
      const lives=el('div','act-lives');
      let remaining=6;
      const update=()=>{
        masked.textContent=[...q.answer].map(c=>found.has(c)?c:'_').join(' ');
        lives.textContent='♥ '.repeat(remaining)+'  '+remaining+' misses left';
      };
      update();
      root.append(masked);
      if (play) {
        for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
          const key=button(letter,()=>{
            key.disabled=true;
            const hit=q.answer.includes(letter);
            key.classList.add(hit?'act-good':'act-bad');
            if (hit) found.add(letter); else remaining--;
            update();
            if (!masked.textContent.includes('_')) submit(true);
            else if (!remaining) submit(false);
          });
          keys.append(key);
        }
        root.append(lives,keys);
      } else root.append(el('p','act-tip','Choose letters on your device. You have six misses.'));
    } else if (q.type==='memory' || q.type==='match') {
      const memory=q.type==='memory';
      const area=el('div',memory?'act-memory':'act-match');
      const a=q.pairs.map(([text],i)=>({i,text,side:0}));
      const b=q.pairs.map(([,text],i)=>({i,text,side:1}));
      const right=q.order.map(i=>b[i]);
      const deck=memory ? Activities.mix([...a,...b]) : a.flatMap((v,i)=>[v,right[i]]);
      let first=null, busy=false, total=0;
      deck.forEach((card,i)=>{
        const back=String(i+1);
        if (!play) {area.append(el('span','act-card',memory?back:card.text));return;}
        const node=button(memory?back:card.text,()=>{
          if (busy || node.disabled) return;
          if (first && !memory && first.card.side===card.side) {
            first.node.classList.remove('act-select');
            if(first.node===node) {first=null;return;}
            first=null;
          }
          if (first?.node===node) return;
          node.textContent=card.text;
          node.classList.add('act-select');
          if (!first) {first={node,card};return;}
          const both=[first.node,node];
          if (first.card.i===card.i && first.card.side!==card.side) {
            both.forEach(n=>{n.disabled=true;n.classList.remove('act-select');n.classList.add('act-good')});
            first=null;
            note.textContent=++total+' of '+q.pairs.length+' pairs found';
            if (total===q.pairs.length) submit(true);
          } else {
            busy=true;
            note.textContent='Try another pair.';
            setTimeout(()=>{
              both.forEach(n=>{n.classList.remove('act-select');if(memory)n.textContent=n.dataset.back});
              first=null; busy=false;
            },memory?1050:500);
          }
        },'act-card');
        node.dataset.back=back;
        area.append(node);
      });
      root.append(el('p','act-tip',memory?'Flip two cards to match each word with its meaning.':'Choose one item from each column.'),area);
    } else if (q.type==='search') {
      const {n,letters}=q.grid;
      const grid=el('div','act-grid act-search'),list=el('div','act-tiles');
      grid.style.setProperty('--cols',n);
      const targets=new Map(q.words.map(w=>[w,el('span','',w)]));
      const cells=[];
      let start=null, remaining=targets.size;
      function pick(end) {
        if (start===null) {start=end;cells[start].classList.add('act-select');return;}
        const first=start;
        cells[first].classList.remove('act-select');start=null;
        if (first===end) return;
        const dx=end%n-first%n,dy=Math.floor(end/n)-Math.floor(first/n);
        if (dx && dy && Math.abs(dx)!==Math.abs(dy)) {note.textContent='Choose a straight line.';return;}
        const step=Math.sign(dx)+n*Math.sign(dy);
        const line=Array.from({length:Math.max(Math.abs(dx),Math.abs(dy))+1},(_,i)=>first+i*step);
        const word=line.map(i=>letters[i]).join('');
        const target=targets.get(word)||targets.get([...word].reverse().join(''));
        if (!target || target.classList.contains('act-good')) {note.textContent='Find another word.';return;}
        line.forEach(i=>cells[i].classList.add('act-good'));
        target.classList.add('act-good');
        note.textContent='Found '+target.textContent+'!';
        if (!--remaining) submit(true);
      }
      [...letters].forEach((c,i)=>{
        const cell=play?button(c,()=>pick(i)):el('span','',c);
        cells.push(cell);grid.append(cell);
      });
      list.append(...targets.values());
      root.append(el('p','act-tip','Tap the first and last letter. Look across, down or diagonally.'),list,grid);
    } else if (q.type==='cross') {
      const {width,height,entries}=q.grid;
      const grid=el('div','act-grid act-cross');
      grid.style.setProperty('--cols',width);
      const boxes=new Map(), labels=el('div','act-clues');
      let active=entries[0];
      function highlight(entry) {
        active=entry;
        for(const [i,input] of boxes) input.parentElement.classList.toggle('act-highlight',entry.cells.includes(i));
      }
      for (let i=0;i<width*height;i++) {
        const run=entries.filter(e=>e.cells.includes(i));
        const box=el('div',run.length?'act-square':'act-space');
        if (run.length) {
          const start=run.find(e=>e.cells[0]===i);
          if (start) box.append(el('small','',start.number));
          if (play) {
            const input=el('input');
            input.maxLength=1; input.autocomplete='off'; input.spellcheck=false;
            input.setAttribute('aria-label',run.map(e=>e.number+' '+e.direction+', letter '+(e.cells.indexOf(i)+1)).join(' / '));
            input.addEventListener('focus',()=>{
              if (!run.includes(active)) highlight(run[0]);
              input.select();
            });
            input.addEventListener('input',()=>{
              input.value=input.value.toUpperCase().replace(/[^A-Z]/g,'').slice(-1);
              const next=active.cells[active.cells.indexOf(i)+1];
              if (input.value && next!==undefined) boxes.get(next).focus();
            });
            input.addEventListener('keydown',e=>{
              if(e.key==='Backspace' && !input.value) boxes.get(active.cells[active.cells.indexOf(i)-1])?.focus();
            });
            boxes.set(i,input);box.append(input);
          }
        }
        grid.append(box);
      }
      for(const entry of entries) {
        const label=entry.number+' '+entry.direction+' · '+entry.clue+' ('+entry.word.length+')';
        labels.append(play?button(label,()=>{highlight(entry);boxes.get(entry.cells[0]).focus()}):el('div','',label));
      }
      root.append(grid,labels);
      if (play) {
        highlight(active);
        root.append(button('Check crossword',()=>{
          if ([...boxes.values()].some(b=>!b.value)) {note.textContent='Fill every square first.';return;}
          submit(entries.every(e=>e.cells.map(i=>boxes.get(i).value).join('')===e.word));
        },'act-primary'));
      }
    } else {
      if (q.mask) root.append(el('div','act-mask',[...q.mask].join(' ')));
      const hint=({grammar:'Rewrite the sentence correctly.',spell:'Spell the word from the clue.',missing:'Type the complete word.',finish:'Type the missing ending.',blank:'Type the missing word or words.'})[q.type] || 'Type your answer.';
      root.append(el('p','act-tip',hint));
      if (play) {
        const form=el('form','act-typing'),input=el('input');
        input.placeholder='Your answer';input.autocomplete='off';input.spellcheck=false;input.required=true;
        input.setAttribute('autocorrect','off');input.setAttribute('aria-label','Your answer');
        const check=el('button','act-primary','Submit answer');check.type='submit';
        form.addEventListener('submit',event=>{
          event.preventDefault();
          if (input.value.trim()) submit(q.answer.split(' / ').some(a=>Activities.clean(a)===Activities.clean(input.value)));
        });
        form.append(input,check);root.append(form);
      }
    }
    root.append(note);
  }
  function solution(q) {
    if (q.options) return q.options[q.correctIndex];
    if (q.pairs) return q.pairs.map(pair=>pair.join(' = ')).join(' · ');
    if (q.words) return q.words.join(', ');
    if (q.grid) return q.grid.entries.map(e=>e.number+' '+e.direction+' '+e.word).join(' · ');
    return q.answer;
  }
  return {render,solution};
})();
