-- Migration 050: story audience for close friends (stage 2 of close friends).
-- closeFriendsOnly = 1 means the story is visible only to the author's close friends
-- (who must also be accepted friends). Existing rows default to 0, so nothing changes for them.
-- Run by the repository owner after review; not applied by this change.
ALTER TABLE posts ADD COLUMN closeFriendsOnly BOOLEAN NOT NULL DEFAULT FALSE;
