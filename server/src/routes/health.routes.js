const express = require('express');
const { checkDatabaseConnection } = require('../config/database');

const router = express.Router();

router.get('/', async (_req, res) => {
  try {
    await checkDatabaseConnection();
    res.status(200).json({
      status: 'ok',
      api: 'online',
      database: 'connected'
    });
  } catch (error) {
    res.status(503).json({
      status: 'degraded',
      api: 'online',
      database: 'disconnected'
    });
  }
});

module.exports = router;
