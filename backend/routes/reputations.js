const express = require('express');
const router = express.Router();
const reputationController = require('../controllers/reputationController');
const { authenticate, authorize, optionalAuth } = require('../middleware/auth');

router.get('/my', authenticate, reputationController.getMyReputation);

router.get('/my/history', authenticate, reputationController.getReputationHistory);

router.get('/leaderboard', optionalAuth, reputationController.getLeaderboard);

router.get('/rules', optionalAuth, reputationController.getReputationRules);

router.get('/permission/check', authenticate, reputationController.checkPermission);

router.get('/:userId', optionalAuth, reputationController.getUserReputation);

router.post('/grant', authenticate, authorize('admin', 'moderator'), reputationController.grantReputation);

module.exports = router;
