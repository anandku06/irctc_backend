const express = require('express');
const { config } = require('../config');
const { createProxy, getCircuitBreakerStatus } = require('../services/proxy');
const { endpointRateLimit, combinedRateLimit } = require('../middlewares/rateLimiting.middleware');
const { requireAuth } = require('../middlewares/auth.middleware');


const router = express.Router();

const userServiceProxy = createProxy('userService', config.SERVICES.USER_SERVICE);

// public routes
router.post('/users/auth/send-otp', endpointRateLimit(5, 3600000), userServiceProxy);
router.post('/users/auth/verify-otp', endpointRateLimit(10, 3600000), userServiceProxy);
router.post('/users/auth/login', endpointRateLimit(10, 900000), userServiceProxy);
router.post('/users/auth/refresh-token', endpointRateLimit(20, 900000), userServiceProxy);

// protected routes
router.get('/users/user/profile', requireAuth, combinedRateLimit(), userServiceProxy);

// health check and circuit breaker status routes
router.get('/gateway/health', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'API Gateway is healthy',
        timestamp: new Date().toISOString(),
    })
})

router.get('/gateway/circuit-breakers', (req, res) => {
    const status = getCircuitBreakerStatus();
    res.status(200).json({
        success: true,
        circuitBreakers: status,
    })
})


module.exports = router;