const { UnauthorizedError } = require("../utils/error");


function getUserContext(req, res, next) {
    const userId = req.headers['x-user-id'];
    if (!userId) {
        return next(
            new UnauthorizedError("User ID missing in request headers", "USER_ID_MISSING")
        )
    }

    req.user = {
        id: userId,
    }

    next();
}

module.exports = { getUserContext };