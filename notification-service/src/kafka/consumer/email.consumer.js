const { consumer } = require("../../config/kafka");
const logger = require("../../config/logger");
const emailService = require("../../services/email.service");
const { TOPICS } = require("../../utils/constants");



class EmailConsumer {
    async start() {
        try {
            await consumer.connect();

            logger.info("Kafka consumer connected successfully");

            await consumer.subscribe({
                topics: Object.values(TOPICS),
                fromBeginning: false, // Start consuming from the latest offset
            })

            await consumer.run({
                eachMessage: async ({ topic, partition, message }) => {
                    try {
                        const value = JSON.parse(message.value.toString());
                        logger.info(`Processed message from Kafka topic: ${topic}`, {
                            partition,
                            offset: message.offset,
                            key: message.key?.toString(),
                        })

                        await this.handleMessage(topic, value);
                    } catch (error) {
                        logger.error(`Error processing message from Kafka topic: ${topic}`, {
                            partition,
                            offset: message.offset,
                            error: error.message,
                            stack: error.stack,
                        })
                    }
                }
            })

            logger.info("Kafka consumer is running and listening for messages...");

        } catch (error) {
            logger.error(`Failed to start Kafka consumer ${error}`);
            throw error;
        }
    }

    async handleMessage(topic, data) {
        switch (topic) {
            case TOPICS.OTP_EMAIL:
                await this.handleOtpEmail(data);
                break;

            case TOPICS.WELCOME_EMAIL:
                await this.handleWelcomeEmail(data);
                break;

            default:
                logger.warn(`Received message for unhandled topic: ${topic}`, { data });
        }
    }

    async handleOtpEmail(data) {
        const { email, otp, ttlInMinutes } = data;

        if (!email || !otp) {
            logger.error("Invalid OTP email message data", { data });
            return;
        }

        await emailService.sendOtpEmail(email, otp, ttlInMinutes || 5);
        logger.info(`OTP email sent to ${email}`);
    }

    async handleWelcomeEmail(data) {
        const { email, firstName } = data;

        if (!email || !firstName) {
            logger.error("Invalid Welcome email message data", { data });
            return;
        }

        await emailService.sendWelcomeEmail(email, firstName);
        logger.info(`Welcome email sent to ${email}`);
    }

    async stop() {
        await consumer.disconnect();
        logger.info("Kafka consumer disconnected successfully");
    }
}


module.exports = new EmailConsumer();