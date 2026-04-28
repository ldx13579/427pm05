const express = require('express');
const router = express.Router();
const { commentController } = require('../controllers');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validation');
const { canComment, canLike } = require('../middleware/permissions');

router.post(
  '/', 
  authenticate, 
  validate(schemas.createComment), 
  canComment,
  commentController.createComment
);

router.get('/post/:postId', optionalAuth, commentController.getPostComments);
router.get('/:commentId/replies', optionalAuth, commentController.getCommentReplies);
router.put('/:commentId', authenticate, canComment, commentController.updateComment);
router.delete('/:commentId', authenticate, commentController.deleteComment);

router.post(
  '/:commentId/like', 
  authenticate, 
  canLike,
  commentController.likeComment
);

router.put('/:commentId/top', authenticate, commentController.toggleTop);

module.exports = router;
