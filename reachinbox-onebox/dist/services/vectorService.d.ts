export interface VectorDocument {
    id: string;
    content: string;
    metadata: {
        type: 'product_info' | 'meeting_link' | 'pricing' | 'faq' | 'outreach_agenda';
        title: string;
        category?: string;
    };
    embedding?: number[];
}
export declare class VectorService {
    private client;
    private readonly collectionName;
    constructor(qdrantUrl: string);
    initialize(): Promise<void>;
    private createCollection;
    private initializeProductData;
    addDocument(document: VectorDocument, embedding: number[]): Promise<void>;
    searchSimilar(queryEmbedding: number[], limit?: number): Promise<VectorDocument[]>;
    getDocumentById(id: string): Promise<VectorDocument | null>;
    deleteDocument(id: string): Promise<void>;
    getStats(): Promise<any>;
}
//# sourceMappingURL=vectorService.d.ts.map