import Imap from 'node-imap';
import { simpleParser } from 'mailparser';
import { EmailAccount, EmailDocument } from '../types/email';
import logger from '../utils/logger';

export class IMAPService {
  private connections: Map<string, Imap> = new Map();
  private isIdle: Map<string, boolean> = new Map();

  constructor(
    private onNewEmail: (email: EmailDocument) => Promise<void>,
    private onEmailUpdate: (email: EmailDocument) => Promise<void>
  ) {}

  async connectToAccount(account: EmailAccount): Promise<void> {
    try {
      const imap = new Imap({
        user: account.email,
        password: account.password,
        host: account.imap.host,
        port: account.imap.port,
        tls: account.imap.tls,
        tlsOptions: { rejectUnauthorized: false },
        keepalive: {
          interval: 10000,
          idleInterval: 300000, // 5 minutes
          forceNoop: true
        }
      });

      imap.once('ready', () => {
        logger.info(`Connected to IMAP for account: ${account.email}`);
        this.connections.set(account.id, imap);
        this.performInitialSync(account.id, imap);
      });

      imap.once('error', (err: Error) => {
        logger.error(`IMAP connection error for ${account.email}:`, err);
        this.connections.delete(account.id);
      });

      imap.once('end', () => {
        logger.info(`IMAP connection ended for account: ${account.email}`);
        this.connections.delete(account.id);
        this.isIdle.delete(account.id);
      });

      imap.on('mail', () => {
        logger.info(`New mail detected for account: ${account.email}`);
        this.handleNewMail(account.id, imap);
      });

      imap.on('expunge', (seqno: number) => {
        logger.info(`Email expunged for account: ${account.email}, seqno: ${seqno}`);
        // Handle email deletion if needed
      });

      imap.connect();
    } catch (error) {
      logger.error(`Failed to connect to IMAP for account ${account.email}:`, error);
      throw error;
    }
  }

  private async performInitialSync(accountId: string, imap: Imap): Promise<void> {
    try {
      // Open INBOX
      imap.openBox('INBOX', false, (err, box) => {
        if (err) {
          logger.error(`Failed to open INBOX for account ${accountId}:`, err);
          return;
        }

        logger.info(`INBOX opened for account ${accountId}, ${box.messages.total} messages`);

        // Search for emails from the last 30 days
        const since = new Date();
        since.setDate(since.getDate() - 30);

        imap.search(['SINCE', since], (err, results) => {
          if (err) {
            logger.error(`Search failed for account ${accountId}:`, err);
            return;
          }

          if (!results || results.length === 0) {
            logger.info(`No emails found for account ${accountId}`);
            this.startIdle(accountId, imap);
            return;
          }

          // Fetch email headers and basic info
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
            logger.info(`Initial sync completed for account ${accountId}`);
            this.startIdle(accountId, imap);
          });

          fetch.once('error', (err) => {
            logger.error(`Fetch error during initial sync for account ${accountId}:`, err);
            this.startIdle(accountId, imap);
          });
        });
      });
    } catch (error) {
      logger.error(`Initial sync failed for account ${accountId}:`, error);
    }
  }

  private async parseEmailHeader(headerBuffer: string, accountId: string, folder: string, seqno: number): Promise<void> {
    try {
      const lines = headerBuffer.split('\r\n');
      const email: Partial<EmailDocument> = {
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
        } else if (line.toLowerCase().startsWith('to:')) {
          email.to = line.substring(3).trim().split(',').map(t => t.trim());
        } else if (line.toLowerCase().startsWith('subject:')) {
          email.subject = line.substring(8).trim();
        } else if (line.toLowerCase().startsWith('date:')) {
          email.date = new Date(line.substring(5).trim());
        }
      }

      // For initial sync, we'll fetch full content later
      // For now, just store basic info
      if (email.id && email.from && email.subject) {
        await this.onNewEmail(email as EmailDocument);
      }
    } catch (error) {
      logger.error(`Failed to parse email header:`, error);
    }
  }

  private startIdle(accountId: string, imap: Imap): void {
    if (this.isIdle.get(accountId)) {
      return;
    }

    try {
      imap.idle();
      this.isIdle.set(accountId, true);
      logger.info(`Started IDLE mode for account: ${accountId}`);

      // Set up watchdog to refresh IDLE every 29 minutes
      const watchdog = setInterval(() => {
        if (this.connections.has(accountId)) {
          logger.info(`Refreshing IDLE for account: ${accountId}`);
          imap.end();
          // The connection will be re-established automatically
        } else {
          clearInterval(watchdog);
        }
      }, 29 * 60 * 1000); // 29 minutes

    } catch (error) {
      logger.error(`Failed to start IDLE for account ${accountId}:`, error);
    }
  }

  private async handleNewMail(accountId: string, imap: Imap): Promise<void> {
    try {
      // Search for recent emails (last 5 minutes)
      const since = new Date();
      since.setMinutes(since.getMinutes() - 5);

      imap.search(['SINCE', since], (err, results) => {
        if (err) {
          logger.error(`Search failed for new mail in account ${accountId}:`, err);
          return;
        }

        if (!results || results.length === 0) {
          return;
        }

        // Fetch the most recent email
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
          logger.error(`Fetch error for new mail in account ${accountId}:`, err);
        });
      });
    } catch (error) {
      logger.error(`Failed to handle new mail for account ${accountId}:`, error);
    }
  }

  private async parseFullEmail(emailBuffer: string, accountId: string, folder: string, seqno: number): Promise<void> {
    try {
      const parsed = await simpleParser(emailBuffer);
      
      const email: EmailDocument = {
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
    } catch (error) {
      logger.error(`Failed to parse full email:`, error);
    }
  }

  async disconnectAccount(accountId: string): Promise<void> {
    const imap = this.connections.get(accountId);
    if (imap) {
      imap.end();
      this.connections.delete(accountId);
      this.isIdle.delete(accountId);
      logger.info(`Disconnected IMAP for account: ${accountId}`);
    }
  }

  async disconnectAll(): Promise<void> {
    for (const [accountId, imap] of this.connections) {
      imap.end();
      logger.info(`Disconnected IMAP for account: ${accountId}`);
    }
    this.connections.clear();
    this.isIdle.clear();
  }

  isConnected(accountId: string): boolean {
    return this.connections.has(accountId);
  }

  getConnectedAccounts(): string[] {
    return Array.from(this.connections.keys());
  }
}
