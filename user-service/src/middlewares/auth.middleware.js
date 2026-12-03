const { verifyAccessToken } = require("../utils/auth");
const { UnauthorizedError } = require("../utils/error");


function requireAuth(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return next(new UnauthorizedError("Authorization header missing or malformed", "AUTH_HEADER_MISSING"));
    }

    const accessToken = authHeader.split(' ')[1];

    try {
        const payload = verifyAccessToken(accessToken);
        req.user = {
            id: payload.id,
        }; // Attach the payload to the request object for downstream use

        next();
    } catch (error) {
        return next(new UnauthorizedError("Invalid or expired access token", "AUTH_INVALID_TOKEN"));
    }
}

module.exports = { requireAuth };