export interface EmailAccount {
    id: string;
    email: string;
    password: string;
    imap: {
        host: string;
        port: number;
        tls: boolean;
    };
}

export interface EmailDocument {
    id: string; // Unique message ID
    accountId: string;
    folder: string; // INBOX, Sent, etc.
    subject: string;
    body: string; // Plain text content
    from: string;
    to: string[];
    date: Date;
    aiCategory:
        | "Interested"
        | "Meeting Booked"
        | "Not Interested"
        | "Spam"
        | "Out of Office"
        | "Uncategorized";
    // Elasticsearch metadata
    indexedAt: Date;
    // Additional fields for RAG
    embeddings?: number[];
    threadId?: string;
    messageId?: string;
}

export interface EmailSearchParams {
    query?: string;
    accountId?: string;
    folder?: string;
    category?: string;
    from?: string;
    to?: string;
    dateFrom?: Date;
    dateTo?: Date;
    page?: number;
    limit?: number;
}

export interface EmailSearchResult {
    emails: EmailDocument[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}

export interface AICategorizationResult {
    category:
        | "Interested"
        | "Meeting Booked"
        | "Not Interested"
        | "Spam"
        | "Out of Office"
        | "Uncategorized";
    confidence: number;
    reasoning?: string;
}

export interface SuggestedReplyRequest {
    emailId: string;
    context?: string;
}

export interface SuggestedReplyResponse {
    reply: string;
    confidence: number;
    contextUsed: string[];
}
