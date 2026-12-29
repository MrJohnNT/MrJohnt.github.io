const setMenu = document.getElementById('launchSet');
const setStatus = document.getElementById('setStatus');
const saveButton = document.getElementById('saveVocab');
const retryButton = document.getElementById('retryVocab');
const localSets = new Map();
const savingSets = new Set();
let cloudSets = new Map();
let cloudReady = false;
let lastRequest = 0;

function isLocalSet(id) {
  // Firebase listeners also receive unconfirmed writes. Only acknowledge a save
  // after the write promise resolves, even if the listener saw it earlier.
  return localSets.has(id) && (!cloudSets.has(id) || savingSets.has(id));
}

function updateRetry() {
  retryButton.hidden = !isLocalSet(setMenu.value) || savingSets.has(setMenu.value);
  retryButton.disabled = saveButton.disabled;
}

function renderSets(selected = setMenu.value) {
  const available = new Map([...localSets, ...cloudSets]);
  const choices = [];
  for (const [id, set] of available) {
    const label = isLocalSet(id) ? ' · this browser' : '';
    const size = set.format === 2 ? set.count + (set.count === 1 ? ' round' : ' rounds') : set.items.length + ' words';
    choices.push(new Option(`${set.title} (${size})${label}`, id));
  }
  if (!choices.length) choices.push(new Option(cloudReady ? 'No sets yet — create one below!' : 'Loading sets…', ''));
  setMenu.replaceChildren(...choices);
  if (available.has(selected)) setMenu.value = selected;
  updateRetry();
}

function loadSets() {
  setMenu.addEventListener('change', updateRetry);
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(vocabularyPrefix)) continue;
      const id = key.slice(vocabularyPrefix.length);
      const set = readVocabularyBackup(id);
      if (set) localSets.set(id, set);
    }
  } catch { /* Storage may be blocked. Cloud saving still works. */ }
  renderSets();
  const warning = document.getElementById('setWarning');
  function unavailable() {
    cloudReady = true;
    warning.textContent = 'Cannot load online sets. Browser backups are still available here.';
    renderSets();
  }
  try {
    db.ref('vocabSets').on('value', snapshot => {
      cloudReady = true;
      warning.textContent = '';
      cloudSets = new Map(Object.entries(snapshot.val() || {}).filter(([, set]) => isVocabularySet(set)));
      renderSets();
    }, unavailable);
  } catch { unavailable(); }
}

function saveVocabSet() {
  const title = document.getElementById('setTitle');
  const words = document.getElementById('vocabInput');
  let set;
  try {
    set = Activities.prepare(title.value, words.value);
  } catch (error) {
    setStatus.textContent = error.message;
    return;
  }
  // Reuse the same key for retries, including after refresh.
  const match = [...localSets].find(([id, saved]) =>
    isLocalSet(id) && saved.title === set.title && saved.source === set.source &&
    JSON.stringify(saved.items) === JSON.stringify(set.items));
  let id = match?.[0];
  if (!id) {
    // Allocate an ID without sending a write. Backups also work if the SDK did not load.
    try { id = db.ref('vocabSets').push().key; } catch { id = crypto.randomUUID(); }
  }
  return saveVocabulary(id, set, { title: title.value, words: words.value });
}

function retryVocabulary() {
  const id = setMenu.value;
  if (!isLocalSet(id)) return;
  saveButton.scrollIntoView({ block: 'nearest' });
  return saveVocabulary(id, localSets.get(id));
}

async function saveVocabulary(id, set, form) {
  if (savingSets.has(id)) {
    setStatus.textContent = 'This set is still waiting for Firebase. Keep this tab open to sync.';
    return;
  }
  const request = ++lastRequest;
  const name = '“' + set.title + '”';
  const local = localSets.has(id) || storeVocabularyBackup(id, set);
  if (local) localSets.set(id, set);
  savingSets.add(id);
  saveButton.disabled = true;
  renderSets(id);
  const backup = local ? name + ' saved in this browser.' : 'Browser backup unavailable. Keep your text.';
  setStatus.textContent = backup + ' Saving online…';
  const timer = setTimeout(() => {
    if (request !== lastRequest) return;
    saveButton.disabled = false;
    updateRetry();
    setStatus.textContent = backup + ' Still waiting for Firebase. Check your connection. Keep this tab open to sync.';
  }, 8000);
  try {
    await db.ref('vocabSets').child(id).set(set);
    cloudSets.set(id, set);
    if (request !== lastRequest) return;
    setStatus.textContent = name + ' saved online.' + (local ? ' A backup is in this browser.' : '');
    const title = document.getElementById('setTitle');
    const words = document.getElementById('vocabInput');
    if (form && title.value === form.title && words.value === form.words) {
      title.value = '';
      words.value = '';
      document.dispatchEvent(new Event('set-form-cleared'));
    }
  } catch (error) {
    cloudSets.delete(id);
    if (request !== lastRequest) return;
    const reason = /permission[_ -]?denied/i.test(error.code + ' ' + error.message)
      ? 'Firebase denied the save. Check database write permissions.'
      : 'Could not save online. Check your connection and try again.';
    setStatus.textContent = (local ? name + ' saved only in this browser. ' : 'Not saved. Your text is still here. ') + reason;
  } finally {
    clearTimeout(timer);
    savingSets.delete(id);
    if (request === lastRequest) saveButton.disabled = false;
    renderSets();
  }
}
