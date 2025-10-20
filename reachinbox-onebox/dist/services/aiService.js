"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AIService = void 0;
const generative_ai_1 = require("@google/generative-ai");
const logger_1 = __importDefault(require("../utils/logger"));
class AIService {
    constructor(apiKey) {
        this.genAI = new generative_ai_1.GoogleGenerativeAI(apiKey);
        this.model = this.genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
    }
    async categorizeEmail(email) {
        try {
            const systemInstruction = `You are an expert email classifier. Your task is to analyze the provided email text and categorize it into one of the following labels: Interested, Meeting Booked, Not Interested, Spam, or Out of Office.

Categories:
- "Interested": The sender shows genuine interest in your product/service, asks questions, requests information, or wants to learn more
- "Meeting Booked": The sender has scheduled or confirmed a meeting, call, or appointment
- "Not Interested": The sender explicitly states they are not interested, unsubscribes, or declines
- "Spam": Unsolicited promotional content, phishing attempts, or irrelevant messages
- "Out of Office": Automated out-of-office replies, vacation notices, or unavailability messages

Analyze the email content carefully and respond with only the most appropriate category.`;
            const responseSchema = {
                type: "object",
                properties: {
                    category: {
                        type: "string",
                        enum: ["Interested", "Meeting Booked", "Not Interested", "Spam", "Out of Office"]
                    },
                    confidence: {
                        type: "number",
                        minimum: 0,
                        maximum: 1
                    },
                    reasoning: {
                        type: "string",
                        description: "Brief explanation of why this category was chosen"
                    }
                },
                required: ["category", "confidence"]
            };
            const prompt = `Email Subject: ${email.subject}
Email From: ${email.from}
Email Body: ${email.body}

Please categorize this email according to the instructions.`;
            const result = await this.model.generateContent({
                contents: [{ role: 'user', parts: [{ text: prompt }] }],
                generationConfig: {
                    responseMimeType: "application/json",
                    responseSchema: responseSchema,
                    temperature: 0.1,
                    maxOutputTokens: 200
                },
                systemInstruction
            });
            const response = await result.response;
            const text = response.text();
            try {
                const parsed = JSON.parse(text);
                return {
                    category: parsed.category,
                    confidence: parsed.confidence || 0.8,
                    reasoning: parsed.reasoning
                };
            }
            catch (parseError) {
                logger_1.default.error('Failed to parse AI response:', parseError);
                return this.fallbackCategorization(email);
            }
        }
        catch (error) {
            logger_1.default.error('AI categorization failed:', error);
            return this.fallbackCategorization(email);
        }
    }
    fallbackCategorization(email) {
        const subject = email.subject.toLowerCase();
        const body = email.body.toLowerCase();
        if (subject.includes('out of office') || body.includes('out of office') ||
            subject.includes('vacation') || body.includes('vacation')) {
            return { category: 'Out of Office', confidence: 0.6 };
        }
        if (subject.includes('unsubscribe') || body.includes('unsubscribe') ||
            subject.includes('spam') || body.includes('spam')) {
            return { category: 'Spam', confidence: 0.6 };
        }
        if (subject.includes('meeting') || body.includes('meeting') ||
            subject.includes('call') || body.includes('call') ||
            subject.includes('schedule') || body.includes('schedule')) {
            return { category: 'Meeting Booked', confidence: 0.6 };
        }
        if (subject.includes('not interested') || body.includes('not interested') ||
            subject.includes('decline') || body.includes('decline')) {
            return { category: 'Not Interested', confidence: 0.6 };
        }
        if (subject.includes('interested') || body.includes('interested') ||
            subject.includes('more info') || body.includes('more info') ||
            subject.includes('pricing') || body.includes('pricing')) {
            return { category: 'Interested', confidence: 0.6 };
        }
        return { category: 'Uncategorized', confidence: 0.3 };
    }
    async generateEmbedding(text) {
        try {
            const result = await this.model.embedContent({
                content: { parts: [{ text }] }
            });
            return result.embedding.values;
        }
        catch (error) {
            logger_1.default.error('Failed to generate embedding:', error);
            throw error;
        }
    }
    async suggestReply(email, context) {
        try {
            const systemInstruction = `You are a helpful assistant that writes professional, relevant email replies. 
      
Based on the context provided and the original email, draft a professional and helpful reply. Be concise, friendly, and address the sender's needs.

Context about our product/service:
${context.join('\n\n')}

Guidelines:
- Be professional but friendly
- Address the sender's specific questions or needs
- Include relevant information from the context
- Keep it concise (2-3 paragraphs max)
- End with a clear call-to-action if appropriate`;
            const prompt = `Original Email:
Subject: ${email.subject}
From: ${email.from}
Body: ${email.body}

Please draft a professional reply based on the context provided.`;
            const result = await this.model.generateContent({
                contents: [{ role: 'user', parts: [{ text: prompt }] }],
                generationConfig: {
                    temperature: 0.7,
                    maxOutputTokens: 500
                },
                systemInstruction
            });
            const response = await result.response;
            const reply = response.text();
            return {
                reply: reply.trim(),
                confidence: 0.8,
                contextUsed: context
            };
        }
        catch (error) {
            logger_1.default.error('Failed to generate suggested reply:', error);
            throw error;
        }
    }
}
exports.AIService = AIService;
//# sourceMappingURL=aiService.js.map