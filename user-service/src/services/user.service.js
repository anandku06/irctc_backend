const { config } = require("../config");
const logger = require("../config/logger");
const prisma = require("../config/prisma");
const redis = require("../config/redis");


const getProfile = async (userId) => {
    logger.info(`Fetching profile for user ID: ${userId}`);

    // searching for the user in redis cache first
    const cachedUser = await redis.get(`user:${userId}`);
    if (cachedUser) {
        logger.info(`User profile found in cache for user ID: ${userId}`);
        return JSON.parse(cachedUser);
    }

    logger.info(`User profile not found in cache for user ID: ${userId}. Fetching from database...`);

    const user = await prisma.user.findUnique({
        where: { id: userId },
    })
    if (!user) {
        logger.error(`User not found in database for user ID: ${userId}`);
        throw new Error("User not found");
    }

    const { password: _, ...userWithoutPassword } = user;

    // caching the user profile in redis for future requests
    await redis.set(`user:${userId}`, JSON.stringify(userWithoutPassword), 'EX', config.REDIS_USER_TTL);

    return userWithoutPassword;
}

module.exports = {
    getProfile,
};