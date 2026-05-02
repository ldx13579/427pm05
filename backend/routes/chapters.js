const express = require('express');
const router = express.Router();
const chapterController = require('../controllers/chapterController');
const { authenticate, authorize, optionalAuth } = require('../middleware/auth');

router.post('/post/:postId', authenticate, chapterController.createChapter);

router.get('/post/:postId', optionalAuth, chapterController.getPostChapters);

router.get('/collected/my', authenticate, chapterController.getMyCollectedChapters);

router.get('/:chapterId', optionalAuth, chapterController.getChapterById);

router.get('/:chapterId/stats', authenticate, chapterController.getChapterStats);

router.put('/:chapterId', authenticate, chapterController.updateChapter);

router.delete('/:chapterId', authenticate, chapterController.deleteChapter);

router.post('/:chapterId/session/start', authenticate, chapterController.startReadingSession);

router.post('/:chapterId/session/heartbeat', authenticate, chapterController.readingHeartbeat);

router.post('/:chapterId/session/end', authenticate, chapterController.endReadingSession);

router.put('/:chapterId/progress', authenticate, chapterController.updateChapterProgress);

router.post('/:chapterId/collect', authenticate, chapterController.collectChapter);

module.exports = router;
