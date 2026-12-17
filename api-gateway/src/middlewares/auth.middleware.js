const jwt = require('jsonwebtoken');
const { UnauthorizedError } = require('../utils/error');
const { config } = require('../config');
const logger = require('../config/logger');



function requireAuth(req, res, next) {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            throw new UnauthorizedError("Authorization header missing or malformed", "AUTH_HEADER_MISSING");
        }

        const accessToken = authHeader.split(' ')[1];
        if (!accessToken) {
            throw new UnauthorizedError("Access token missing", "AUTH_TOKEN_MISSING");
        }

        const payload = jwt.verify(accessToken, config.JWT_ACCESS_TOKEN_SECRET);
        if (!payload || !payload.id) {
            throw new UnauthorizedError("Invalid access token payload", "AUTH_INVALID_PAYLOAD");
        }

        // Attach the payload to the request object for downstream use
        req.user = {
            id: payload.id,
        };

        // Add user id to request headers for downstream services
        req.headers['x-user-id'] = payload.id.toString();

        logger.debug(`User authenticated: ${payload.id}`);

        next();

    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            return next(new UnauthorizedError("Access token expired", "AUTH_TOKEN_EXPIRED"));
        }
        if (error.name === 'JsonWebTokenError') {
            return next(new UnauthorizedError("Invalid access token", "AUTH_INVALID_TOKEN"));
        }

        return next(error)
    }
}


module.exports = { requireAuth };