const { redis } = require('../config/redis');
const { config } = require('../config');

const logger = require("../config/logger");
const { TooManyRequestsError } = require('../utils/error');

// Rate limiter middleware
async function rateLimiter(key, maxRequests, windowMs) {
    const now = Date.now();
    const windowStart = now - windowMs;

    try {
        const pipeline = redis.pipeline();

        pipeline.zremrangebyscore(key, 0, windowStart); // Remove old requests

        pipeline.zadd(key, now, `${now}-${Math.random()}`); // Add current request timestamp

        pipeline.zcard(key); // Get the count of requests in the current window

        pipeline.expire(key, Math.ceil(windowMs / 1000)); // Set expiration for the key

        const results = await pipeline.exec();

        const reqCnt = results[2][1]; // Get the count of requests in the current window

        // If the request count exceeds the maximum allowed requests, return rate limit exceeded response
        if (reqCnt > maxRequests) {
            const oldestRequest = await redis.zrange(key, 0, 0, 'WITHSCORES');
            const resetTime = parseInt(oldestRequest[1]) + windowMs;
            const retryAfter = Math.ceil((resetTime - now) / 1000);

            return {
                allowed: false,
                remaining: 0,
                resetTime,
                retryAfter,
            }
        }

        return {
            allowed: true,
            remaining: maxRequests - reqCnt,
            resetTime: windowStart + windowMs,
        }

    } catch (error) {
        logger.error("Error in rate limiter middleware", error);

        return {
            allowed: true,
            remaining: maxRequests,
        }
    }
}


function ipRateLimit(options = {}) {
    const maxRequests = options.max || config.RATE_LIMIT_MAX_REQUESTS;
    const windowMs = options.windowMs || config.RATE_LIMIT_WINDOW_MS;

    return async (req, res, next) => {
        const ip = req.ip || req.connection.remoteAddress;
        const key = `ratelimit:ip:${ip}`

        const result = await rateLimiter(key, maxRequests, windowMs);

        res.setHeader('X-RateLimit-Limit', maxRequests);
        res.setHeader('X-RateLimit-Remaining', result.remaining);
        res.setHeader('X-RateLimit-Reset', new Date(result.resetTime).toISOString());

        if (!result.allowed) {
            res.setHeader('Retry-After', result.retryAfter);
            logger.warn(`Rate limit exceeded for IP: ${ip}. Retry after ${result.retryAfter} seconds.`);

            return next(
                new TooManyRequestsError(`Rate limit exceeded. Try again in ${result.retryAfter} seconds.`, result.retryAfter)
            )
        }

        next();
    }
}


function userRateLimit(options = {}) {
    const maxRequests = options.max || config.RATE_LIMIT_MAX_REQUESTS;
    const windowMs = options.windowMs || config.RATE_LIMIT_WINDOW_MS;

    return async (req, res, next) => {
        if (!req.user || !req.user.id) {
            logger.warn("User ID missing in request context for rate limiting.");
            return next();
        }

        const userId = req.user.id;
        const key = `ratelimit:user:${userId}`;

        const result = await rateLimiter(key, maxRequests, windowMs);

        res.setHeader('X-RateLimit-Limit', maxRequests);
        res.setHeader('X-RateLimit-Remaining', result.remaining);
        res.setHeader('X-RateLimit-Reset', new Date(result.resetTime).toISOString());

        if (!result.allowed) {
            res.setHeader('Retry-After', result.retryAfter);
            logger.warn(`Rate limit exceeded for User ID: ${userId}. Retry after ${result.retryAfter} seconds.`);

            return next(
                new TooManyRequestsError(`Rate limit exceeded. Try again in ${result.retryAfter} seconds.`, result.retryAfter)
            )
        }

        next();
    }
}


function endpointRateLimit(maxRequests, windowMs) {
    return async (req, res, next) => {
        const ip = req.ip || req.connection.remoteAddress;
        const endpoint = `${req.method}:${req.path}`;
        const key = `ratelimit:endpoint:${endpoint}:${ip}`;

        const result = await rateLimiter(key, maxRequests, windowMs);

        res.setHeader('X-RateLimit-Limit', maxRequests);
        res.setHeader('X-RateLimit-Remaining', result.remaining);
        res.setHeader('X-RateLimit-Reset', new Date(result.resetTime).toISOString());

        if (!result.allowed) {
            res.setHeader('Retry-After', result.retryAfter);
            logger.warn(`Rate limit exceeded for endpoint ${endpoint} from IP: ${ip}. Retry after ${result.retryAfter} seconds.`);

            return next(
                new TooManyRequestsError(`Rate limit exceeded. Try again in ${result.retryAfter} seconds.`, result.retryAfter)
            )
        }

        next();
    }
}


function combinedRateLimit(ipOptions = {}, userOptions = {}) {
    const ipLimiter = ipRateLimit(ipOptions);
    const userLimiter = userRateLimit(userOptions);

    return async (req, res, next) => {
        ipLimiter(req, res, (err) => {
            if (err) {
                return next(err);
            }

            userLimiter(req, res, next);
        })
    }
}


module.exports = {
    ipRateLimit,
    userRateLimit,
    endpointRateLimit,
    combinedRateLimit,
}