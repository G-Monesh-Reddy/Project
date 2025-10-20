import dotenv from 'dotenv';
import { AppConfig } from '../types/config';

dotenv.config();

export const config: AppConfig = {
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  elasticsearch: {
    url: process.env.ELASTICSEARCH_URL || 'http://localhost:9200',
  },
  qdrant: {
    url: process.env.QDRANT_URL || 'http://localhost:6333',
  },
  gemini: {
    apiKey: process.env.GEMINI_API_KEY || '',
  },
  slack: {
    webhookUrl: process.env.SLACK_WEBHOOK_URL || '',
  },
  webhook: {
    siteUrl: process.env.WEBHOOK_SITE_URL || '',
  },
  emailAccounts: JSON.parse(process.env.EMAIL_ACCOUNTS || '[]'),
};

export default config;
