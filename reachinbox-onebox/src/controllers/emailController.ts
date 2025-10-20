import { Request, Response } from "express";
import { EmailOrchestrator } from "../services/emailOrchestrator";
import { EmailSearchParams } from "../types/email";
import logger from "../utils/logger";

export class EmailController {
    constructor(private emailOrchestrator: EmailOrchestrator) {}

    async searchEmails(req: Request, res: Response): Promise<void> {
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
            } = req.query;

            const searchParams: EmailSearchParams = {
                query: query as string,
                accountId: accountId as string,
                folder: folder as string,
                category: category as string,
                from: from as string,
                to: to as string,
                dateFrom: dateFrom ? new Date(dateFrom as string) : undefined,
                dateTo: dateTo ? new Date(dateTo as string) : undefined,
                page: parseInt(page as string, 10),
                limit: parseInt(limit as string, 10),
            };

            const results = await this.emailOrchestrator.searchEmails(
                searchParams
            );

            res.json({
                success: true,
                data: results,
            });
        } catch (error) {
            logger.error("Failed to search emails:", error);
            res.status(500).json({
                success: false,
                error: "Failed to search emails",
                message:
                    error instanceof Error ? error.message : "Unknown error",
            });
        }
    }

    async getEmailById(req: Request, res: Response): Promise<void> {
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
        } catch (error) {
            logger.error(`Failed to get email ${req.params.id}:`, error);
            res.status(500).json({
                success: false,
                error: "Failed to get email",
                message:
                    error instanceof Error ? error.message : "Unknown error",
            });
        }
    }

    async suggestReply(req: Request, res: Response): Promise<void> {
        try {
            const { id } = req.params;
            const { context } = req.body;

            const suggestedReply = await this.emailOrchestrator.suggestReply(
                id
            );

            res.json({
                success: true,
                data: {
                    emailId: id,
                    reply: suggestedReply,
                    context: context || [],
                },
            });
        } catch (error) {
            logger.error(
                `Failed to generate suggested reply for email ${req.params.id}:`,
                error
            );
            res.status(500).json({
                success: false,
                error: "Failed to generate suggested reply",
                message:
                    error instanceof Error ? error.message : "Unknown error",
            });
        }
    }

    async getStats(req: Request, res: Response): Promise<void> {
        try {
            const stats = await this.emailOrchestrator.getStats();

            res.json({
                success: true,
                data: stats,
            });
        } catch (error) {
            logger.error("Failed to get stats:", error);
            res.status(500).json({
                success: false,
                error: "Failed to get stats",
                message:
                    error instanceof Error ? error.message : "Unknown error",
            });
        }
    }

    async getConnectedAccounts(req: Request, res: Response): Promise<void> {
        try {
            const accounts = this.emailOrchestrator.getConnectedAccounts();

            res.json({
                success: true,
                data: {
                    accounts,
                    count: accounts.length,
                },
            });
        } catch (error) {
            logger.error("Failed to get connected accounts:", error);
            res.status(500).json({
                success: false,
                error: "Failed to get connected accounts",
                message:
                    error instanceof Error ? error.message : "Unknown error",
            });
        }
    }

    async checkAccountStatus(req: Request, res: Response): Promise<void> {
        try {
            const { accountId } = req.params;
            const isConnected =
                this.emailOrchestrator.isAccountConnected(accountId);

            res.json({
                success: true,
                data: {
                    accountId,
                    isConnected,
                },
            });
        } catch (error) {
            logger.error(
                `Failed to check account status for ${req.params.accountId}:`,
                error
            );
            res.status(500).json({
                success: false,
                error: "Failed to check account status",
                message:
                    error instanceof Error ? error.message : "Unknown error",
            });
        }
    }
}
