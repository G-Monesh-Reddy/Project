"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.IMAPService = void 0;
const node_imap_1 = __importDefault(require("node-imap"));
const mailparser_1 = require("mailparser");
const logger_1 = __importDefault(require("../utils/logger"));
class IMAPService {
    constructor(onNewEmail, onEmailUpdate) {
        this.onNewEmail = onNewEmail;
        this.onEmailUpdate = onEmailUpdate;
        this.connections = new Map();
        this.isIdle = new Map();
    }
    async connectToAccount(account) {
        try {
            const imap = new node_imap_1.default({
                user: account.email,
                password: account.password,
                host: account.imap.host,
                port: account.imap.port,
                tls: account.imap.tls,
                tlsOptions: { rejectUnauthorized: false },
                keepalive: {
                    interval: 10000,
                    idleInterval: 300000,
                    forceNoop: true
                }
            });
            imap.once('ready', () => {
                logger_1.default.info(`Connected to IMAP for account: ${account.email}`);
                this.connections.set(account.id, imap);
                this.performInitialSync(account.id, imap);
            });
            imap.once('error', (err) => {
                logger_1.default.error(`IMAP connection error for ${account.email}:`, err);
                this.connections.delete(account.id);
            });
            imap.once('end', () => {
                logger_1.default.info(`IMAP connection ended for account: ${account.email}`);
                this.connections.delete(account.id);
                this.isIdle.delete(account.id);
            });
            imap.on('mail', () => {
                logger_1.default.info(`New mail detected for account: ${account.email}`);
                this.handleNewMail(account.id, imap);
            });
            imap.on('expunge', (seqno) => {
                logger_1.default.info(`Email expunged for account: ${account.email}, seqno: ${seqno}`);
            });
            imap.connect();
        }
        catch (error) {
            logger_1.default.error(`Failed to connect to IMAP for account ${account.email}:`, error);
            throw error;
        }
    }
    async performInitialSync(accountId, imap) {
        try {
            imap.openBox('INBOX', false, (err, box) => {
                if (err) {
                    logger_1.default.error(`Failed to open INBOX for account ${accountId}:`, err);
                    return;
                }
                logger_1.default.info(`INBOX opened for account ${accountId}, ${box.messages.total} messages`);
                const since = new Date();
                since.setDate(since.getDate() - 30);
                imap.search(['SINCE', since], (err, results) => {
                    if (err) {
                        logger_1.default.error(`Search failed for account ${accountId}:`, err);
                        return;
                    }
                    if (!results || results.length === 0) {
                        logger_1.default.info(`No emails found for account ${accountId}`);
                        this.startIdle(accountId, imap);
                        return;
                    }
                    const fetch = imap.fetch(results, {
                        bodies: 'HEADER.FIELDS (FROM TO SUBJECT DATE MESSAGE-ID)',
                        struct: true
                    });
                    fetch.on('message', (msg, seqno) => {
                        let buffer = '';
                        msg.on('body', (stream) => {
                            stream.on('data', (chunk) => {
                                buffer += chunk.toString('utf8');
                            });
                        });
                        msg.once('end', () => {
                            this.parseEmailHeader(buffer, accountId, 'INBOX', seqno);
                        });
                    });
                    fetch.once('end', () => {
                        logger_1.default.info(`Initial sync completed for account ${accountId}`);
                        this.startIdle(accountId, imap);
                    });
                    fetch.once('error', (err) => {
                        logger_1.default.error(`Fetch error during initial sync for account ${accountId}:`, err);
                        this.startIdle(accountId, imap);
                    });
                });
            });
        }
        catch (error) {
            logger_1.default.error(`Initial sync failed for account ${accountId}:`, error);
        }
    }
    async parseEmailHeader(headerBuffer, accountId, folder, seqno) {
        try {
            const lines = headerBuffer.split('\r\n');
            const email = {
                id: `${accountId}-${folder}-${seqno}`,
                accountId,
                folder,
                to: [],
                indexedAt: new Date(),
                aiCategory: 'Uncategorized'
            };
            for (const line of lines) {
                if (line.toLowerCase().startsWith('from:')) {
                    email.from = line.substring(5).trim();
                }
                else if (line.toLowerCase().startsWith('to:')) {
                    email.to = line.substring(3).trim().split(',').map(t => t.trim());
                }
                else if (line.toLowerCase().startsWith('subject:')) {
                    email.subject = line.substring(8).trim();
                }
                else if (line.toLowerCase().startsWith('date:')) {
                    email.date = new Date(line.substring(5).trim());
                }
            }
            if (email.id && email.from && email.subject) {
                await this.onNewEmail(email);
            }
        }
        catch (error) {
            logger_1.default.error(`Failed to parse email header:`, error);
        }
    }
    startIdle(accountId, imap) {
        if (this.isIdle.get(accountId)) {
            return;
        }
        try {
            imap.idle();
            this.isIdle.set(accountId, true);
            logger_1.default.info(`Started IDLE mode for account: ${accountId}`);
            const watchdog = setInterval(() => {
                if (this.connections.has(accountId)) {
                    logger_1.default.info(`Refreshing IDLE for account: ${accountId}`);
                    imap.end();
                }
                else {
                    clearInterval(watchdog);
                }
            }, 29 * 60 * 1000);
        }
        catch (error) {
            logger_1.default.error(`Failed to start IDLE for account ${accountId}:`, error);
        }
    }
    async handleNewMail(accountId, imap) {
        try {
            const since = new Date();
            since.setMinutes(since.getMinutes() - 5);
            imap.search(['SINCE', since], (err, results) => {
                if (err) {
                    logger_1.default.error(`Search failed for new mail in account ${accountId}:`, err);
                    return;
                }
                if (!results || results.length === 0) {
                    return;
                }
                const fetch = imap.fetch(results.slice(-1), {
                    bodies: '',
                    struct: true
                });
                fetch.on('message', (msg, seqno) => {
                    let buffer = '';
                    msg.on('body', (stream) => {
                        stream.on('data', (chunk) => {
                            buffer += chunk.toString('utf8');
                        });
                    });
                    msg.once('end', () => {
                        this.parseFullEmail(buffer, accountId, 'INBOX', seqno);
                    });
                });
                fetch.once('error', (err) => {
                    logger_1.default.error(`Fetch error for new mail in account ${accountId}:`, err);
                });
            });
        }
        catch (error) {
            logger_1.default.error(`Failed to handle new mail for account ${accountId}:`, error);
        }
    }
    async parseFullEmail(emailBuffer, accountId, folder, seqno) {
        try {
            const parsed = await (0, mailparser_1.simpleParser)(emailBuffer);
            const email = {
                id: `${accountId}-${folder}-${seqno}`,
                accountId,
                folder,
                subject: parsed.subject || 'No Subject',
                body: parsed.text || parsed.html || '',
                from: parsed.from?.text || 'Unknown',
                to: parsed.to?.text ? parsed.to.text.split(',').map(t => t.trim()) : [],
                date: parsed.date || new Date(),
                aiCategory: 'Uncategorized',
                indexedAt: new Date(),
                messageId: parsed.messageId
            };
            await this.onNewEmail(email);
        }
        catch (error) {
            logger_1.default.error(`Failed to parse full email:`, error);
        }
    }
    async disconnectAccount(accountId) {
        const imap = this.connections.get(accountId);
        if (imap) {
            imap.end();
            this.connections.delete(accountId);
            this.isIdle.delete(accountId);
            logger_1.default.info(`Disconnected IMAP for account: ${accountId}`);
        }
    }
    async disconnectAll() {
        for (const [accountId, imap] of this.connections) {
            imap.end();
            logger_1.default.info(`Disconnected IMAP for account: ${accountId}`);
        }
        this.connections.clear();
        this.isIdle.clear();
    }
    isConnected(accountId) {
        return this.connections.has(accountId);
    }
    getConnectedAccounts() {
        return Array.from(this.connections.keys());
    }
}
exports.IMAPService = IMAPService;
//# sourceMappingURL=imapService.js.map