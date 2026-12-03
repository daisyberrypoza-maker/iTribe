// Story audience for the story editor and the text story composer.
// Order of the tap cycle: Everyone -> Friends -> Close friends -> Everyone.
export const STORY_AUDIENCE_LABEL = { public: 'Everyone', friends: 'Friends', close_friends: 'Close friends' };

export function nextStoryAudience(current) {
  if (current === 'public') return 'friends';
  if (current === 'friends') return 'close_friends';
  return 'public';
}
