import { QdrantClient } from 'qdrant-client';
import logger from '../utils/logger';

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

export class VectorService {
  private client: QdrantClient;
  private readonly collectionName = 'product_knowledge';

  constructor(qdrantUrl: string) {
    this.client = new QdrantClient({
      url: qdrantUrl,
    });
  }

  async initialize(): Promise<void> {
    try {
      // Check if collection exists
      const collections = await this.client.getCollections();
      const collectionExists = collections.collections.some(
        (col) => col.name === this.collectionName
      );

      if (!collectionExists) {
        await this.createCollection();
        logger.info(`Created Qdrant collection: ${this.collectionName}`);
      } else {
        logger.info(`Qdrant collection ${this.collectionName} already exists`);
      }

      // Initialize with default product data
      await this.initializeProductData();
    } catch (error) {
      logger.error('Failed to initialize Qdrant:', error);
      throw error;
    }
  }

  private async createCollection(): Promise<void> {
    await this.client.createCollection(this.collectionName, {
      vectors: {
        size: 768, // Gemini embedding size
        distance: 'Cosine'
      }
    });
  }

  private async initializeProductData(): Promise<void> {
    try {
      // Check if collection is empty
      const info = await this.client.getCollection(this.collectionName);
      if (info.points_count > 0) {
        logger.info('Product data already initialized');
        return;
      }

      // Default product knowledge base
      const defaultData: VectorDocument[] = [
        {
          id: 'product_overview',
          content: 'Our AI-powered email management platform helps businesses automatically categorize, prioritize, and respond to emails. Key features include real-time email sync, AI categorization, smart search, and automated reply suggestions.',
          metadata: {
            type: 'product_info',
            title: 'Product Overview',
            category: 'general'
          }
        },
        {
          id: 'meeting_scheduler',
          content: 'Schedule a demo meeting with our team to see how our email management platform can transform your business communication. Available time slots: Monday-Friday 9AM-5PM EST. Book at: https://calendly.com/our-company/demo',
          metadata: {
            type: 'meeting_link',
            title: 'Demo Meeting Scheduler',
            category: 'sales'
          }
        },
        {
          id: 'pricing_basic',
          content: 'Basic Plan: $29/month - Up to 5 email accounts, AI categorization, basic search. Perfect for small teams and startups.',
          metadata: {
            type: 'pricing',
            title: 'Basic Plan Pricing',
            category: 'pricing'
          }
        },
        {
          id: 'pricing_pro',
          content: 'Pro Plan: $79/month - Up to 25 email accounts, advanced AI features, custom integrations, priority support. Ideal for growing businesses.',
          metadata: {
            type: 'pricing',
            title: 'Pro Plan Pricing',
            category: 'pricing'
          }
        },
        {
          id: 'pricing_enterprise',
          content: 'Enterprise Plan: $199/month - Unlimited email accounts, white-label options, dedicated support, custom AI training. For large organizations.',
          metadata: {
            type: 'pricing',
            title: 'Enterprise Plan Pricing',
            category: 'pricing'
          }
        },
        {
          id: 'integration_imap',
          content: 'We support all major email providers including Gmail, Outlook, Yahoo, and custom IMAP servers. Setup takes less than 5 minutes with our guided configuration.',
          metadata: {
            type: 'product_info',
            title: 'Email Provider Integration',
            category: 'technical'
          }
        },
        {
          id: 'security_compliance',
          content: 'Your data security is our priority. We use end-to-end encryption, SOC 2 compliance, and never store your email passwords. All data is processed securely in the cloud.',
          metadata: {
            type: 'product_info',
            title: 'Security & Compliance',
            category: 'security'
          }
        },
        {
          id: 'support_contact',
          content: 'Need help? Contact our support team at support@ourcompany.com or call +1-800-OUR-HELP. We offer 24/7 support for Pro and Enterprise customers.',
          metadata: {
            type: 'faq',
            title: 'Support Contact Information',
            category: 'support'
          }
        }
      ];

      // Store documents (without embeddings for now - they'll be generated when needed)
      const points = defaultData.map((doc, index) => ({
        id: index + 1,
        vector: new Array(768).fill(0), // Placeholder - will be replaced with actual embeddings
        payload: {
          id: doc.id,
          content: doc.content,
          metadata: doc.metadata
        }
      }));

      await this.client.upsert(this.collectionName, {
        points
      });

      logger.info(`Initialized product data with ${defaultData.length} documents`);
    } catch (error) {
      logger.error('Failed to initialize product data:', error);
      throw error;
    }
  }

  async addDocument(document: VectorDocument, embedding: number[]): Promise<void> {
    try {
      await this.client.upsert(this.collectionName, {
        points: [{
          id: document.id,
          vector: embedding,
          payload: {
            id: document.id,
            content: document.content,
            metadata: document.metadata
          }
        }]
      });

      logger.info(`Added document to vector database: ${document.id}`);
    } catch (error) {
      logger.error(`Failed to add document ${document.id}:`, error);
      throw error;
    }
  }

  async searchSimilar(queryEmbedding: number[], limit: number = 3): Promise<VectorDocument[]> {
    try {
      const searchResult = await this.client.search(this.collectionName, {
        vector: queryEmbedding,
        limit,
        with_payload: true
      });

      return searchResult.map(result => ({
        id: result.payload.id,
        content: result.payload.content,
        metadata: result.payload.metadata,
        embedding: result.vector
      }));
    } catch (error) {
      logger.error('Failed to search similar documents:', error);
      throw error;
    }
  }

  async getDocumentById(id: string): Promise<VectorDocument | null> {
    try {
      const result = await this.client.retrieve(this.collectionName, {
        ids: [id],
        with_payload: true
      });

      if (result.length > 0) {
        const doc = result[0];
        return {
          id: doc.payload.id,
          content: doc.payload.content,
          metadata: doc.payload.metadata,
          embedding: doc.vector
        };
      }

      return null;
    } catch (error) {
      logger.error(`Failed to get document ${id}:`, error);
      return null;
    }
  }

  async deleteDocument(id: string): Promise<void> {
    try {
      await this.client.delete(this.collectionName, {
        points: [id]
      });

      logger.info(`Deleted document: ${id}`);
    } catch (error) {
      logger.error(`Failed to delete document ${id}:`, error);
      throw error;
    }
  }

  async getStats(): Promise<any> {
    try {
      const info = await this.client.getCollection(this.collectionName);
      return {
        collectionName: this.collectionName,
        pointsCount: info.points_count,
        status: info.status
      };
    } catch (error) {
      logger.error('Failed to get vector database stats:', error);
      throw error;
    }
  }
}
