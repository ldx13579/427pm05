const express = require('express');
const router = express.Router();
const { postController } = require('../controllers');
const { authenticate, authorize, optionalAuth } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validation');

router.get('/search', postController.searchPosts);
router.get('/', optionalAuth, postController.getPosts);
router.get('/:postId', optionalAuth, postController.getPostById);
router.post('/', authenticate, validate(schemas.createPost), postController.createPost);
router.put('/:postId', authenticate, postController.updatePost);
router.delete('/:postId', authenticate, postController.deletePost);
router.put('/:postId/top', authenticate, authorize('admin', 'moderator'), postController.toggleTop);
router.put('/:postId/featured', authenticate, authorize('admin', 'moderator'), postController.toggleFeatured);
router.post('/:postId/like', authenticate, postController.likePost);
router.post('/:postId/collect', authenticate, postController.collectPost);

module.exports = router;
