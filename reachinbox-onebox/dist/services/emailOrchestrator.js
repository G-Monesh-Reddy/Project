"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EmailOrchestrator = void 0;
const imapService_1 = require("./imapService");
const logger_1 = __importDefault(require("../utils/logger"));
class EmailOrchestrator {
    constructor(elasticsearchService, aiService, vectorService, webhookService) {
        this.elasticsearchService = elasticsearchService;
        this.aiService = aiService;
        this.vectorService = vectorService;
        this.webhookService = webhookService;
        this.imapService = new imapService_1.IMAPService(this.handleNewEmail.bind(this), this.handleEmailUpdate.bind(this));
    }
    async initialize() {
        try {
            logger_1.default.info('Initializing Email Orchestrator...');
            await this.elasticsearchService.initialize();
            await this.vectorService.initialize();
            logger_1.default.info('Email Orchestrator initialized successfully');
        }
        catch (error) {
            logger_1.default.error('Failed to initialize Email Orchestrator:', error);
            throw error;
        }
    }
    async startEmailSync(accounts) {
        try {
            logger_1.default.info(`Starting email sync for ${accounts.length} accounts`);
            for (const account of accounts) {
                try {
                    await this.imapService.connectToAccount(account);
                    logger_1.default.info(`Started email sync for account: ${account.email}`);
                }
                catch (error) {
                    logger_1.default.error(`Failed to start sync for account ${account.email}:`, error);
                }
            }
        }
        catch (error) {
            logger_1.default.error('Failed to start email sync:', error);
            throw error;
        }
    }
    async handleNewEmail(email) {
        try {
            logger_1.default.info(`Processing new email: ${email.id}`);
            await this.elasticsearchService.indexEmail(email);
            const categorization = await this.aiService.categorizeEmail(email);
            email.aiCategory = categorization.category;
            await this.elasticsearchService.updateEmailCategory(email.id, email.aiCategory);
            if (email.body) {
                try {
                    const embedding = await this.aiService.generateEmbedding(email.body);
                    email.embeddings = embedding;
                }
                catch (error) {
                    logger_1.default.warn(`Failed to generate embedding for email ${email.id}:`, error);
                }
            }
            if (email.aiCategory === 'Interested') {
                try {
                    await this.webhookService.notifyInterestedEmail(email);
                    logger_1.default.info(`Webhook notifications sent for interested email: ${email.id}`);
                }
                catch (error) {
                    logger_1.default.error(`Failed to send webhook notifications for email ${email.id}:`, error);
                }
            }
            logger_1.default.info(`Successfully processed email: ${email.id} (Category: ${email.aiCategory})`);
        }
        catch (error) {
            logger_1.default.error(`Failed to process new email ${email.id}:`, error);
        }
    }
    async handleEmailUpdate(email) {
        try {
            logger_1.default.info(`Processing email update: ${email.id}`);
            await this.elasticsearchService.indexEmail(email);
            logger_1.default.info(`Successfully updated email: ${email.id}`);
        }
        catch (error) {
            logger_1.default.error(`Failed to process email update ${email.id}:`, error);
        }
    }
    async suggestReply(emailId) {
        try {
            const email = await this.elasticsearchService.getEmailById(emailId);
            if (!email) {
                throw new Error(`Email ${emailId} not found`);
            }
            const queryEmbedding = await this.aiService.generateEmbedding(`${email.subject} ${email.body}`);
            const relevantContext = await this.vectorService.searchSimilar(queryEmbedding, 3);
            const contextTexts = relevantContext.map(doc => doc.content);
            const replyResponse = await this.aiService.suggestReply(email, contextTexts);
            logger_1.default.info(`Generated suggested reply for email: ${emailId}`);
            return replyResponse.reply;
        }
        catch (error) {
            logger_1.default.error(`Failed to generate suggested reply for email ${emailId}:`, error);
            throw error;
        }
    }
    async searchEmails(params) {
        try {
            return await this.elasticsearchService.searchEmails(params);
        }
        catch (error) {
            logger_1.default.error('Failed to search emails:', error);
            throw error;
        }
    }
    async getEmailById(emailId) {
        try {
            return await this.elasticsearchService.getEmailById(emailId);
        }
        catch (error) {
            logger_1.default.error(`Failed to get email ${emailId}:`, error);
            throw error;
        }
    }
    async getStats() {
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
        }
        catch (error) {
            logger_1.default.error('Failed to get stats:', error);
            throw error;
        }
    }
    async stopEmailSync() {
        try {
            await this.imapService.disconnectAll();
            logger_1.default.info('Email sync stopped for all accounts');
        }
        catch (error) {
            logger_1.default.error('Failed to stop email sync:', error);
            throw error;
        }
    }
    async disconnectAccount(accountId) {
        try {
            await this.imapService.disconnectAccount(accountId);
            logger_1.default.info(`Disconnected account: ${accountId}`);
        }
        catch (error) {
            logger_1.default.error(`Failed to disconnect account ${accountId}:`, error);
            throw error;
        }
    }
    isAccountConnected(accountId) {
        return this.imapService.isConnected(accountId);
    }
    getConnectedAccounts() {
        return this.imapService.getConnectedAccounts();
    }
}
exports.EmailOrchestrator = EmailOrchestrator;
//# sourceMappingURL=emailOrchestrator.js.map