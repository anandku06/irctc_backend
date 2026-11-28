const { config } = require("../config");
const sgMail = require("@sendgrid/mail");
const logger = require("../config/logger");
const { getOtpTemplate, getWelcomeTemplate } = require("../templates");

sgMail.setApiKey(config.SENDGRID_API_KEY);

class EmailService {
    constructor() {
        this.from = config.MAIL_SEND;
        this.maxRetries = 3;
    }

    async sendWithRetry(msg, retries = 0) {
        try {
            await sgMail.send(msg);
            logger.info(`Email sent to ${msg.to}`, {
                subject: msg.subject,
                attempt: retries + 1,
            });

            return { success: true };
        } catch (error) {
            logger.error(`Email sending failed (attempt ${retries + 1}/${this.maxRetries})`, error);

            // exponential backoff before retrying
            if (retries < this.maxRetries - 1) {
                const delay = Math.pow(2, retries) * 1000; // exponential backoff
                await new Promise(resolve => setTimeout(resolve, delay));
                return this.sendWithRetry(msg, retries + 1);
            }

            throw error; // rethrow the error after max retries
        }
    }

    async sendOtpEmail(email, otp, ttlInMinutes) {
        const msg = {
            to: email,
            from: this.from,
            subject: "Your OTP Code",
            html: getOtpTemplate(otp, ttlInMinutes),
        }

        await this.sendWithRetry(msg);
    }

    async sendWelcomeEmail(email, firstName) {
        const msg = {
            to: email,
            from: this.from,
            subject: "Welcome to Our Service!",
            html: getWelcomeTemplate(firstName),
        }

        await this.sendWithRetry(msg);
    }
}


module.exports = new EmailService();