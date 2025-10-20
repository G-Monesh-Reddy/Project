import { EmailDocument } from '../types/email';
import logger from '../utils/logger';

export class WebhookService {
  constructor(
    private slackWebhookUrl: string,
    private genericWebhookUrl: string
  ) {}

  async notifyInterestedEmail(email: EmailDocument): Promise<void> {
    try {
      // Send Slack notification
      await this.sendSlackNotification(email);
      
      // Send generic webhook
      await this.sendGenericWebhook(email);
      
      logger.info(`Webhook notifications sent for interested email: ${email.id}`);
    } catch (error) {
      logger.error('Failed to send webhook notifications:', error);
      throw error;
    }
  }

  private async sendSlackNotification(email: EmailDocument): Promise<void> {
    if (!this.slackWebhookUrl) {
      logger.warn('Slack webhook URL not configured');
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

      logger.info('Slack notification sent successfully');
    } catch (error) {
      logger.error('Failed to send Slack notification:', error);
      throw error;
    }
  }

  private async sendGenericWebhook(email: EmailDocument): Promise<void> {
    if (!this.genericWebhookUrl) {
      logger.warn('Generic webhook URL not configured');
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

      logger.info('Generic webhook sent successfully');
    } catch (error) {
      logger.error('Failed to send generic webhook:', error);
      throw error;
    }
  }

  async testWebhooks(): Promise<{ slack: boolean; generic: boolean }> {
    const results = { slack: false, generic: false };

    // Test Slack webhook
    if (this.slackWebhookUrl) {
      try {
        const testEmail: EmailDocument = {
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
      } catch (error) {
        logger.error('Slack webhook test failed:', error);
      }
    }

    // Test generic webhook
    if (this.genericWebhookUrl) {
      try {
        const testEmail: EmailDocument = {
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
      } catch (error) {
        logger.error('Generic webhook test failed:', error);
      }
    }

    return results;
  }
}
