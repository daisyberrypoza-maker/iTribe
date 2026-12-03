-- Close friends (migration 049): each owner keeps a private list of people.
-- Stage 1 stores the list only. Story audience enforcement comes in a later change.
-- Run by the repository owner after review; not applied by this change.
CREATE TABLE IF NOT EXISTS close_friends (
  ownerId CHAR(36) NOT NULL,
  friendId CHAR(36) NOT NULL,
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (ownerId, friendId),
  INDEX close_friends_friend (friendId, ownerId)
);
