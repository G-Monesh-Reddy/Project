"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = __importDefault(require("./app"));
const logger_1 = __importDefault(require("./utils/logger"));
async function main() {
    try {
        const app = new app_1.default();
        await app.start();
        process.on('SIGINT', async () => {
            logger_1.default.info('Received SIGINT, shutting down gracefully...');
            await app.stop();
            process.exit(0);
        });
        process.on('SIGTERM', async () => {
            logger_1.default.info('Received SIGTERM, shutting down gracefully...');
            await app.stop();
            process.exit(0);
        });
        process.on('uncaughtException', (error) => {
            logger_1.default.error('Uncaught Exception:', error);
            process.exit(1);
        });
        process.on('unhandledRejection', (reason, promise) => {
            logger_1.default.error('Unhandled Rejection at:', promise, 'reason:', reason);
            process.exit(1);
        });
    }
    catch (error) {
        logger_1.default.error('Failed to start application:', error);
        process.exit(1);
    }
}
main();
//# sourceMappingURL=index.js.map