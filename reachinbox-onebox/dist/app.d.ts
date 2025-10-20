declare class App {
    private app;
    private emailOrchestrator;
    private emailController;
    constructor();
    private setupMiddleware;
    private initializeServices;
    private setupRoutes;
    start(): Promise<void>;
    stop(): Promise<void>;
}
export default App;
//# sourceMappingURL=app.d.ts.map