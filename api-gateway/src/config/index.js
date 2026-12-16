require('dotenv').config();

const config = {
    PORT: process.env.PORT,
    SERVICE_NAME: require('../../package.json').name,
    NODE_ENV: process.env.NODE_ENV,

    REDIS_URL: process.env.REDIS_URL,
    ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS,

    JWT_ACCESS_TOKEN_SECRET: process.env.JWT_ACCESS_SECRET,
    JWT_REFRESH_TOKEN_SECRET: process.env.JWT_REFRESH_SECRET,
    ACCESS_TOKEN_EXPIRY: process.env.ACCESS_TOKEN_EXP,
    REFRESH_TOKEN_EXPIRY: process.env.REFRESH_TOKEN_EXP,
    ACCESS_TOKEN_EXP_SEC: parseInt(process.env.ACCESS_TOKEN_EXP_SEC, 10),
    REFRESH_TOKEN_EXP_SEC: parseInt(process.env.REFRESH_TOKEN_EXP_SEC, 10),

    RATE_LIMIT_WINDOW_MS: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10),
    RATE_LIMIT_MAX_REQUESTS: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS, 10),

    SERVICES: {
        USER_SERVICE: process.env.USER_SERVICE_URL,
        SEARCH_SERVICE: process.env.SEARCH_SERVICE_URL,
        BOOKING_SERVICE: process.env.BOOKING_SERVICE_URL,
        NOTIFICATION_SERVICE: process.env.NOTIFICATION_SERVICE_URL,
        PAYMENT_SERVICE: process.env.PAYMENT_SERVICE_URL,
    },

    SERVICE_TIMEOUT: parseInt(process.env.SERVICE_TIMEOUT_MS, 10),

    CIRCUIT_BREAKER_THRESHOLD: parseInt(process.env.CIRCUIT_BREAKER_THRESHOLD, 10),
    CIRCUIT_BREAKER_TIMEOUT: parseInt(process.env.CIRCUIT_BREAKER_TIMEOUT_MS, 10),
}


const requiredConfig = ['JWT_ACCESS_TOKEN_SECRET', 'JWT_REFRESH_TOKEN_SECRET']

requiredConfig.forEach((key) => {
    if (!config[key]) {
        throw new Error(`Missing required config: ${key}`);
    }
});

module.exports = { config };