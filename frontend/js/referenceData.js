import { apiRequest } from './api.js';

let cachedBoards = null;
let cachedYears = null;
let cachedSubjects = null;

export async function loadBoards() {
  if (!cachedBoards) {
    const data = await apiRequest('/reference/boards', { auth: false });
    cachedBoards = data.boards || [];
  }
  return cachedBoards;
}

export async function loadAcademicYears(boardId = null) {
  if (!cachedYears) {
    const data = await apiRequest('/reference/academic-years', { auth: false });
    cachedYears = data.academicYears || [];
  }
  if (!boardId) return cachedYears;
  return cachedYears.filter((y) => y.board_id === boardId);
}

export async function loadSubjects({ boardId = null, classNumber = null } = {}) {
  if (!cachedSubjects) {
    const data = await apiRequest('/reference/subjects', { auth: false });
    cachedSubjects = data.subjects || [];
  }
  return cachedSubjects.filter((s) => {
    const boardOk = !boardId || s.board_id === boardId;
    const classOk = !classNumber || (classNumber >= s.min_class && classNumber <= s.max_class);
    return boardOk && classOk;
  });
}

export async function loadProfile() {
  const data = await apiRequest('/profile');
  return data.profile || null;
}
