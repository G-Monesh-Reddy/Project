import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { config } from './utils/config';
import logger from './utils/logger';
import { ElasticsearchService } from './services/elasticsearchService';
import { AIService } from './services/aiService';
import { VectorService } from './services/vectorService';
import { WebhookService } from './services/webhookService';
import { EmailOrchestrator } from './services/emailOrchestrator';
import { EmailController } from './controllers/emailController';

class App {
  private app: express.Application;
  private emailOrchestrator: EmailOrchestrator;
  private emailController: EmailController;

  constructor() {
    this.app = express();
    this.setupMiddleware();
    this.initializeServices();
    this.setupRoutes();
  }

  private setupMiddleware(): void {
    // Security middleware
    this.app.use(helmet());
    this.app.use(cors());

    // Logging middleware
    this.app.use(morgan('combined', {
      stream: {
        write: (message: string) => logger.info(message.trim())
      }
    }));

    // Body parsing middleware
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Request logging
    this.app.use((req, res, next) => {
      logger.info(`${req.method} ${req.path} - ${req.ip}`);
      next();
    });
  }

  private initializeServices(): void {
    try {
      // Initialize core services
      const elasticsearchService = new ElasticsearchService(config.elasticsearch.url);
      const aiService = new AIService(config.gemini.apiKey);
      const vectorService = new VectorService(config.qdrant.url);
      const webhookService = new WebhookService(
        config.slack.webhookUrl,
        config.webhook.siteUrl
      );

      // Initialize orchestrator
      this.emailOrchestrator = new EmailOrchestrator(
        elasticsearchService,
        aiService,
        vectorService,
        webhookService
      );

      // Initialize controller
      this.emailController = new EmailController(this.emailOrchestrator);

      logger.info('Services initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize services:', error);
      throw error;
    }
  }

  private setupRoutes(): void {
    // Health check endpoint
    this.app.get('/health', (req, res) => {
      res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
      });
    });

    // API routes
    this.app.get('/api/emails/search', this.emailController.searchEmails.bind(this.emailController));
    this.app.get('/api/emails/:id', this.emailController.getEmailById.bind(this.emailController));
    this.app.post('/api/emails/:id/suggest-reply', this.emailController.suggestReply.bind(this.emailController));
    this.app.get('/api/stats', this.emailController.getStats.bind(this.emailController));
    this.app.get('/api/accounts', this.emailController.getConnectedAccounts.bind(this.emailController));
    this.app.get('/api/accounts/:accountId/status', this.emailController.checkAccountStatus.bind(this.emailController));

    // Serve static files for frontend
    this.app.use(express.static('public'));

    // Catch-all route for SPA
    this.app.get('*', (req, res) => {
      res.sendFile('index.html', { root: 'public' });
    });

    // Error handling middleware
    this.app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
      logger.error('Unhandled error:', err);
      res.status(500).json({
        success: false,
        error: 'Internal server error',
        message: config.nodeEnv === 'development' ? err.message : 'Something went wrong'
      });
    });

    // 404 handler
    this.app.use((req, res) => {
      res.status(404).json({
        success: false,
        error: 'Not found',
        message: `Route ${req.path} not found`
      });
    });
  }

  async start(): Promise<void> {
    try {
      // Initialize orchestrator
      await this.emailOrchestrator.initialize();

      // Start email sync if accounts are configured
      if (config.emailAccounts.length > 0) {
        await this.emailOrchestrator.startEmailSync(config.emailAccounts);
        logger.info(`Started email sync for ${config.emailAccounts.length} accounts`);
      } else {
        logger.warn('No email accounts configured');
      }

      // Start server
      this.app.listen(config.port, () => {
        logger.info(`Server running on port ${config.port}`);
        logger.info(`Environment: ${config.nodeEnv}`);
        logger.info(`Health check: http://localhost:${config.port}/health`);
      });
    } catch (error) {
      logger.error('Failed to start application:', error);
      process.exit(1);
    }
  }

  async stop(): Promise<void> {
    try {
      await this.emailOrchestrator.stopEmailSync();
      logger.info('Application stopped gracefully');
    } catch (error) {
      logger.error('Error stopping application:', error);
    }
  }
}

export default App;
