// Keep one record per set so saving in a second tab cannot replace the first tab's work.
const vocabularyPrefix = 'marble-race.vocab.v1:';

function isVocabularySet(set) {
  if (set?.format === 2) {
    return typeof set.title === 'string' && typeof set.source === 'string' &&
      set.source.length <= 100000 && Number.isInteger(set.count) && set.count > 0 && set.count <= 200;
  }
  return typeof set?.title === 'string' && Array.isArray(set.items) &&
    set.items.length >= 4 && set.items.every(item =>
      typeof item?.word === 'string' && typeof item.def === 'string');
}

function readVocabularyBackup(id) {
  try {
    const set = JSON.parse(localStorage.getItem(vocabularyPrefix + id));
    return isVocabularySet(set) ? set : null;
  } catch {
    return null;
  }
}

function storeVocabularyBackup(id, set) {
  try {
    localStorage.setItem(vocabularyPrefix + id, JSON.stringify(set));
    return true;
  } catch {
    return false;
  }
}

function parseVocabulary(title, raw) {
  if (!title.trim()) throw new Error('Enter a set title first.');
  const items = [];
  for (const [index, line] of raw.split(/\r?\n/).entries()) {
    if (!line.trim()) continue;
    // Prefer spaced separators so "ice-cream - a frozen dessert" stays intact.
    const text = line.trim();
    const separator = /\s+[-–—]\s+|[\t:–—]/.exec(text) || /-/.exec(text);
    const word = separator && text.slice(0, separator.index).trim();
    const def = separator && text.slice(separator.index + separator[0].length).trim();
    if (!word || !def) {
      throw new Error(`Check line ${index + 1}. Use “Word - Definition” with both parts filled in.`);
    }
    items.push({ word, def });
  }
  if (items.length < 4) throw new Error('Enter at least four word and definition pairs, one per line.');
  return { title: title.trim(), items };
}
