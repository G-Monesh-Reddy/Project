"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const morgan_1 = __importDefault(require("morgan"));
const config_1 = require("./utils/config");
const logger_1 = __importDefault(require("./utils/logger"));
const elasticsearchService_1 = require("./services/elasticsearchService");
const aiService_1 = require("./services/aiService");
const vectorService_1 = require("./services/vectorService");
const webhookService_1 = require("./services/webhookService");
const emailOrchestrator_1 = require("./services/emailOrchestrator");
const emailController_1 = require("./controllers/emailController");
class App {
    constructor() {
        this.app = (0, express_1.default)();
        this.setupMiddleware();
        this.initializeServices();
        this.setupRoutes();
    }
    setupMiddleware() {
        this.app.use((0, helmet_1.default)());
        this.app.use((0, cors_1.default)());
        this.app.use((0, morgan_1.default)('combined', {
            stream: {
                write: (message) => logger_1.default.info(message.trim())
            }
        }));
        this.app.use(express_1.default.json({ limit: '10mb' }));
        this.app.use(express_1.default.urlencoded({ extended: true, limit: '10mb' }));
        this.app.use((req, res, next) => {
            logger_1.default.info(`${req.method} ${req.path} - ${req.ip}`);
            next();
        });
    }
    initializeServices() {
        try {
            const elasticsearchService = new elasticsearchService_1.ElasticsearchService(config_1.config.elasticsearch.url);
            const aiService = new aiService_1.AIService(config_1.config.gemini.apiKey);
            const vectorService = new vectorService_1.VectorService(config_1.config.qdrant.url);
            const webhookService = new webhookService_1.WebhookService(config_1.config.slack.webhookUrl, config_1.config.webhook.siteUrl);
            this.emailOrchestrator = new emailOrchestrator_1.EmailOrchestrator(elasticsearchService, aiService, vectorService, webhookService);
            this.emailController = new emailController_1.EmailController(this.emailOrchestrator);
            logger_1.default.info('Services initialized successfully');
        }
        catch (error) {
            logger_1.default.error('Failed to initialize services:', error);
            throw error;
        }
    }
    setupRoutes() {
        this.app.get('/health', (req, res) => {
            res.json({
                status: 'healthy',
                timestamp: new Date().toISOString(),
                uptime: process.uptime()
            });
        });
        this.app.get('/api/emails/search', this.emailController.searchEmails.bind(this.emailController));
        this.app.get('/api/emails/:id', this.emailController.getEmailById.bind(this.emailController));
        this.app.post('/api/emails/:id/suggest-reply', this.emailController.suggestReply.bind(this.emailController));
        this.app.get('/api/stats', this.emailController.getStats.bind(this.emailController));
        this.app.get('/api/accounts', this.emailController.getConnectedAccounts.bind(this.emailController));
        this.app.get('/api/accounts/:accountId/status', this.emailController.checkAccountStatus.bind(this.emailController));
        this.app.use(express_1.default.static('public'));
        this.app.get('*', (req, res) => {
            res.sendFile('index.html', { root: 'public' });
        });
        this.app.use((err, req, res, next) => {
            logger_1.default.error('Unhandled error:', err);
            res.status(500).json({
                success: false,
                error: 'Internal server error',
                message: config_1.config.nodeEnv === 'development' ? err.message : 'Something went wrong'
            });
        });
        this.app.use((req, res) => {
            res.status(404).json({
                success: false,
                error: 'Not found',
                message: `Route ${req.path} not found`
            });
        });
    }
    async start() {
        try {
            await this.emailOrchestrator.initialize();
            if (config_1.config.emailAccounts.length > 0) {
                await this.emailOrchestrator.startEmailSync(config_1.config.emailAccounts);
                logger_1.default.info(`Started email sync for ${config_1.config.emailAccounts.length} accounts`);
            }
            else {
                logger_1.default.warn('No email accounts configured');
            }
            this.app.listen(config_1.config.port, () => {
                logger_1.default.info(`Server running on port ${config_1.config.port}`);
                logger_1.default.info(`Environment: ${config_1.config.nodeEnv}`);
                logger_1.default.info(`Health check: http://localhost:${config_1.config.port}/health`);
            });
        }
        catch (error) {
            logger_1.default.error('Failed to start application:', error);
            process.exit(1);
        }
    }
    async stop() {
        try {
            await this.emailOrchestrator.stopEmailSync();
            logger_1.default.info('Application stopped gracefully');
        }
        catch (error) {
            logger_1.default.error('Error stopping application:', error);
        }
    }
}
exports.default = App;
//# sourceMappingURL=app.js.map