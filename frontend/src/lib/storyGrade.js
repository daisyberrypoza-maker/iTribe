// Viewer-side display grade for the story viewer. Display only: the media is never changed.
// The choice is a per-browser convenience, so every storage access is wrapped and falls back to the default.
export const STORY_GRADES = [
  { key: 'discover', label: 'Discover' },
  { key: 'warm', label: 'Warm' },
  { key: 'noir', label: 'Noir' },
  { key: 'soft', label: 'Soft' },
];
const STORAGE_KEY = 'itribe.storyGrade';

export function loadStoryGrade() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return STORY_GRADES.some((grade) => grade.key === saved) ? saved : null;
  } catch {
    return null;
  }
}

export function saveStoryGrade(key) {
  try { window.localStorage.setItem(STORAGE_KEY, key); } catch { /* private mode or blocked storage: keep the choice for this session only */ }
}

// The viewer's own choice wins; otherwise the story's stored preset, then the default look.
export function gradeFor(story, viewerChoice) {
  return viewerChoice || story?.filterPreset || 'discover';
}

export function nextStoryGrade(key) {
  const index = STORY_GRADES.findIndex((grade) => grade.key === key);
  return STORY_GRADES[(index + 1) % STORY_GRADES.length].key;
}
