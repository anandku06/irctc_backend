const logger = require("./config/logger");
const emailConsumer = require("./kafka/consumer/email.consumer");

require("dotenv").config();



async function startNotificationService() {
    try {
        logger.info("Starting Notification Service...");

        const requiredEnvVars = ["SENDGRID_API_KEY", "MAIL_SEND", "KAFKA_BROKER"];
        const missing = requiredEnvVars.filter((envVar) => !process.env[envVar]);

        if (missing.length > 0) {
            throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
        }

        await emailConsumer.start();

        logger.info("Notification Service started successfully.");
        logger.info(`Listening for incoming messages on Kafka broker: ${process.env.KAFKA_BROKER}`);
    } catch (error) {
        logger.error("Failed to start Notification Service:", {
            error: error.message,
            stack: error.stack,
        });

        process.exit(1);
    }
}


process.on('unhandledRejection', (reason, promise) => {
    logger.error('Unhandled Rejection at:', {
        promise,
        reason: reason instanceof Error ? reason.message : reason,
    });
});

process.on('uncaughtException', (error) => {
    logger.error('Uncaught Exception thrown:', {
        error: error.message,
        stack: error.stack,
    });
    process.exit(1);
})


startNotificationService();