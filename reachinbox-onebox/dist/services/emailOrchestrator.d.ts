import { EmailDocument } from '../types/email';
import { ElasticsearchService } from './elasticsearchService';
import { AIService } from './aiService';
import { VectorService } from './vectorService';
import { WebhookService } from './webhookService';
export declare class EmailOrchestrator {
    private imapService;
    private elasticsearchService;
    private aiService;
    private vectorService;
    private webhookService;
    constructor(elasticsearchService: ElasticsearchService, aiService: AIService, vectorService: VectorService, webhookService: WebhookService);
    initialize(): Promise<void>;
    startEmailSync(accounts: any[]): Promise<void>;
    private handleNewEmail;
    private handleEmailUpdate;
    suggestReply(emailId: string): Promise<string>;
    searchEmails(params: any): Promise<any>;
    getEmailById(emailId: string): Promise<EmailDocument | null>;
    getStats(): Promise<any>;
    stopEmailSync(): Promise<void>;
    disconnectAccount(accountId: string): Promise<void>;
    isAccountConnected(accountId: string): boolean;
    getConnectedAccounts(): string[];
}
//# sourceMappingURL=emailOrchestrator.d.ts.map