const { connectProducer, producer } = require("../../config/kafka");
const logger = require("../../config/logger");
const { TOPICS } = require("../../utils/constants");



class NotificationProducer {
    constructor() {
        this.isInitialized = false;
    }

    async initialize() {
        if (!this.isInitialized) {
            await connectProducer();
            this.isInitialized = true;
        }
    }

    async sendMessage(topic, key, value) {
        try {
            await this.initialize();

            const message = {
                topic,
                messages: [
                    {
                        key: key || `${topic}-${Date.now()}`,
                        value: JSON.stringify(value),
                        timeStamp: Date.now().toString(),
                    }
                ]
            }

            const res = await producer.send(message);
            logger.info(`Message sent to Kafka topic: ${topic}`, {
                key,
                partition: res[0].partition,
                offset: res[0].baseOffset,
            });

            return res;
        }
        catch (error) {
            logger.error(`Failed to send message to Kafka topic: ${topic}`, {
                key,
                error: error.message,
            });
            throw error;
        }
    }

    async sendOtpEmail(email, otp, ttlInMinutes = 5) {
        return this.sendMessage(
            TOPICS.OTP_EMAIL,
            `otp-${email}`,
            {
                email,
                otp,
                ttlInMinutes
            }
        )
    }

    async sendWelcomeEmail(email, firstName) {
        return this.sendMessage(
            TOPICS.WELCOME_EMAIL,
            `welcome-${email}`,
            {
                email,
                firstName
            }
        )
    }
}

module.exports = new NotificationProducer();