"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ElasticsearchService = void 0;
const elasticsearch_1 = require("@elastic/elasticsearch");
const logger_1 = __importDefault(require("../utils/logger"));
class ElasticsearchService {
    constructor(elasticsearchUrl) {
        this.indexName = "emails";
        this.client = new elasticsearch_1.Client({
            node: elasticsearchUrl,
            maxRetries: 5,
            requestTimeout: 60000,
            sniffOnStart: true,
        });
    }
    async initialize() {
        try {
            await this.client.ping();
            logger_1.default.info("Connected to Elasticsearch");
            const exists = await this.client.indices.exists({
                index: this.indexName,
            });
            if (!exists) {
                await this.createIndex();
                logger_1.default.info(`Created Elasticsearch index: ${this.indexName}`);
            }
            else {
                logger_1.default.info(`Elasticsearch index ${this.indexName} already exists`);
            }
        }
        catch (error) {
            logger_1.default.error("Failed to initialize Elasticsearch:", error);
            throw error;
        }
    }
    async createIndex() {
        await this.client.indices.create({
            index: this.indexName,
            body: {
                mappings: {
                    properties: {
                        id: { type: "keyword" },
                        accountId: { type: "keyword" },
                        folder: { type: "keyword" },
                        subject: {
                            type: "text",
                            analyzer: "standard",
                            fields: {
                                keyword: { type: "keyword" },
                            },
                        },
                        body: {
                            type: "text",
                            analyzer: "standard",
                        },
                        from: {
                            type: "text",
                            fields: {
                                keyword: { type: "keyword" },
                            },
                        },
                        to: { type: "keyword" },
                        date: { type: "date" },
                        aiCategory: { type: "keyword" },
                        indexedAt: { type: "date" },
                        threadId: { type: "keyword" },
                        messageId: { type: "keyword" },
                    },
                },
                settings: {
                    number_of_shards: 1,
                    number_of_replicas: 0,
                    analysis: {
                        analyzer: {
                            email_analyzer: {
                                type: "custom",
                                tokenizer: "standard",
                                filter: ["lowercase", "stop", "snowball"],
                            },
                        },
                    },
                },
            },
        });
    }
    async indexEmail(email) {
        try {
            await this.client.index({
                index: this.indexName,
                id: email.id,
                body: {
                    ...email,
                    date: email.date.toISOString(),
                    indexedAt: email.indexedAt.toISOString(),
                },
            });
            logger_1.default.info(`Indexed email: ${email.id}`);
        }
        catch (error) {
            logger_1.default.error(`Failed to index email ${email.id}:`, error);
            throw error;
        }
    }
    async updateEmailCategory(emailId, category) {
        try {
            await this.client.update({
                index: this.indexName,
                id: emailId,
                body: {
                    doc: {
                        aiCategory: category,
                    },
                },
            });
            logger_1.default.info(`Updated email category: ${emailId} -> ${category}`);
        }
        catch (error) {
            logger_1.default.error(`Failed to update email category ${emailId}:`, error);
            throw error;
        }
    }
    async searchEmails(params) {
        try {
            const { query, accountId, folder, category, from, to, dateFrom, dateTo, page = 1, limit = 20, } = params;
            const fromIndex = (page - 1) * limit;
            const size = limit;
            const mustQueries = [];
            const filterQueries = [];
            if (query) {
                mustQueries.push({
                    multi_match: {
                        query,
                        fields: ["subject^2", "body", "from"],
                        type: "best_fields",
                        fuzziness: "AUTO",
                    },
                });
            }
            if (accountId) {
                filterQueries.push({ term: { accountId } });
            }
            if (folder) {
                filterQueries.push({ term: { folder } });
            }
            if (category) {
                filterQueries.push({ term: { aiCategory: category } });
            }
            if (from) {
                filterQueries.push({
                    wildcard: {
                        "from.keyword": `*${from}*`,
                    },
                });
            }
            if (to) {
                filterQueries.push({
                    wildcard: {
                        to: `*${to}*`,
                    },
                });
            }
            if (dateFrom || dateTo) {
                const dateRange = {};
                if (dateFrom)
                    dateRange.gte = dateFrom.toISOString();
                if (dateTo)
                    dateRange.lte = dateTo.toISOString();
                filterQueries.push({
                    range: {
                        date: dateRange,
                    },
                });
            }
            const searchBody = {
                query: {
                    bool: {
                        must: mustQueries.length > 0
                            ? mustQueries
                            : [{ match_all: {} }],
                        filter: filterQueries,
                    },
                },
                sort: [{ date: { order: "desc" } }],
                from: fromIndex,
                size,
            };
            const response = await this.client.search({
                index: this.indexName,
                body: searchBody,
            });
            const emails = response.body.hits.hits.map((hit) => ({
                ...hit._source,
                date: new Date(hit._source.date),
                indexedAt: new Date(hit._source.indexedAt),
            }));
            const total = response.body.hits.total.value;
            const totalPages = Math.ceil(total / limit);
            return {
                emails,
                total,
                page,
                limit,
                totalPages,
            };
        }
        catch (error) {
            logger_1.default.error("Failed to search emails:", error);
            throw error;
        }
    }
    async getEmailById(emailId) {
        try {
            const response = await this.client.get({
                index: this.indexName,
                id: emailId,
            });
            if (response.body.found) {
                const email = response.body._source;
                return {
                    ...email,
                    date: new Date(email.date),
                    indexedAt: new Date(email.indexedAt),
                };
            }
            return null;
        }
        catch (error) {
            if (error.statusCode === 404) {
                return null;
            }
            logger_1.default.error(`Failed to get email ${emailId}:`, error);
            throw error;
        }
    }
    async deleteEmail(emailId) {
        try {
            await this.client.delete({
                index: this.indexName,
                id: emailId,
            });
            logger_1.default.info(`Deleted email: ${emailId}`);
        }
        catch (error) {
            if (error.statusCode === 404) {
                logger_1.default.warn(`Email ${emailId} not found for deletion`);
                return;
            }
            logger_1.default.error(`Failed to delete email ${emailId}:`, error);
            throw error;
        }
    }
    async getStats() {
        try {
            const response = await this.client.count({
                index: this.indexName,
            });
            return {
                totalEmails: response.body.count,
                indexName: this.indexName,
            };
        }
        catch (error) {
            logger_1.default.error("Failed to get Elasticsearch stats:", error);
            throw error;
        }
    }
    async close() {
        await this.client.close();
    }
}
exports.ElasticsearchService = ElasticsearchService;
//# sourceMappingURL=elasticsearchService.js.map