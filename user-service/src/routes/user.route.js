const express = require('express');
// const { requireAuth } = require('../middlewares/auth.middleware');
const { getProfile, updateProfile, deleteProfile } = require('../controllers/user.controller');
const { getUserContext } = require('../middlewares/getUserContext.middleware');

const router = express.Router();

router.get('/profile', getUserContext, getProfile);
router.patch('/profile', getUserContext, updateProfile);
router.delete('/profile', getUserContext, deleteProfile);

module.exports = router;