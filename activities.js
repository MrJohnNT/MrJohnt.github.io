'use strict';
const Activities = (() => {
  const names = {
    mc: 'Multiple choice', tf: 'True or false', blank: 'Fill in the blank',
    match: 'Match words and definitions', spell: 'Spelling', meaning: 'Synonyms and antonyms',
    finish: 'Sentence completion', read: 'Reading comprehension', grammar: 'Grammar correction',
    scramble: 'Word scramble', hang: 'Hangman', memory: 'Memory matching', search: 'Word search',
    cross: 'Crossword', odd: 'Odd one out', guess: 'Guess the word',
    sentence: 'Sentence scramble', missing: 'Missing letters'
  };
  const clean = s => s.normalize('NFKC').replace(/[’‘]/g, "'").trim().toLowerCase()
    .replace(/\s+/g, ' ').replace(/[.!?]+$/, '');
  const key = s => clean(s).replace(/&/g, 'and').replace(/[^a-z]/g, '');
  const headings = new Map(Object.entries(names).map(([id, name]) => [key(name), id]));
  for (const [name, type] of Object.entries({
    mcq:'mc', truefalse:'tf', fillintheblanks:'blank', matching:'match', matchwordswithdefinitions:'match',
    synonym:'meaning', antonym:'meaning', synonyms:'meaning', antonyms:'meaning',
    synonymsantonyms:'meaning', memory:'memory', reading:'read'
  })) headings.set(name, type);

  function mix(list) {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function shuffled(list) {
    const out = mix(list);
    if (out.every((v, i) => v === list[i])) out.push(out.shift());
    return out;
  }

  // Generate the puzzle once on the host. Every player receives the same layout.
  function searchGrid(words) {
    const n = Math.max(7, words.length + 1, ...words.map(w => w.length));
    const grid = Array(n * n).fill('');
    const directions = [[0,1],[1,0],[1,1]];
    const order = [...words].sort((a,b) => b.length - a.length);
    let complete = true;
    for (const word of order) {
      let placed = false;
      for (const start of mix(grid.map((_, i) => i))) {
        for (const [dy, dx] of mix(directions)) {
          const y = Math.floor(start / n), x = start % n;
          if (x + dx * (word.length-1) >= n || y + dy * (word.length-1) >= n) continue;
          const cells = Array.from(word, (_,i) => start + (dy*n+dx)*i);
          if (!cells.every((c,i) => !grid[c] || grid[c] === word[i])) continue;
          cells.forEach((cell, i) => grid[cell] = word[i]);
          placed = true;
          break;
        }
        if (placed) break;
      }
      if (!placed) { complete = false; break; }
    }
    if (!complete) {
      grid.fill('');
      mix(words).forEach((word,y) => [...word].forEach((c,x) => grid[y*n+x] = c));
    }
    return { n, letters: grid.map(c => c || String.fromCharCode(65 + Math.floor(Math.random()*26))).join('') };
  }

  // Place connected across/down entries. Disallow side-by-side runs and accidental words.
  function crossword(pairs) {
    const board = new Map(), placed = [];
    let budget = 1500;
    const at = (x,y) => x + ',' + y;
    function fit(index,x,y,dx,dy) {
      const [word,clue] = pairs[index];
      if (board.has(at(x-dx,y-dy)) || board.has(at(x+word.length*dx,y+word.length*dy))) return;
      const cells = [], fresh = [];
      for (let i = 0; i < word.length; i++) {
        const a = x+i*dx, b = y+i*dy, id = at(a,b);
        const old = board.get(id);
        if (old) {
          if (old.c !== word[i] || old.dx === dx) return;
        } else {
          if (board.has(at(a-dy,b-dx)) || board.has(at(a+dy,b+dx))) return;
          fresh.push({id, x:a,y:b, c:word[i],dx});
        }
        cells.push(id);
      }
      if (!fresh.length) return;
      const all = [...board.values(), ...fresh];
      const xs = all.map(c=>c.x), ys = all.map(c=>c.y);
      if (Math.max(...xs)-Math.min(...xs) >= 13 || Math.max(...ys)-Math.min(...ys) >= 13) return;
      return {index,word,clue,x,y,dx,dy,cells,fresh};
    }
    function place(left) {
      if (!left.length) return true;
      if (--budget < 0) return false;
      const candidates = [];
      for (const index of left) {
        if (!placed.length) { candidates.push(fit(index,0,0,1,0)); continue; }
        for (const cell of board.values()) {
          const dx = 1-cell.dx, dy = cell.dx;
          for (let i=0; i<pairs[index][0].length; i++) {
            if (cell.c !== pairs[index][0][i]) continue;
            const option=fit(index,cell.x-i*dx,cell.y-i*dy,dx,dy);
            if (option) candidates.push(option);
          }
        }
      }
      for (const entry of candidates) {
        if (budget < 0) break;
        placed.push(entry);
        entry.fresh.forEach(c=>board.set(c.id,c));
        if (place(left.filter(i=>i!==entry.index))) return true;
        entry.fresh.forEach(c=>board.delete(c.id));
        placed.pop();
      }
      return false;
    }
    if (!place(pairs.map((_,i)=>i).sort((a,b)=>pairs[b][0].length-pairs[a][0].length))) return null;
    const xs = [...board.values()].map(c=>c.x), ys = [...board.values()].map(c=>c.y);
    const left = Math.min(...xs), top = Math.min(...ys), width = Math.max(...xs)-left+1;
    const pos = id => (board.get(id).y-top)*width + board.get(id).x-left;
    const starts = [...new Set(placed.map(e=>pos(e.cells[0])))].sort((a,b)=>a-b);
    return {width,height:Math.max(...ys)-top+1,entries:placed.map(e => ({
      word:e.word, clue:e.clue, cells:e.cells.map(pos), number:starts.indexOf(pos(e.cells[0]))+1,
      direction:e.dx ? 'Across' : 'Down'
    })).sort((a,b)=>a.number-b.number)};
  }

  function parse(source) {
    if (source.length > 100000) throw new Error('Split this lesson into files of at most 100,000 characters.');
    const blocks = [], rounds = [];
    let title = '', block;
    function check(ok, line, message) {
      if (!ok) throw new Error('Line ' + line + ' — ' + message);
    }
    for (const [i,raw] of source.split(/\r\n?|\n/).entries()) {
      let text = raw.trim().replace(/^\*\*(.+)\*\*$/, '$1');
      if (!text || /^```(txt|text|plaintext)?$/i.test(text)) continue;
      const line = i+1;
      if (!block && /^title\s*:/i.test(text)) {
        check(!title,line,'Use a single title.');
        title = text.slice(text.indexOf(':')+1).trim();
        continue;
      }
      if (text.startsWith('[')) {
        const header = text.match(/^\[([^\]]+)\]$/);
        const type = header && headings.get(key(header[1]));
        check(type,line,'Unknown heading. Use a heading from the example.');
        block = {type,line,rows:[],heading:key(header[1])};
        blocks.push(block);
        continue;
      }
      check(block,line,'Put an activity heading such as [Multiple choice] above this line.');
      check(text.length<=3000,line,'Keep each line under 3,000 characters.');
      block.rows.push({text,line});
    }
    check(blocks.length,1,'Add an activity heading and at least one question.');
    for (const {type,line,rows,heading} of blocks) {
      check(rows.length,line,'Add content below ['+names[type]+'].');
      const add = q => { check(rounds.length < 200,line,'Split the lesson into sets of up to 200 rounds.'); rounds.push({type,...q}); };
      const distinct = list => new Set(list.map(clean)).size === list.length;
      const letters = w => /^[A-Za-z]{2,12}$/.test(w);
      const fields = row => {
        const parts = row.text.split('|').map(s=>s.trim());
        check(parts.every(Boolean),row.line,'Fill in the empty part next to the | separator.');
        return parts;
      };
      if (['match','memory','cross'].includes(type)) {
        const max = type==='memory'?6:8;
        check(rows.length>=2 && rows.length<=max,line,'Use 2–'+max+' pairs in this section. Repeat the heading for another board.');
        const pairs = rows.map(row=>{
          const p = fields(row);
          check(p.length===2,row.line,'Use word | clue or definition.');
          if (type==='cross') {
            check(letters(p[0]),row.line,'Use a crossword word with 2–12 English letters.');
            p[0] = p[0].toUpperCase();
          }
          return p;
        });
        check(distinct(pairs.map(p=>p[0])) && distinct(pairs.map(p=>p[1])),line,'Use distinct words and clues.');
        if (type==='cross') {
          const grid=crossword(pairs);
          check(grid,line,'These words do not fit together. Choose words that share letters or split the puzzle.');
          add({word:'Solve the crossword',grid});
        } else add({word:type==='memory'?'Find the matching pairs':'Match each word to its meaning',
          pairs,order:shuffled(pairs.map((_,i)=>i))});
        continue;
      }
      if (type==='search') {
        const words = rows.flatMap(row=>row.text.split(/[,|]/)).map(s=>s.trim().toUpperCase());
        check(words.length>=1 && words.length<=10 && words.every(letters) && distinct(words),line,
          'Use 1–10 different words of 2–12 English letters, separated by commas.');
        add({word:'Find the hidden words',words,grid:searchGrid(words)});
        continue;
      }
      let passage = '';
      for (const row of rows) {
        const at = row.line;
        if (type==='read' && /^passage\s*:/i.test(row.text)) {
          check(!passage && row===rows[0],at,'Start a new [Reading comprehension] section for another passage.');
          passage = row.text.slice(row.text.indexOf(':')+1).trim();
          check(passage && rows.length>1,at,'Include a passage and a question below it.');
          continue;
        }
        const p = fields(row);
        function choice(word, opts, extra={}) {
          check(opts.length>=2 && opts.length<=4 && distinct(opts),at,'Give 2–4 different choices, with the correct answer first.');
          const options = mix(opts);
          add({word,options,correctIndex:options.indexOf(opts[0]),...extra});
        }
        if (type==='mc' || type==='odd') {
          check(p.length >= (type==='odd'?4:3),at,'Use question | correct choice | other choice | other choice.');
          choice(p[0],p.slice(1));
        } else if (type==='tf') {
          check(p.length===2 && /^(true|false|t|f)$/i.test(p[1]),at,'Use statement | True or statement | False.');
          add({word:p[0], options:['True','False'],correctIndex:/^t/i.test(p[1])?0:1});
        } else if (type==='meaning') {
          if (/^(synonyms?|antonyms?)$/.test(heading)) p.unshift(heading);
          check(p.length>=3 && /^(synonyms?|antonyms?)$/i.test(p[0]),at,'Use synonym or antonym | word | answer, with optional wrong choices.');
          const word = (/^s/i.test(p[0])?'Which word means the same as ':'Which word means the opposite of ')+'“'+p[1]+'”?';
          if (p.length===3) add({word,answer:p[2]}); else choice(word,p.slice(2));
        } else if (['blank','finish','grammar','read'].includes(type)) {
          if (type==='read') check(passage,at,'Start this section with Passage: followed by the story on one line.');
          check(p.length>=2,at,'Use prompt | correct answer.');
          if (type==='blank') check(/_+/.test(p[0]),at,'Mark the gap with ___.');
          const extra = passage?{passage}:{};
          if (p.length===2) add({word:p[0],answer:p[1],...extra}); else choice(p[0],p.slice(1),extra);
        } else if (type==='sentence') {
          const pieces = p[0].split(/\s+/);
          check(p.length===1 && pieces.length<=20 && new Set(pieces).size>=2,at,'Use one complete sentence of 2–20 words.');
          add({word:'Put the words in order',answer:p[0],tiles:shuffled(pieces)});
        } else {
          check(p.length<=2,at,'Use word | clue.');
          const [answer,hint] = p;
          if (type==='guess' || type==='spell') {
            check(hint,at,'Add a clue after the word, separated by |.');
            add({word:hint,answer});
          } else {
            check(letters(answer),at,'Use a word with 2–12 English letters and an optional clue.');
            const upper = answer.toUpperCase();
            const q = {answer:upper,word:hint || ({scramble:'Unscramble the letters',hang:'Guess the hidden word',missing:'Complete the word'})[type]};
            if (type==='scramble') {
              check(new Set(upper).size>1,at,'Choose a word with different letters.');
              q.tiles = shuffled([...upper]);
            }
            if (type==='missing') q.mask = [...upper].map((c,i)=>i%2?'_':c).join('');
            add(q);
          }
        }
      }
    }
    return {title,rounds};
  }
  function prepare(title,source) {
    if (!/^\s*\[/m.test(source)) {
      const named=source.match(/^\s*Title\s*:\s*([^\r\n]+)\r?\n/i);
      if (source.includes('|')) throw new Error('Add a heading like [Multiple choice] before the first question.');
      return parseVocabulary(title.trim() || named?.[1] || '', named?source.slice(named[0].length):source);
    }
    const parsed = parse(source);
    title = title.trim() || parsed.title;
    if (!title) throw new Error('Enter a set title or start your text with Title: and a name.');
    return {title,format:2,source,count:parsed.rounds.length};
  }
  function compile(set) {
    if (set.format===2) return parse(set.source).rounds;
    const all = set.items.map(item=>item.def);
    return set.items.map(({word,def})=>{
      const options = mix([def,...mix(all.filter(x=>x!==def)).slice(0,3)]);
      return {type:'mc',word,options,correctIndex:options.indexOf(def)};
    });
  }
  return {names,clean,mix,parse,prepare,compile};
})();
