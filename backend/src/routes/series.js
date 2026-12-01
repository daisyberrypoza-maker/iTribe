const router = require('express').Router();
const { Series, Post, User } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { requireTerms } = require('../middleware/requireTerms');
const httpError = require('../utils/httpError');
const { toPostDTO } = require('../lib/serialize');
const { nextEpisodeNumber, parseSeriesInput, canBecomeEpisode } = require('../services/series');

const seriesDTO = (s) => ({ id:s.id, creatorId:s.creatorId, title:s.title, description:s.description || null, coverUrl:s.coverUrl || null, status:s.status, createdAt:s.createdAt, updatedAt:s.updatedAt });
async function ownActiveSeries(id, userId) {
  const series = await Series.findOne({ where: { id, status: 'active' } });
  if (!series) throw httpError(404, 'Series not found');
  if (series.creatorId !== userId) throw httpError(403, 'Only the creator can change this series');
  return series;
}
router.post('/', requireAuth, requireTerms, async (req,res,next) => {
  try { const data=parseSeriesInput(req.body); const series=await Series.create({...data,creatorId:req.user.id}); res.status(201).json(seriesDTO(series)); }
  catch(e){next(e);}
});
router.get('/mine', requireAuth, async (req,res,next) => {
  try {
    const list=await Series.findAll({where:{creatorId:req.user.id,status:'active'},order:[['createdAt','DESC']],limit:100});
    const counts=list.length ? await Post.findAll({attributes:['seriesId',[Post.sequelize.fn('COUNT',Post.sequelize.col('id')),'episodeCount']],where:{seriesId:list.map(s=>s.id),status:'live'},group:['seriesId'],raw:true}) : [];
    const byId=new Map(counts.map(c=>[c.seriesId,Number(c.episodeCount)]));
    res.json({series:list.map(s=>({...seriesDTO(s),episodeCount:byId.get(s.id)||0}))});
  } catch(e){next(e);}
});
router.get('/:id', requireAuth, async (req,res,next) => {
  try {
    const series=await Series.findOne({where:{id:req.params.id,status:'active'}});
    if(!series) throw httpError(404,'Series not found');
    const visibility=series.creatorId===req.user.id ? {} : {visibility:'public'};
    const episodes=await Post.findAll({where:{seriesId:series.id,status:'live',isStory:false,...visibility},order:[['episodeNumber','ASC']],include:[{model:User,as:'author',attributes:['id','username','displayName','avatarUrl']}]});
    res.json({...seriesDTO(series),episodes:episodes.map(p=>toPostDTO(p))});
  } catch(e){next(e);}
});
router.patch('/:id', requireAuth, async (req,res,next) => {
  try {const series=await ownActiveSeries(req.params.id,req.user.id);const data=parseSeriesInput(req.body,{partial:true});await series.update(data);res.json(seriesDTO(series));}
  catch(e){next(e);}
});
router.post('/:id/episodes', requireAuth, requireTerms, async (req,res,next) => {
  try {
    const series=await ownActiveSeries(req.params.id,req.user.id);
    const post=await Post.findOne({where:{id:String(req.body?.postId||'')}});
    const check=canBecomeEpisode(post,{userId:req.user.id,seriesId:series.id});
    if(!check.ok) throw httpError(check.status,check.message);
    const max=await Post.max('episodeNumber',{where:{seriesId:series.id}});
    const episodeNumber=nextEpisodeNumber(max);
    try {
      const [changed]=await Post.update({seriesId:series.id,episodeNumber},{where:{id:post.id,seriesId:null}});
      if(!changed) throw httpError(409,'Video already belongs to a series');
    } catch(err) {
      if(err.name==='SequelizeUniqueConstraintError'||err.original?.code==='ER_DUP_ENTRY') throw httpError(409,'Episode number is already taken, try again');
      throw err;
    }
    res.status(201).json({seriesId:series.id,postId:post.id,episodeNumber});
  } catch(e){next(e);}
});
router.delete('/:id/episodes/:postId', requireAuth, async (req,res,next) => {
  try {await ownActiveSeries(req.params.id,req.user.id);const [changed]=await Post.update({seriesId:null,episodeNumber:null},{where:{id:req.params.postId,seriesId:req.params.id}});if(!changed)throw httpError(404,'Episode not found in this series');res.json({ok:true});}
  catch(e){next(e);}
});
router.delete('/:id', requireAuth, async (req,res,next) => {
  try {const series=await ownActiveSeries(req.params.id,req.user.id);await Post.update({seriesId:null,episodeNumber:null},{where:{seriesId:series.id}});await series.update({status:'removed'});res.json({ok:true});}
  catch(e){next(e);}
});
module.exports=router;
