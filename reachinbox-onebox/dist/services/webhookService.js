"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WebhookService = void 0;
const logger_1 = __importDefault(require("../utils/logger"));
class WebhookService {
    constructor(slackWebhookUrl, genericWebhookUrl) {
        this.slackWebhookUrl = slackWebhookUrl;
        this.genericWebhookUrl = genericWebhookUrl;
    }
    async notifyInterestedEmail(email) {
        try {
            await this.sendSlackNotification(email);
            await this.sendGenericWebhook(email);
            logger_1.default.info(`Webhook notifications sent for interested email: ${email.id}`);
        }
        catch (error) {
            logger_1.default.error('Failed to send webhook notifications:', error);
            throw error;
        }
    }
    async sendSlackNotification(email) {
        if (!this.slackWebhookUrl) {
            logger_1.default.warn('Slack webhook URL not configured');
            return;
        }
        try {
            const slackPayload = {
                text: "🎯 New Interested Lead!",
                blocks: [
                    {
                        type: "header",
                        text: {
                            type: "plain_text",
                            text: "🎯 New Interested Lead!"
                        }
                    },
                    {
                        type: "section",
                        fields: [
                            {
                                type: "mrkdwn",
                                text: `*From:* ${email.from}`
                            },
                            {
                                type: "mrkdwn",
                                text: `*Subject:* ${email.subject}`
                            },
                            {
                                type: "mrkdwn",
                                text: `*Account:* ${email.accountId}`
                            },
                            {
                                type: "mrkdwn",
                                text: `*Date:* ${email.date.toLocaleString()}`
                            }
                        ]
                    },
                    {
                        type: "section",
                        text: {
                            type: "mrkdwn",
                            text: `*Email Preview:*\n${email.body.substring(0, 200)}${email.body.length > 200 ? '...' : ''}`
                        }
                    },
                    {
                        type: "actions",
                        elements: [
                            {
                                type: "button",
                                text: {
                                    type: "plain_text",
                                    text: "View Full Email"
                                },
                                url: `https://your-app.com/emails/${email.id}`,
                                style: "primary"
                            }
                        ]
                    }
                ]
            };
            const response = await fetch(this.slackWebhookUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(slackPayload)
            });
            if (!response.ok) {
                throw new Error(`Slack webhook failed: ${response.status} ${response.statusText}`);
            }
            logger_1.default.info('Slack notification sent successfully');
        }
        catch (error) {
            logger_1.default.error('Failed to send Slack notification:', error);
            throw error;
        }
    }
    async sendGenericWebhook(email) {
        if (!this.genericWebhookUrl) {
            logger_1.default.warn('Generic webhook URL not configured');
            return;
        }
        try {
            const webhookPayload = {
                event: 'InterestedLead',
                timestamp: new Date().toISOString(),
                email: {
                    id: email.id,
                    accountId: email.accountId,
                    folder: email.folder,
                    subject: email.subject,
                    from: email.from,
                    to: email.to,
                    date: email.date.toISOString(),
                    aiCategory: email.aiCategory,
                    body: email.body,
                    messageId: email.messageId
                },
                metadata: {
                    source: 'reachinbox-onebox',
                    version: '1.0.0'
                }
            };
            const response = await fetch(this.genericWebhookUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(webhookPayload)
            });
            if (!response.ok) {
                throw new Error(`Generic webhook failed: ${response.status} ${response.statusText}`);
            }
            logger_1.default.info('Generic webhook sent successfully');
        }
        catch (error) {
            logger_1.default.error('Failed to send generic webhook:', error);
            throw error;
        }
    }
    async testWebhooks() {
        const results = { slack: false, generic: false };
        if (this.slackWebhookUrl) {
            try {
                const testEmail = {
                    id: 'test-email',
                    accountId: 'test-account',
                    folder: 'INBOX',
                    subject: 'Test Email - Webhook Test',
                    body: 'This is a test email to verify webhook functionality.',
                    from: 'test@example.com',
                    to: ['recipient@example.com'],
                    date: new Date(),
                    aiCategory: 'Interested',
                    indexedAt: new Date()
                };
                await this.sendSlackNotification(testEmail);
                results.slack = true;
            }
            catch (error) {
                logger_1.default.error('Slack webhook test failed:', error);
            }
        }
        if (this.genericWebhookUrl) {
            try {
                const testEmail = {
                    id: 'test-email',
                    accountId: 'test-account',
                    folder: 'INBOX',
                    subject: 'Test Email - Webhook Test',
                    body: 'This is a test email to verify webhook functionality.',
                    from: 'test@example.com',
                    to: ['recipient@example.com'],
                    date: new Date(),
                    aiCategory: 'Interested',
                    indexedAt: new Date()
                };
                await this.sendGenericWebhook(testEmail);
                results.generic = true;
            }
            catch (error) {
                logger_1.default.error('Generic webhook test failed:', error);
            }
        }
        return results;
    }
}
exports.WebhookService = WebhookService;
//# sourceMappingURL=webhookService.js.map