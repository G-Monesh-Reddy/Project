import { EmailDocument } from '../types/email';
export declare class WebhookService {
    private slackWebhookUrl;
    private genericWebhookUrl;
    constructor(slackWebhookUrl: string, genericWebhookUrl: string);
    notifyInterestedEmail(email: EmailDocument): Promise<void>;
    private sendSlackNotification;
    private sendGenericWebhook;
    testWebhooks(): Promise<{
        slack: boolean;
        generic: boolean;
    }>;
}
//# sourceMappingURL=webhookService.d.ts.map