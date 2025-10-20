import { EmailDocument, EmailSearchParams, EmailSearchResult } from "../types/email";
export declare class ElasticsearchService {
    private client;
    private readonly indexName;
    constructor(elasticsearchUrl: string);
    initialize(): Promise<void>;
    private createIndex;
    indexEmail(email: EmailDocument): Promise<void>;
    updateEmailCategory(emailId: string, category: string): Promise<void>;
    searchEmails(params: EmailSearchParams): Promise<EmailSearchResult>;
    getEmailById(emailId: string): Promise<EmailDocument | null>;
    deleteEmail(emailId: string): Promise<void>;
    getStats(): Promise<any>;
    close(): Promise<void>;
}
//# sourceMappingURL=elasticsearchService.d.ts.map