const express = require('express');
const { requireAuth } = require('../middlewares/auth.middleware');
const { getProfile, updateProfile, deleteProfile } = require('../controllers/user.controller');

const router = express.Router();

router.get('/profile', requireAuth, getProfile);
router.patch('/profile', requireAuth, updateProfile);
router.delete('/profile', requireAuth, deleteProfile);

module.exports = router;