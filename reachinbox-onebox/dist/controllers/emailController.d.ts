import { Request, Response } from "express";
import { EmailOrchestrator } from "../services/emailOrchestrator";
export declare class EmailController {
    private emailOrchestrator;
    constructor(emailOrchestrator: EmailOrchestrator);
    searchEmails(req: Request, res: Response): Promise<void>;
    getEmailById(req: Request, res: Response): Promise<void>;
    suggestReply(req: Request, res: Response): Promise<void>;
    getStats(req: Request, res: Response): Promise<void>;
    getConnectedAccounts(req: Request, res: Response): Promise<void>;
    checkAccountStatus(req: Request, res: Response): Promise<void>;
}
//# sourceMappingURL=emailController.d.ts.map