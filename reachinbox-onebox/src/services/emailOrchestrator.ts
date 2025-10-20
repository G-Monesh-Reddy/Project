import { EmailDocument } from '../types/email';
import { IMAPService } from './imapService';
import { ElasticsearchService } from './elasticsearchService';
import { AIService } from './aiService';
import { VectorService } from './vectorService';
import { WebhookService } from './webhookService';
import logger from '../utils/logger';

export class EmailOrchestrator {
  private imapService: IMAPService;
  private elasticsearchService: ElasticsearchService;
  private aiService: AIService;
  private vectorService: VectorService;
  private webhookService: WebhookService;

  constructor(
    elasticsearchService: ElasticsearchService,
    aiService: AIService,
    vectorService: VectorService,
    webhookService: WebhookService
  ) {
    this.elasticsearchService = elasticsearchService;
    this.aiService = aiService;
    this.vectorService = vectorService;
    this.webhookService = webhookService;

    // Initialize IMAP service with callbacks
    this.imapService = new IMAPService(
      this.handleNewEmail.bind(this),
      this.handleEmailUpdate.bind(this)
    );
  }

  async initialize(): Promise<void> {
    try {
      logger.info('Initializing Email Orchestrator...');

      // Initialize all services
      await this.elasticsearchService.initialize();
      await this.vectorService.initialize();

      logger.info('Email Orchestrator initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize Email Orchestrator:', error);
      throw error;
    }
  }

  async startEmailSync(accounts: any[]): Promise<void> {
    try {
      logger.info(`Starting email sync for ${accounts.length} accounts`);

      for (const account of accounts) {
        try {
          await this.imapService.connectToAccount(account);
          logger.info(`Started email sync for account: ${account.email}`);
        } catch (error) {
          logger.error(`Failed to start sync for account ${account.email}:`, error);
        }
      }
    } catch (error) {
      logger.error('Failed to start email sync:', error);
      throw error;
    }
  }

  private async handleNewEmail(email: EmailDocument): Promise<void> {
    try {
      logger.info(`Processing new email: ${email.id}`);

      // 1. Index in Elasticsearch
      await this.elasticsearchService.indexEmail(email);

      // 2. AI Categorization
      const categorization = await this.aiService.categorizeEmail(email);
      email.aiCategory = categorization.category;

      // 3. Update Elasticsearch with AI category
      await this.elasticsearchService.updateEmailCategory(email.id, email.aiCategory);

      // 4. Generate embeddings for RAG (if needed)
      if (email.body) {
        try {
          const embedding = await this.aiService.generateEmbedding(email.body);
          email.embeddings = embedding;
        } catch (error) {
          logger.warn(`Failed to generate embedding for email ${email.id}:`, error);
        }
      }

      // 5. Trigger webhooks for interested emails
      if (email.aiCategory === 'Interested') {
        try {
          await this.webhookService.notifyInterestedEmail(email);
          logger.info(`Webhook notifications sent for interested email: ${email.id}`);
        } catch (error) {
          logger.error(`Failed to send webhook notifications for email ${email.id}:`, error);
        }
      }

      logger.info(`Successfully processed email: ${email.id} (Category: ${email.aiCategory})`);
    } catch (error) {
      logger.error(`Failed to process new email ${email.id}:`, error);
    }
  }

  private async handleEmailUpdate(email: EmailDocument): Promise<void> {
    try {
      logger.info(`Processing email update: ${email.id}`);

      // Update in Elasticsearch
      await this.elasticsearchService.indexEmail(email);

      logger.info(`Successfully updated email: ${email.id}`);
    } catch (error) {
      logger.error(`Failed to process email update ${email.id}:`, error);
    }
  }

  async suggestReply(emailId: string): Promise<string> {
    try {
      // 1. Get email from Elasticsearch
      const email = await this.elasticsearchService.getEmailById(emailId);
      if (!email) {
        throw new Error(`Email ${emailId} not found`);
      }

      // 2. Generate query embedding from email content
      const queryEmbedding = await this.aiService.generateEmbedding(
        `${email.subject} ${email.body}`
      );

      // 3. Search for relevant context in vector database
      const relevantContext = await this.vectorService.searchSimilar(queryEmbedding, 3);
      const contextTexts = relevantContext.map(doc => doc.content);

      // 4. Generate suggested reply using RAG
      const replyResponse = await this.aiService.suggestReply(email, contextTexts);

      logger.info(`Generated suggested reply for email: ${emailId}`);
      return replyResponse.reply;
    } catch (error) {
      logger.error(`Failed to generate suggested reply for email ${emailId}:`, error);
      throw error;
    }
  }

  async searchEmails(params: any): Promise<any> {
    try {
      return await this.elasticsearchService.searchEmails(params);
    } catch (error) {
      logger.error('Failed to search emails:', error);
      throw error;
    }
  }

  async getEmailById(emailId: string): Promise<EmailDocument | null> {
    try {
      return await this.elasticsearchService.getEmailById(emailId);
    } catch (error) {
      logger.error(`Failed to get email ${emailId}:`, error);
      throw error;
    }
  }

  async getStats(): Promise<any> {
    try {
      const [elasticsearchStats, vectorStats] = await Promise.all([
        this.elasticsearchService.getStats(),
        this.vectorService.getStats()
      ]);

      return {
        elasticsearch: elasticsearchStats,
        vector: vectorStats,
        connectedAccounts: this.imapService.getConnectedAccounts()
      };
    } catch (error) {
      logger.error('Failed to get stats:', error);
      throw error;
    }
  }

  async stopEmailSync(): Promise<void> {
    try {
      await this.imapService.disconnectAll();
      logger.info('Email sync stopped for all accounts');
    } catch (error) {
      logger.error('Failed to stop email sync:', error);
      throw error;
    }
  }

  async disconnectAccount(accountId: string): Promise<void> {
    try {
      await this.imapService.disconnectAccount(accountId);
      logger.info(`Disconnected account: ${accountId}`);
    } catch (error) {
      logger.error(`Failed to disconnect account ${accountId}:`, error);
      throw error;
    }
  }

  isAccountConnected(accountId: string): boolean {
    return this.imapService.isConnected(accountId);
  }

  getConnectedAccounts(): string[] {
    return this.imapService.getConnectedAccounts();
  }
}
