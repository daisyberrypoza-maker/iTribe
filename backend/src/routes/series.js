const router = require('express').Router();
const { Op } = require('sequelize');
const {
  CreatorSeries, CreatorSeriesSeason, CreatorSeriesEpisode, SeriesFollow,
  EpisodeWatchProgress, Post, User, UserBlock,
} = require('../db');
const { requireAuth } = require('../middleware/auth');
const httpError = require('../utils/httpError');

router.use(requireAuth);

const clean = (value, max) => String(value || '').trim().slice(0, max);
const publishedEpisodeWhere = {
  status: 'published',
  [Op.or]: [{ releaseAt: null }, { releaseAt: { [Op.lte]: new Date() } }],
};

router.get('/', async (req, res, next) => {
  try {
    const blocked = await UserBlock.findAll({ where: { [Op.or]: [{ blockerId: req.user.id }, { blockedUserId: req.user.id }] }, attributes: ['blockerId', 'blockedUserId'] });
    const blockedIds = blocked.map((b) => b.blockerId === req.user.id ? b.blockedUserId : b.blockerId);
    const items = await CreatorSeries.findAll({
      where: { status: 'published', visibility: 'public', ownerId: { [Op.notIn]: blockedIds } },
      include: [{ model: User, as: 'creator', attributes: ['id', 'username', 'displayName', 'avatarUrl'] }],
      order: [['updatedAt', 'DESC']], limit: 50,
    });
    const ids = items.map((item) => item.id);
    const [seasons, follows] = await Promise.all([
      CreatorSeriesSeason.findAll({ where: { seriesId: { [Op.in]: ids } }, attributes: ['id', 'seriesId'] }),
      SeriesFollow.findAll({ where: { userId: req.user.id, seriesId: { [Op.in]: ids } }, attributes: ['seriesId'] }),
    ]);
    const counts = await CreatorSeriesEpisode.findAll({ where: { seasonId: { [Op.in]: seasons.map((s) => s.id) }, ...publishedEpisodeWhere }, attributes: ['seasonId'] });
    const seasonMap = new Map(seasons.map((s) => [s.id, s.seriesId]));
    const episodeCounts = {};
    for (const ep of counts) { const id = seasonMap.get(ep.seasonId); episodeCounts[id] = (episodeCounts[id] || 0) + 1; }
    res.json({ items: items.map((item) => ({ ...item.toJSON(), episodeCount: episodeCounts[item.id] || 0, isFollowing: follows.some((f) => f.seriesId === item.id) })) });
  } catch (error) { next(error); }
});

router.get('/mine', async (req, res, next) => {
  try {
    const items = await CreatorSeries.findAll({ where: { ownerId: req.user.id }, include: [{ model: CreatorSeriesSeason, as: 'seasons', include: [{ model: CreatorSeriesEpisode, as: 'episodes', include: [{ model: Post, as: 'post', attributes: ['id', 'mediaUrl', 'thumbUrl', 'viewCount'] }] }] }], order: [['updatedAt', 'DESC']] });
    res.json({ items });
  } catch (error) { next(error); }
});


router.get('/mine/videos', async (req, res, next) => {
  try {
    const items = await Post.findAll({ where: { authorId: req.user.id, kind: 'video', isStory: false, status: 'live', visibility: 'public' }, attributes: ['id', 'caption', 'mediaUrl', 'thumbUrl', 'viewCount', 'createdAt'], order: [['createdAt', 'DESC']], limit: 100 });
    res.json({ items });
  } catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  try {
    const title = clean(req.body.title, 140);
    const synopsis = clean(req.body.synopsis, 5000);
    if (title.length < 2) throw httpError(400, 'Series title must contain at least 2 characters');
    const owner = await User.findByPk(req.user.id, { attributes: ['id', 'termsAcceptedAt', 'isCreator'] });
    if (!owner?.isCreator) throw httpError(403, 'Enable Creator Studio before creating a series');
    if (!owner.termsAcceptedAt) throw httpError(428, 'Accept the Terms of Service before publishing');
    const series = await CreatorSeries.create({
      ownerId: req.user.id, title, synopsis,
      coverUrl: clean(req.body.coverUrl, 512) || null,
      genre: clean(req.body.genre, 60) || null,
      visibility: ['public', 'unlisted', 'private'].includes(req.body.visibility) ? req.body.visibility : 'private',
      status: 'draft',
    });
    res.status(201).json({ series });
  } catch (error) { next(error); }
});


router.patch('/:id', async (req, res, next) => {
  try {
    const series = await CreatorSeries.findOne({ where: { id: req.params.id, ownerId: req.user.id } });
    if (!series) throw httpError(404, 'Series not found');
    const update = {};
    if (req.body.title !== undefined) {
      const title = clean(req.body.title, 140);
      if (title.length < 2) throw httpError(400, 'Series title must contain at least 2 characters');
      update.title = title;
    }
    if (req.body.synopsis !== undefined) update.synopsis = clean(req.body.synopsis, 5000);
    if (req.body.coverUrl !== undefined) update.coverUrl = clean(req.body.coverUrl, 512) || null;
    if (req.body.genre !== undefined) update.genre = clean(req.body.genre, 60) || null;
    if (req.body.visibility !== undefined) {
      if (!['public', 'unlisted', 'private'].includes(req.body.visibility)) throw httpError(400, 'Invalid series visibility');
      update.visibility = req.body.visibility;
    }
    if (req.body.status !== undefined) {
      if (!['draft', 'published', 'archived'].includes(req.body.status)) throw httpError(400, 'Invalid series status');
      if (req.body.status === 'published' && !(await CreatorSeriesEpisode.count({ where: { status: 'published' }, include: [{ model: CreatorSeriesSeason, as: 'season', where: { seriesId: series.id } }] }))) {
        throw httpError(400, 'Publish at least one episode before publishing the series');
      }
      update.status = req.body.status;
    }
    await series.update(update);
    res.json({ series });
  } catch (error) { next(error); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const series = await CreatorSeries.findByPk(req.params.id, {
      include: [
        { model: User, as: 'creator', attributes: ['id', 'username', 'displayName', 'avatarUrl'] },
        { model: CreatorSeriesSeason, as: 'seasons', include: [{ model: CreatorSeriesEpisode, as: 'episodes', where: publishedEpisodeWhere, required: false, include: [{ model: Post, as: 'post', where: { status: 'live', isStory: false, kind: 'video', visibility: 'public' }, required: true, attributes: ['id', 'mediaUrl', 'thumbUrl', 'caption', 'viewCount'] }] }] },
      ],
      order: [[{ model: CreatorSeriesSeason, as: 'seasons' }, 'seasonNumber', 'ASC'], [{ model: CreatorSeriesSeason, as: 'seasons' }, { model: CreatorSeriesEpisode, as: 'episodes' }, 'displayOrder', 'ASC']],
    });
    if (!series || (series.status !== 'published' || series.visibility === 'private') && series.ownerId !== req.user.id) throw httpError(404, 'Series not found');
    const blocked = await UserBlock.findOne({ where: { [Op.or]: [{ blockerId: req.user.id, blockedUserId: series.ownerId }, { blockerId: series.ownerId, blockedUserId: req.user.id }] } });
    if (blocked && series.ownerId !== req.user.id) throw httpError(404, 'Series not found');
    const isFollowing = Boolean(await SeriesFollow.findOne({ where: { seriesId: series.id, userId: req.user.id } }));
    res.json({ series, isFollowing });
  } catch (error) { next(error); }
});

router.post('/:id/seasons', async (req, res, next) => {
  try {
    const series = await CreatorSeries.findOne({ where: { id: req.params.id, ownerId: req.user.id } });
    if (!series) throw httpError(404, 'Series not found');
    const seasonNumber = Number(req.body.seasonNumber);
    if (!Number.isSafeInteger(seasonNumber) || seasonNumber < 1 || seasonNumber > 100) throw httpError(400, 'Season number must be between 1 and 100');
    const season = await CreatorSeriesSeason.create({ seriesId: series.id, seasonNumber, title: clean(req.body.title, 120), status: 'draft' });
    res.status(201).json({ season });
  } catch (error) { next(error); }
});

router.post('/seasons/:seasonId/episodes', async (req, res, next) => {
  try {
    const season = await CreatorSeriesSeason.findByPk(req.params.seasonId, { include: [{ model: CreatorSeries, as: 'series' }] });
    if (!season || season.series.ownerId !== req.user.id) throw httpError(404, 'Season not found');
    const post = await Post.findOne({ where: { id: req.body.postId, authorId: req.user.id, kind: 'video', isStory: false, status: 'live', visibility: 'public' } });
    if (!post) throw httpError(400, 'Choose one of your published video posts');
    const episodeNumber = Number(req.body.episodeNumber);
    if (!Number.isSafeInteger(episodeNumber) || episodeNumber < 1 || episodeNumber > 10000) throw httpError(400, 'Enter a valid episode number');
    const episode = await CreatorSeriesEpisode.create({
      seasonId: season.id, postId: post.id, episodeNumber, displayOrder: episodeNumber,
      title: clean(req.body.title, 140) || post.caption || `Episode ${episodeNumber}`,
      synopsis: clean(req.body.synopsis, 5000), thumbnailUrl: clean(req.body.thumbnailUrl, 512) || post.thumbUrl || null,
      runtimeSeconds: Number.isSafeInteger(Number(req.body.runtimeSeconds)) && Number(req.body.runtimeSeconds) > 0 ? Number(req.body.runtimeSeconds) : null,
      status: 'draft',
    });
    res.status(201).json({ episode });
  } catch (error) { next(error); }
});

router.patch('/episodes/:episodeId', async (req, res, next) => {
  try {
    const episode = await CreatorSeriesEpisode.findByPk(req.params.episodeId, { include: [{ model: CreatorSeriesSeason, as: 'season', include: [{ model: CreatorSeries, as: 'series' }] }] });
    if (!episode || episode.season.series.ownerId !== req.user.id) throw httpError(404, 'Episode not found');
    const update = {};
    if (req.body.title !== undefined) update.title = clean(req.body.title, 140);
    if (req.body.synopsis !== undefined) update.synopsis = clean(req.body.synopsis, 5000);
    if (req.body.displayOrder !== undefined) {
      const order = Number(req.body.displayOrder);
      if (!Number.isSafeInteger(order) || order < 1 || order > 10000) throw httpError(400, 'Invalid episode order');
      update.displayOrder = order;
    }
    if (req.body.status !== undefined) {
      if (!['draft', 'published', 'scheduled', 'removed'].includes(req.body.status)) throw httpError(400, 'Invalid episode status');
      update.status = req.body.status;
      if (req.body.status === 'published') update.releaseAt = null;
    }
    await episode.update(update);
    if (update.status === 'published') await episode.season.update({ status: 'published' });
    res.json({ episode });
  } catch (error) { next(error); }
});

router.post('/:id/publish', async (req, res, next) => {
  try {
    const series = await CreatorSeries.findOne({ where: { id: req.params.id, ownerId: req.user.id } });
    if (!series) throw httpError(404, 'Series not found');
    const episodeCount = await CreatorSeriesEpisode.count({ include: [{ model: CreatorSeriesSeason, as: 'season', where: { seriesId: series.id } }], where: { status: 'published' } });
    if (!episodeCount) throw httpError(400, 'Publish at least one episode before publishing the series');
    await series.update({ status: 'published', visibility: ['public', 'unlisted', 'private'].includes(req.body.visibility) ? req.body.visibility : series.visibility });
    res.json({ series });
  } catch (error) { next(error); }
});

router.post('/:id/follow', async (req, res, next) => {
  try {
    const series = await CreatorSeries.findOne({ where: { id: req.params.id, status: 'published', visibility: { [Op.ne]: 'private' } } });
    if (!series) throw httpError(404, 'Series not found');
    await SeriesFollow.findOrCreate({ where: { seriesId: series.id, userId: req.user.id }, defaults: { seriesId: series.id, userId: req.user.id } });
    res.json({ following: true });
  } catch (error) { next(error); }
});
router.delete('/:id/follow', async (req, res, next) => {
  try { await SeriesFollow.destroy({ where: { seriesId: req.params.id, userId: req.user.id } }); res.json({ following: false }); }
  catch (error) { next(error); }
});


router.get('/episodes/:episodeId/next', async (req, res, next) => {
  try {
    const current = await CreatorSeriesEpisode.findByPk(req.params.episodeId, { include: [{ model: CreatorSeriesSeason, as: 'season', include: [{ model: CreatorSeries, as: 'series' }] }] });
    if (!current || current.status !== 'published' || current.season.series.status !== 'published' || current.season.series.visibility !== 'public') throw httpError(404, 'Episode not found');
    const visiblePost = await Post.findOne({ where: { id: current.postId, status: 'live', isStory: false, kind: 'video', visibility: 'public' } });
    if (!visiblePost) throw httpError(404, 'Episode not found');
    let next = await CreatorSeriesEpisode.findOne({ where: { seasonId: current.seasonId, status: 'published', displayOrder: { [Op.gt]: current.displayOrder } }, include: [{ model: Post, as: 'post', where: { status: 'live', isStory: false, kind: 'video', visibility: 'public' } }], order: [['displayOrder', 'ASC']] });
    if (!next) {
      const nextSeason = await CreatorSeriesSeason.findOne({ where: { seriesId: current.season.seriesId, seasonNumber: { [Op.gt]: current.season.seasonNumber }, status: 'published' }, order: [['seasonNumber', 'ASC']] });
      if (nextSeason) next = await CreatorSeriesEpisode.findOne({ where: { seasonId: nextSeason.id, status: 'published' }, include: [{ model: Post, as: 'post', where: { status: 'live', isStory: false, kind: 'video', visibility: 'public' } }], order: [['displayOrder', 'ASC']] });
    }
    res.json({ nextEpisode: next });
  } catch (error) { next(error); }
});

router.post('/progress', async (req, res, next) => {
  try {
    const postId = String(req.body.postId || '');
    const positionSeconds = Math.max(0, Math.floor(Number(req.body.positionSeconds) || 0));
    const durationSeconds = Math.max(0, Math.floor(Number(req.body.durationSeconds) || 0));
    if (!postId || !durationSeconds || durationSeconds > 21600 || positionSeconds > durationSeconds) throw httpError(400, 'Invalid playback progress');
    const episode = await CreatorSeriesEpisode.findOne({ where: { postId, status: 'published' }, include: [{ model: CreatorSeriesSeason, as: 'season', include: [{ model: CreatorSeries, as: 'series', where: { status: 'published', visibility: 'public' } }] }] });
    if (!episode) throw httpError(404, 'Episode not found');
    const completed = positionSeconds >= Math.max(durationSeconds * 0.9, Math.max(durationSeconds - 15, 0));
    await EpisodeWatchProgress.upsert({ userId: req.user.id, postId, positionSeconds, durationSeconds, completed, lastWatchedAt: new Date() });
    res.json({ saved: true, completed });
  } catch (error) { next(error); }
});

router.get('/watch/continue', async (req, res, next) => {
  try {
    const progress = await EpisodeWatchProgress.findAll({ where: { userId: req.user.id, completed: false }, order: [['lastWatchedAt', 'DESC']], limit: 30 });
    const ids = progress.map((p) => p.postId);
    const episodes = await CreatorSeriesEpisode.findAll({ where: { postId: { [Op.in]: ids }, status: 'published' }, include: [{ model: CreatorSeriesSeason, as: 'season', include: [{ model: CreatorSeries, as: 'series', where: { status: 'published', visibility: 'public' } }] }, { model: Post, as: 'post', where: { status: 'live', isStory: false, kind: 'video', visibility: 'public' } }] });
    const byPost = new Map(episodes.map((e) => [e.postId, e]));
    res.json({ items: progress.map((p) => ({ progress: p, episode: byPost.get(p.postId) })).filter((x) => x.episode) });
  } catch (error) { next(error); }
});

module.exports = router;
