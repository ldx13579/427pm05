const express = require('express');
const router = express.Router();
const { userController } = require('../controllers');
const { authenticate, authorize } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validation');

router.get('/', authenticate, authorize('admin', 'moderator'), userController.getAllUsers);
router.get('/:userId', userController.getUserProfile);
router.put('/profile', authenticate, validate(schemas.updateProfile), userController.updateProfile);
router.get('/:userId/posts', userController.getUserPosts);
router.get('/:userId/comments', userController.getUserComments);
router.put('/:userId/role', authenticate, authorize('admin'), userController.updateUserRole);
router.put('/:userId/ban', authenticate, authorize('admin', 'moderator'), userController.banUser);

module.exports = router;
