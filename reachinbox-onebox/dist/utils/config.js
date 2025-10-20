"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.config = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
exports.config = {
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
exports.default = exports.config;
//# sourceMappingURL=config.js.map