const { config } = require("../config");
const logger = require("../config/logger");
const prisma = require("../config/prisma");
const { redis } = require("../config/redis");
const { NotFoundError } = require("../utils/error");

const publicProfile = (user) => {
    const { password: _, ...safeUser } = user;
    return safeUser;
}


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
        throw new NotFoundError("User not found");
    }

    const userWithoutPassword = publicProfile(user);

    // caching the user profile in redis for future requests
    await redis.set(`user:${userId}`, JSON.stringify(userWithoutPassword), 'EX', config.REDIS_USER_TTL);

    return userWithoutPassword;
}

const updateProfile = async (userId, updateData) => {
    logger.info(`Updating profile for user ID: ${userId}`);

    const updatedUser = await prisma.user.update({
        where: { id: userId },
        data: updateData,
    }).catch((error) => {
        if (error.code === "P2025") {
            throw new NotFoundError("User not found");
        }
        throw error;
    });

    const userWithoutPassword = publicProfile(updatedUser);
    await redis.set(`user:${userId}`, JSON.stringify(userWithoutPassword), 'EX', config.REDIS_USER_TTL);

    return userWithoutPassword;
}

const deleteProfile = async (userId) => {
    logger.info(`Deleting profile for user ID: ${userId}`);

    const existingUser = await prisma.user.findUnique({
        where: { id: userId },
    });
    if (!existingUser) {
        logger.error(`User not found in database for user ID: ${userId}`);
        throw new NotFoundError("User not found");
    }

    // deleting the user from the database
    await prisma.user.delete({
        where: { id: userId },
    });

    // deleting the user from the redis cache
    await redis.del(`user:${userId}`);

    logger.info(`User profile deleted for user ID: ${userId}`);
}

module.exports = {
    getProfile,
    updateProfile,
    deleteProfile,
};