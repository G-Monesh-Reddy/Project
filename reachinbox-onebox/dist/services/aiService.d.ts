import { EmailDocument, AICategorizationResult, SuggestedReplyResponse } from '../types/email';
export declare class AIService {
    private genAI;
    private model;
    constructor(apiKey: string);
    categorizeEmail(email: EmailDocument): Promise<AICategorizationResult>;
    private fallbackCategorization;
    generateEmbedding(text: string): Promise<number[]>;
    suggestReply(email: EmailDocument, context: string[]): Promise<SuggestedReplyResponse>;
}
//# sourceMappingURL=aiService.d.ts.map