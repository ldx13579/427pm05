const express = require('express');
const router = express.Router();
const { postController } = require('../controllers');
const { authenticate, authorize, optionalAuth } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validation');
const { canPost, canLike, canCollect, incrementDailyCounter } = require('../middleware/permissions');

router.get('/search', postController.searchPosts);
router.get('/', optionalAuth, postController.getPosts);
router.get('/:postId', optionalAuth, postController.getPostById);

router.post(
  '/', 
  authenticate, 
  validate(schemas.createPost), 
  canPost,
  postController.createPost,
  incrementDailyCounter('post')
);

router.put(
  '/:postId', 
  authenticate, 
  canPost,
  postController.updatePost
);

router.delete('/:postId', authenticate, postController.deletePost);
router.put('/:postId/top', authenticate, authorize('admin', 'moderator'), postController.toggleTop);
router.put('/:postId/featured', authenticate, authorize('admin', 'moderator'), postController.toggleFeatured);

router.post(
  '/:postId/like', 
  authenticate, 
  canLike,
  postController.likePost
);

router.post(
  '/:postId/collect', 
  authenticate, 
  canCollect,
  postController.collectPost
);

module.exports = router;
