import { EmailAccount, EmailDocument } from '../types/email';
export declare class IMAPService {
    private onNewEmail;
    private onEmailUpdate;
    private connections;
    private isIdle;
    constructor(onNewEmail: (email: EmailDocument) => Promise<void>, onEmailUpdate: (email: EmailDocument) => Promise<void>);
    connectToAccount(account: EmailAccount): Promise<void>;
    private performInitialSync;
    private parseEmailHeader;
    private startIdle;
    private handleNewMail;
    private parseFullEmail;
    disconnectAccount(accountId: string): Promise<void>;
    disconnectAll(): Promise<void>;
    isConnected(accountId: string): boolean;
    getConnectedAccounts(): string[];
}
//# sourceMappingURL=imapService.d.ts.map