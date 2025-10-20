import { Client } from "@elastic/elasticsearch";
import {
    EmailDocument,
    EmailSearchParams,
    EmailSearchResult,
} from "../types/email";
import logger from "../utils/logger";

export class ElasticsearchService {
    private client: Client;
    private readonly indexName = "emails";

    constructor(elasticsearchUrl: string) {
        this.client = new Client({
            node: elasticsearchUrl,
            maxRetries: 5,
            requestTimeout: 60000,
            sniffOnStart: true,
        });
    }

    async initialize(): Promise<void> {
        try {
            // Check if Elasticsearch is available
            await this.client.ping();
            logger.info("Connected to Elasticsearch");

            // Create index if it doesn't exist
            const exists = await this.client.indices.exists({
                index: this.indexName,
            });

            if (!exists) {
                await this.createIndex();
                logger.info(`Created Elasticsearch index: ${this.indexName}`);
            } else {
                logger.info(
                    `Elasticsearch index ${this.indexName} already exists`
                );
            }
        } catch (error) {
            logger.error("Failed to initialize Elasticsearch:", error);
            throw error;
        }
    }

    private async createIndex(): Promise<void> {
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

    async indexEmail(email: EmailDocument): Promise<void> {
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

            logger.info(`Indexed email: ${email.id}`);
        } catch (error) {
            logger.error(`Failed to index email ${email.id}:`, error);
            throw error;
        }
    }

    async updateEmailCategory(
        emailId: string,
        category: string
    ): Promise<void> {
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

            logger.info(`Updated email category: ${emailId} -> ${category}`);
        } catch (error) {
            logger.error(`Failed to update email category ${emailId}:`, error);
            throw error;
        }
    }

    async searchEmails(params: EmailSearchParams): Promise<EmailSearchResult> {
        try {
            const {
                query,
                accountId,
                folder,
                category,
                from,
                to,
                dateFrom,
                dateTo,
                page = 1,
                limit = 20,
            } = params;

            const fromIndex = (page - 1) * limit;
            const size = limit;

            // Build the query
            const mustQueries: any[] = [];
            const filterQueries: any[] = [];

            // Text search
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

            // Filters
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
                const dateRange: any = {};
                if (dateFrom) dateRange.gte = dateFrom.toISOString();
                if (dateTo) dateRange.lte = dateTo.toISOString();

                filterQueries.push({
                    range: {
                        date: dateRange,
                    },
                });
            }

            const searchBody: any = {
                query: {
                    bool: {
                        must:
                            mustQueries.length > 0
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

            const emails = response.body.hits.hits.map((hit: any) => ({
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
        } catch (error) {
            logger.error("Failed to search emails:", error);
            throw error;
        }
    }

    async getEmailById(emailId: string): Promise<EmailDocument | null> {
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
        } catch (error) {
            if (error.statusCode === 404) {
                return null;
            }
            logger.error(`Failed to get email ${emailId}:`, error);
            throw error;
        }
    }

    async deleteEmail(emailId: string): Promise<void> {
        try {
            await this.client.delete({
                index: this.indexName,
                id: emailId,
            });

            logger.info(`Deleted email: ${emailId}`);
        } catch (error) {
            if (error.statusCode === 404) {
                logger.warn(`Email ${emailId} not found for deletion`);
                return;
            }
            logger.error(`Failed to delete email ${emailId}:`, error);
            throw error;
        }
    }

    async getStats(): Promise<any> {
        try {
            const response = await this.client.count({
                index: this.indexName,
            });

            return {
                totalEmails: response.body.count,
                indexName: this.indexName,
            };
        } catch (error) {
            logger.error("Failed to get Elasticsearch stats:", error);
            throw error;
        }
    }

    async close(): Promise<void> {
        await this.client.close();
    }
}
