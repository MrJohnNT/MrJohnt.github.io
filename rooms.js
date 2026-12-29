// Preserve existing whole-grade IDs and use a distinct room per section.
const gradeRooms = ['grade1', 'grade2', 'grade3', 'grade4', 'grade5'];

function isClassRoom(id) {
  return /^grade[1-5]-[a-z]$/.test(id);
}

function roomName(id) {
  const [grade, section] = id.split('-');
  const number = grade.slice(5);
  return section ? `Class ${number}-${section.toUpperCase()}` : `Grade ${number}`;
}

function pageRoom(params) {
  const id = params.get('room') ?? 'grade1';
  if (gradeRooms.includes(id) || isClassRoom(id)) return id;
  // Stop before initializing or joining a room from an obsolete link.
  document.body.textContent = 'This room is unavailable. Please use a link for Grades 1–5.';
  throw new Error('Invalid classroom link');
}
