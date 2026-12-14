const express = require('express');
const router = express.Router();
const { requireAdmin } = require('../middleware/admin.middleware');
const addressMasterService = require('../services/addressMaster');

router
    .post('/create', requireAdmin, addressMasterService.createAddress);

module.exports = router;
