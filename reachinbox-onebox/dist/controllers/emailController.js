"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EmailController = void 0;
const logger_1 = __importDefault(require("../utils/logger"));
class EmailController {
    constructor(emailOrchestrator) {
        this.emailOrchestrator = emailOrchestrator;
    }
    async searchEmails(req, res) {
        try {
            const { query, accountId, folder, category, from, to, dateFrom, dateTo, page = 1, limit = 20, } = req.query;
            const searchParams = {
                query: query,
                accountId: accountId,
                folder: folder,
                category: category,
                from: from,
                to: to,
                dateFrom: dateFrom ? new Date(dateFrom) : undefined,
                dateTo: dateTo ? new Date(dateTo) : undefined,
                page: parseInt(page, 10),
                limit: parseInt(limit, 10),
            };
            const results = await this.emailOrchestrator.searchEmails(searchParams);
            res.json({
                success: true,
                data: results,
            });
        }
        catch (error) {
            logger_1.default.error("Failed to search emails:", error);
            res.status(500).json({
                success: false,
                error: "Failed to search emails",
                message: error instanceof Error ? error.message : "Unknown error",
            });
        }
    }
    async getEmailById(req, res) {
        try {
            const { id } = req.params;
            const email = await this.emailOrchestrator.getEmailById(id);
            if (!email) {
                res.status(404).json({
                    success: false,
                    error: "Email not found",
                });
                return;
            }
            res.json({
                success: true,
                data: email,
            });
        }
        catch (error) {
            logger_1.default.error(`Failed to get email ${req.params.id}:`, error);
            res.status(500).json({
                success: false,
                error: "Failed to get email",
                message: error instanceof Error ? error.message : "Unknown error",
            });
        }
    }
    async suggestReply(req, res) {
        try {
            const { id } = req.params;
            const { context } = req.body;
            const suggestedReply = await this.emailOrchestrator.suggestReply(id);
            res.json({
                success: true,
                data: {
                    emailId: id,
                    reply: suggestedReply,
                    context: context || [],
                },
            });
        }
        catch (error) {
            logger_1.default.error(`Failed to generate suggested reply for email ${req.params.id}:`, error);
            res.status(500).json({
                success: false,
                error: "Failed to generate suggested reply",
                message: error instanceof Error ? error.message : "Unknown error",
            });
        }
    }
    async getStats(req, res) {
        try {
            const stats = await this.emailOrchestrator.getStats();
            res.json({
                success: true,
                data: stats,
            });
        }
        catch (error) {
            logger_1.default.error("Failed to get stats:", error);
            res.status(500).json({
                success: false,
                error: "Failed to get stats",
                message: error instanceof Error ? error.message : "Unknown error",
            });
        }
    }
    async getConnectedAccounts(req, res) {
        try {
            const accounts = this.emailOrchestrator.getConnectedAccounts();
            res.json({
                success: true,
                data: {
                    accounts,
                    count: accounts.length,
                },
            });
        }
        catch (error) {
            logger_1.default.error("Failed to get connected accounts:", error);
            res.status(500).json({
                success: false,
                error: "Failed to get connected accounts",
                message: error instanceof Error ? error.message : "Unknown error",
            });
        }
    }
    async checkAccountStatus(req, res) {
        try {
            const { accountId } = req.params;
            const isConnected = this.emailOrchestrator.isAccountConnected(accountId);
            res.json({
                success: true,
                data: {
                    accountId,
                    isConnected,
                },
            });
        }
        catch (error) {
            logger_1.default.error(`Failed to check account status for ${req.params.accountId}:`, error);
            res.status(500).json({
                success: false,
                error: "Failed to check account status",
                message: error instanceof Error ? error.message : "Unknown error",
            });
        }
    }
}
exports.EmailController = EmailController;
//# sourceMappingURL=emailController.js.map