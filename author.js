'use strict';
(() => {
  const get=id=>document.getElementById(id);
  const source=get('vocabInput'),title=get('setTitle'),summary=get('detected'),file=get('lessonFile');
  const modal=get('lessonPreview'),picker=get('roundPicker'),result=get('previewResult');
  let rounds=[],timer;
  const sample=get('lessonExample').textContent.trim();
  const prompt=`Create a classroom activity set in English from the words, topic, or photo I provide. Use the grade and activity types I request. If I haven't given the material, grade or types, ask for the missing information first. Ignore any personal details in a photo. Keep the English level appropriate for my ESL students.

Output plain text only, beginning with Title: and a short title. Use the exact bracketed headings shown in the format examples. Include ONLY the sections I request. Repeat a heading to start another board. Do not number the lines. Use one line for each question. Do not include explanations, bullets, markdown tables or an extra answer key.

Rules
- Use | between fields. For questions with choices, write the question, then the correct answer FIRST, then 1 to 3 distinct wrong answers. The game shuffles them. Odd one out needs at least 3 choices. True or false takes just True or False.
- For blanks (___), sentence completion, reading and grammar correction use prompt | answer for typing. Separate alternative accepted answers with " / ". Add wrong choices after the correct answer for a multiple choice version. For reading, write Passage: and the entire passage on one line before its questions.
- For synonyms and antonyms, start each line with synonym or antonym, then | word | answer and optional wrong choices.
- For spelling and guess the word use word | clue. Do not give away the answer in the clue.
- For matching use 2–8 unique word | definition pairs per board, memory 2–6. Give each pair an unambiguous match.
- For crossword give 2–6 word | clue pairs that share letters and can cross. For word search list up to 10 different words separated by commas.
- For crossword, word search, hangman, missing letters and word scramble, use English words with 2–12 letters only. Give the COMPLETE correctly spelled words. The game builds the puzzles. Sentence scramble needs a correct sentence of 2–20 words.
- Keep the combined set under 200 rounds. Check each answer for accuracy.

Format examples only. Replace these with my content.
${sample}`;
  get('promptText').value=prompt;
  get('copyPrompt').addEventListener('click',async()=>{
    try {
      await navigator.clipboard.writeText(prompt);
      get('promptStatus').textContent='Prompt copied. Paste it into ChatGPT with your photo or words, grade and activity choices.';
    } catch {
      get('formatHelp').open=true;
      get('promptText').focus();get('promptText').select();
      get('promptStatus').textContent='Copy the selected prompt below.';
    }
  });
  function inspect() {
    if(!source.value.trim()){
      summary.textContent='Mix activities in any order, or paste at least four word and definition pairs.';
      summary.dataset.state='';return;
    }
    try {
      const parsed=/^\s*\[/m.test(source.value)?Activities.parse(source.value):null;
      const count=parsed?parsed.rounds.length:Activities.prepare('Preview',source.value).items.length;
      const types=[...new Set(parsed?parsed.rounds.map(q=>q.type):['mc'])];
      const label=title.value.trim()||parsed?.title;
      summary.textContent=(label?label+' · ':'')+count+' round'+(count===1?'':'s')+' · '+types.map(t=>Activities.names[t]).join(', ');
      summary.dataset.state='ready';
    } catch(e) {
      summary.textContent=e.message;summary.dataset.state='error';
    }
  }
  for(const input of [source,title]) input.addEventListener('input',()=>{
    get('setStatus').textContent='';
    clearTimeout(timer);timer=setTimeout(inspect,240);
  });
  get('chooseFile').addEventListener('click',()=>file.click());
  file.addEventListener('change',async()=>{
    const selected=file.files[0];
    if(!selected)return;
    file.value='';
    try {
      if (!/\.txt$/i.test(selected.name) || selected.size>400000) throw new Error('Choose a plain .txt file up to 400 KB.');
      const text=(await selected.text()).replace(/^\uFEFF/,'');
      if (!text.trim() || text.includes('\u0000')) throw new Error('Choose a nonempty UTF-8 text file.');
      const named=/^\s*Title\s*:\s*(.+)$/im.test(text);
      if ((source.value.trim() || (named && title.value.trim())) && !confirm('Replace the text in this form with the file? Your saved sets will stay unchanged.'))return;
      if (named) title.value='';
      source.value=text;get('setStatus').textContent='';inspect();
    } catch(e) {get('setStatus').textContent=e.message;}
  });
  function show(index) {
    const q=rounds[index];
    picker.value=String(index);
    get('previousRound').disabled=index===0;
    get('nextRound').textContent=index===rounds.length-1?'Finish':'Next';
    result.textContent='';
    get('previewKey').open=false;
    get('keyText').textContent=Rounds.solution(q);
    Rounds.render(get('previewActivity'),q,correct=>{
      result.dataset.right=String(correct);
      result.textContent=correct?'Correct!':'Answer — '+Rounds.solution(q);
    });
    modal.scrollTop=0;
  }
  function preview(text,override) {
    try {
      const set=Activities.prepare(override||'Practice preview',text);
      rounds=Activities.compile(set);
      get('previewTitle').textContent=override || (/^\s*Title\s*:\s*(.+)$/im.exec(text)?.[1]) || 'Practice preview';
      picker.replaceChildren(...rounds.map((q,i)=>new Option((i+1)+' of '+rounds.length+' · '+Activities.names[q.type],i)));
      show(0);modal.showModal();
    } catch(e) {get('setStatus').textContent=e.message;}
  }
  get('sampleLesson').addEventListener('click',()=>preview(sample,'Example · A day at the park'));
  get('previewSet').addEventListener('click',()=>preview(source.value,title.value.trim()));
  picker.addEventListener('change',()=>show(Number(picker.value)));
  get('nextRound').addEventListener('click',()=>{
    if(+picker.value===rounds.length-1) modal.close();else show(+picker.value+1);
  });
  get('previousRound').addEventListener('click',()=>show(+picker.value-1));
  get('resetRound').addEventListener('click',()=>show(+picker.value));
  get('closePreview').addEventListener('click',()=>modal.close());
  document.addEventListener('set-form-cleared',inspect);
})();
