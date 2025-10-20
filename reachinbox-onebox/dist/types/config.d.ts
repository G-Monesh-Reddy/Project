export interface AppConfig {
    port: number;
    nodeEnv: string;
    elasticsearch: {
        url: string;
    };
    qdrant: {
        url: string;
    };
    gemini: {
        apiKey: string;
    };
    slack: {
        webhookUrl: string;
    };
    webhook: {
        siteUrl: string;
    };
    emailAccounts: Array<{
        id: string;
        email: string;
        password: string;
        imap: {
            host: string;
            port: number;
            tls: boolean;
        };
    }>;
}
//# sourceMappingURL=config.d.ts.map