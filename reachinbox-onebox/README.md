# ReachInbox Onebox - Real-Time AI Email Management

A comprehensive AI-powered email management system that provides real-time email synchronization, intelligent categorization, and RAG-powered reply suggestions.

## 🚀 Features

### Core Functionality
- **Real-Time Email Sync**: IMAP IDLE-based synchronization (no polling)
- **AI Email Categorization**: Gemini-powered classification into 5 categories
- **Advanced Search**: Elasticsearch-powered full-text search with filtering
- **RAG-Powered Suggestions**: Context-aware reply generation using vector database
- **Webhook Integration**: Slack notifications and external automation triggers

### AI Categories
- 🎯 **Interested**: Genuine interest in products/services
- 📅 **Meeting Booked**: Scheduled meetings or appointments
- ❌ **Not Interested**: Explicit disinterest or unsubscribes
- 🚫 **Spam**: Unsolicited or irrelevant content
- 🏖️ **Out of Office**: Automated vacation/absence replies

## 🏗️ Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   IMAP Service  │───▶│  Email Orchestrator │───▶│ Elasticsearch  │
│  (Real-time)    │    │                  │    │   (Search)     │
└─────────────────┘    └──────────────────┘    └─────────────────┘
                                │
                                ▼
                       ┌──────────────────┐
                       │   AI Service     │
                       │   (Gemini API)   │
                       └──────────────────┘
                                │
                                ▼
                       ┌──────────────────┐    ┌─────────────────┐
                       │ Vector Database  │◀───│  RAG Pipeline  │
                       │   (Qdrant)       │    │                 │
                       └──────────────────┘    └─────────────────┘
```

## 🛠️ Technology Stack

- **Backend**: Node.js, TypeScript, Express
- **Email Sync**: node-imap with IDLE support
- **Search**: Elasticsearch 7.17.1
- **Vector DB**: Qdrant
- **AI**: Google Gemini API
- **Frontend**: Vanilla HTML/CSS/JavaScript
- **Containerization**: Docker & Docker Compose

## 📋 Prerequisites

- Node.js 16+ 
- Docker & Docker Compose
- Gmail/IMAP account with app passwords
- Gemini API key
- Slack webhook URL (optional)
- Webhook.site URL (optional)

## 🚀 Quick Start

### 1. Clone and Setup

```bash
git clone <repository-url>
cd reachinbox-onebox
npm install
```

### 2. Environment Configuration

Copy the example environment file and configure:

```bash
cp env.example .env
```

Edit `.env` with your credentials:

```env
# Email Account Configuration
EMAIL_ACCOUNTS='[
  {
    "id": "account1",
    "email": "your-email@gmail.com",
    "password": "your-app-password",
    "imap": {
      "host": "imap.gmail.com",
      "port": 993,
      "tls": true
    }
  }
]'

# Elasticsearch Configuration
ELASTICSEARCH_URL=http://localhost:9200

# Qdrant Configuration
QDRANT_URL=http://localhost:6333

# Gemini API Configuration
GEMINI_API_KEY=your-gemini-api-key

# Slack Webhook Configuration (optional)
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/YOUR/SLACK/WEBHOOK

# Generic Webhook Configuration (optional)
WEBHOOK_SITE_URL=https://webhook.site/your-unique-url

# Server Configuration
PORT=3000
NODE_ENV=development
```

### 3. Start Infrastructure

```bash
# Start Elasticsearch and Qdrant
npm run docker:up

# Check services are running
npm run docker:logs
```

### 4. Build and Run

```bash
# Build TypeScript
npm run build

# Start the application
npm start

# Or run in development mode
npm run dev
```

### 5. Access the Application

Open your browser and navigate to:
- **Web Interface**: http://localhost:3000
- **Health Check**: http://localhost:3000/health
- **API Documentation**: http://localhost:3000/api

## 📚 API Endpoints

### Email Management
- `GET /api/emails/search` - Search emails with filters
- `GET /api/emails/:id` - Get specific email
- `POST /api/emails/:id/suggest-reply` - Generate AI reply suggestion

### System Information
- `GET /api/stats` - System statistics
- `GET /api/accounts` - Connected email accounts
- `GET /api/accounts/:id/status` - Account connection status

### Health & Monitoring
- `GET /health` - Application health check

## 🔧 Configuration

### Email Account Setup

1. **Gmail Setup**:
   - Enable 2-factor authentication
   - Generate app-specific password
   - Use IMAP settings: `imap.gmail.com:993`

2. **Other Providers**:
   - Configure appropriate IMAP settings
   - Ensure IMAP IDLE support

### AI Configuration

The system uses Google Gemini API for:
- Email categorization
- Embedding generation
- Reply suggestions

Configure your API key in the `.env` file.

### Webhook Setup

1. **Slack Integration**:
   - Create Slack app
   - Add incoming webhook
   - Configure webhook URL

2. **Generic Webhooks**:
   - Use webhook.site for testing
   - Configure automation endpoints

## 🏃‍♂️ Development

### Project Structure

```
src/
├── controllers/     # API route handlers
├── services/        # Core business logic
├── types/          # TypeScript interfaces
├── utils/          # Utilities and configuration
├── app.ts          # Express application setup
└── index.ts        # Application entry point
```

### Key Services

- **IMAPService**: Real-time email synchronization
- **ElasticsearchService**: Search and indexing
- **AIService**: Gemini API integration
- **VectorService**: RAG pipeline management
- **WebhookService**: External integrations
- **EmailOrchestrator**: Main coordination service

### Development Commands

```bash
# Development with hot reload
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Docker management
npm run docker:up
npm run docker:down
npm run docker:logs
```

## 🧪 Testing

### Manual Testing Checklist

1. **Email Sync**:
   - [ ] Send test email to configured account
   - [ ] Verify real-time detection (no polling)
   - [ ] Check Elasticsearch indexing

2. **AI Categorization**:
   - [ ] Verify correct category assignment
   - [ ] Test all 5 categories
   - [ ] Check confidence scores

3. **Search Functionality**:
   - [ ] Test full-text search
   - [ ] Verify filtering by account/folder/category
   - [ ] Check pagination

4. **RAG Suggestions**:
   - [ ] Generate reply suggestions
   - [ ] Verify context relevance
   - [ ] Test with different email types

5. **Webhook Integration**:
   - [ ] Test Slack notifications
   - [ ] Verify external webhook triggers
   - [ ] Check error handling

## 📊 Monitoring

### Health Checks

- **Application**: `GET /health`
- **Elasticsearch**: Check cluster status
- **Qdrant**: Verify collection status
- **IMAP**: Monitor connection status

### Logging

The application uses Winston for structured logging:
- Error logs: `logs/error.log`
- Combined logs: `logs/combined.log`
- Console output in development

## 🚨 Troubleshooting

### Common Issues

1. **IMAP Connection Failed**:
   - Verify credentials and app passwords
   - Check IMAP settings
   - Ensure IMAP IDLE support

2. **Elasticsearch Connection**:
   - Verify Docker container is running
   - Check port 9200 accessibility
   - Review container logs

3. **AI Categorization Issues**:
   - Verify Gemini API key
   - Check API rate limits
   - Review error logs

4. **Vector Database Errors**:
   - Ensure Qdrant container is running
   - Check port 6333 accessibility
   - Verify collection creation

### Debug Mode

Enable debug logging:

```bash
LOG_LEVEL=debug npm run dev
```

## 🔒 Security Considerations

- Store credentials securely (environment variables)
- Use app-specific passwords for email accounts
- Implement rate limiting for API endpoints
- Secure webhook endpoints
- Regular security updates for dependencies

## 📈 Performance

### Optimization Tips

- Monitor Elasticsearch cluster health
- Tune IMAP connection settings
- Implement connection pooling
- Use appropriate indexing strategies
- Monitor memory usage

### Scaling

- Horizontal scaling with load balancers
- Elasticsearch cluster scaling
- Vector database clustering
- Database connection pooling

## 🤝 Contributing

1. Fork the repository
2. Create feature branch
3. Implement changes with tests
4. Submit pull request

## 📄 License

MIT License - see LICENSE file for details

## 🆘 Support

For issues and questions:
- Check troubleshooting section
- Review application logs
- Create GitHub issue
- Contact development team

---

**Built with ❤️ for intelligent email management**
