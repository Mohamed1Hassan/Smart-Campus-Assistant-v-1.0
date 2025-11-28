// 🟢 تحميل متغيرات البيئة من .env
import 'dotenv/config';
import express from 'express';
import OpenAI from 'openai';
import { PrismaClient } from '../../src/generated/prisma/index.js';
import { ChatbotService } from '../../src/services/chatbot.service.js';

const router = express.Router();

// ✅ إعداد عميل OpenAI لاستخدام OpenRouter
// For demo purposes, we'll use a placeholder key that will trigger fallback responses
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || "demo-key-placeholder",
  baseURL: "https://openrouter.ai/api/v1",
  defaultHeaders: {
    'HTTP-Referer': process.env.OPENROUTER_SITE_URL || 'http://localhost:5173',
    'X-Title': process.env.OPENROUTER_SITE_NAME || 'Smart Campus Assistant'
  }
});

// Initialize Prisma and ChatbotService
const prisma = new PrismaClient();
const chatbotService = new ChatbotService(prisma);

// Enhanced chatbot endpoint with proper AI integration
router.get('/chat/ping', (req, res) => res.json({ ok: true, route: '/api/chat/ping' }));
router.get('/ping', (req, res) => res.json({ ok: true, route: '/api/chat/ping' }));
// Main chat endpoint - handles POST /api/chat
router.post('/', async (req, res) => {
  const { message, lang, userId } = req.body || {};

  // ✅ تحقق من وجود المفتاح
  const hasValidApiKey = (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== 'your-openai-api-key-here') || 
                        (openai.apiKey && openai.apiKey !== 'your-openai-api-key-here');
  if (!hasValidApiKey) {
    console.warn("⚠️ OPENAI_API_KEY not configured - using intelligent fallback responses");
  }

  if (!message) return res.status(400).json({ error: 'Missing message' });

  // Direct, friendly fallback responses (no generic templates)
  const generateIntelligentResponse = (message, lang) => {
    const m = (message || '').toLowerCase().trim();
    const isAR = (lang === 'ar');

    const direct = (en, ar) => (isAR ? ar : en);

    const smallTalk = [
      { match: ['hello','hi','hey','مرحبا','السلام عليكم','اهلاً','اهلا'], resp: direct(
        "Hi! I'm here to help with courses, schedules, and attendance. What do you need?",
        'أهلًا! أنا جاهز أساعدك في المواد والجداول والحضور. ما الذي تحتاجه؟'
      )},
      { match: ['how are you','how r u','how\'re you','كيف حالك','كيفك','اخبارك'], resp: direct(
        "I'm doing well, thanks! How can I help with your courses or schedule?",
        'أنا بخير، شكرًا لسؤالك! كيف أقدر أساعدك بموادك أو جدولك؟'
      )},
      { match: ['thanks','thank you','thx','شكرا','تسلم','ممتاز'], resp: direct(
        "You're welcome! Do you want to check today’s classes or attendance status?",
        'على الرحب والسعة! تحب نراجع حصص اليوم أو حالة حضورك؟'
      )},
    ];
    for (const s of smallTalk) {
      if (s.match.some(k => m.includes(k))) return s.resp;
    }

    if (['course','subject','class','مادة','كورس'].some(k => m.includes(k))) {
      return direct(
        'Courses: I can list your subjects, class times, and professor info. Which course do you want?',
        'المواد: أقدر أعرض موادك، مواعيد المحاضرات، ومعلومات الدكتور. أي مادة تهمك؟'
      );
    }
    if (['schedule','time','when','موعد','جدول','وقت','today','اليوم','week','الأسبوع'].some(k => m.includes(k))) {
      return direct(
        "Schedule: Do you want today's classes or the weekly view?",
        'الجدول: تحب تشوف حصص اليوم أم جدول الأسبوع؟'
      );
    }
    if (['attendance','present','absent','حضور','غياب','نسبة','attendance rate'].some(k => m.includes(k))) {
      return direct(
        'Attendance: I can show your attendance rate and recent records. Which course?',
        'الحضور: أقدر أعرض نسبة حضورك وآخر السجلات. لأي مادة؟'
      );
    }
    if (['assignment','homework','task','واجب','تسليم','deadline'].some(k => m.includes(k))) {
      return direct(
        'Assignments: I can show pending tasks and due dates. Which course?',
        'الواجبات: أقدر أعرض الواجبات والمواعيد النهائية. لأي مادة؟'
      );
    }

    return direct(
      'Tell me what you need: courses, today’s schedule, attendance, or assignments?',
      'قل لي ما تحتاجه: المواد، جدول اليوم، الحضور، أم الواجبات؟'
    );
  };

  try {
    // If no valid API key, use intelligent fallback responses
    if (!hasValidApiKey) {
      const reply = generateIntelligentResponse(message, lang || 'en');
      
      res.json({ 
        success: true,
        reply,
        suggestions: [
          "What are my classes today?",
          "Show my attendance status", 
          "Course information",
          "Help with assignments"
        ]
      });
      return;
    }

    // Use the enhanced chatbot service if userId is provided
    if (userId) {
      const chatRequest = {
        message: message.trim(),
        language: lang || 'en',
        context: {}
      };

      const response = await chatbotService.processMessage(chatRequest, userId);
      
      res.json({
        success: true,
        reply: response.message.content,
        suggestions: response.suggestions,
        session: response.session
      });
    } else {
      // For anonymous users with valid API key, use AI
      const system = `You are Smart Campus AI Assistant for Smart Campus University. Provide direct, specific answers in ${lang === 'ar' ? 'Arabic' : 'English'} about university life, courses, schedules, and academic matters. Never use generic phrases like "I understand you're asking about..." or "I can help you with...". Start with the direct answer immediately.`;

      const completion = await openai.chat.completions.create({
        model: process.env.OPENAI_MODEL || "meta-llama/llama-3.3-8b-instruct",
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: message }
        ],
        max_tokens: parseInt(process.env.OPENAI_MAX_TOKENS) || 1000,
        temperature: 0.7
      });

      const reply = completion.choices?.[0]?.message?.content || generateIntelligentResponse(message, lang || 'en');
      res.json({ 
        success: true,
        reply,
        suggestions: [
          "What are my classes today?",
          "Show my attendance status", 
          "Course information",
          "Help with assignments"
        ]
      });
    }

  } catch (err) {
    console.error('❌ Chatbot error:', err?.response?.data || err?.message);
    
    // Use intelligent fallback response for any error
    const reply = generateIntelligentResponse(message, lang || 'en');
      
      res.json({ 
        success: true,
      reply,
        suggestions: [
          "What are my classes today?",
          "Show my attendance status", 
          "Course information",
          "Help with assignments"
        ]
      });
  }
});

// Alternative endpoint path - POST /api/chat/chat (for backward compatibility)
router.post('/chat', async (req, res) => {
  const { message, lang, userId } = req.body || {};

  const hasValidApiKey = (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== 'your-openai-api-key-here') || 
                        (openai.apiKey && openai.apiKey !== 'your-openai-api-key-here');
  if (!hasValidApiKey) {
    console.warn("⚠️ OPENAI_API_KEY not configured - using intelligent fallback responses");
  }

  if (!message) return res.status(400).json({ error: 'Missing message' });

  const generateIntelligentResponse = (message, lang) => {
    const lowerMessage = message.toLowerCase();
    const greetings = lang === 'ar' 
      ? [ 'مرحبا! أنا مساعدك الذكي للحرم الجامعي. كيف يمكنني مساعدتك اليوم؟' ]
      : [ 'Hello! I\'m your Smart Campus AI assistant. How can I help you today?' ];
    if (lowerMessage.includes('hello') || lowerMessage.includes('hi') || lowerMessage.includes('hey') || 
        lowerMessage.includes('مرحبا') || lowerMessage.includes('السلام عليكم')) {
      return greetings[0];
    }
    return lang === 'ar' ? 'كيف يمكنني مساعدتك؟' : 'How can I help you?';
  };

  try {
    if (!hasValidApiKey) {
      const reply = generateIntelligentResponse(message, lang || 'en');
      res.json({ success: true, reply, suggestions: ["What are my classes today?", "Show my attendance status", "Course information", "Help with assignments"] });
      return;
    }

    if (userId) {
      const chatRequest = { message: message.trim(), language: lang || 'en', context: {} };
      const response = await chatbotService.processMessage(chatRequest, userId);
      res.json({ success: true, reply: response.message.content, suggestions: response.suggestions, session: response.session });
    } else {
      const system = `You are Smart Campus AI Assistant for Smart Campus University. Provide direct, specific answers in ${lang === 'ar' ? 'Arabic' : 'English'}.`;
      const completion = await openai.chat.completions.create({
        model: process.env.OPENAI_MODEL || "meta-llama/llama-3.3-8b-instruct",
        messages: [ { role: 'system', content: system }, { role: 'user', content: message } ],
        max_tokens: parseInt(process.env.OPENAI_MAX_TOKENS) || 1000,
        temperature: 0.7
      });
      const reply = completion.choices?.[0]?.message?.content || generateIntelligentResponse(message, lang || 'en');
      res.json({ success: true, reply, suggestions: ["What are my classes today?", "Show my attendance status", "Course information", "Help with assignments"] });
    }
  } catch (err) {
    console.error('❌ Chatbot error:', err?.response?.data || err?.message);
    const reply = generateIntelligentResponse(message, lang || 'en');
    res.json({ success: true, reply, suggestions: ["What are my classes today?", "Show my attendance status", "Course information", "Help with assignments"] });
  }
});

// Enhanced chatbot endpoint with database integration
router.post('/enhanced', async (req, res) => {
  res.json({
    success: true,
    message: 'Enhanced chatbot endpoint - coming soon',
    data: {
      reply: 'Enhanced chatbot functionality will be implemented soon',
      session: null,
      suggestions: [],
      analytics: {}
    }
  });
});

// Get chat history endpoint
router.get('/history/:sessionId', async (req, res) => {
  res.json({
    success: true,
    message: 'Get chat history endpoint - coming soon',
    data: { history: [] }
  });
});

// Get user sessions endpoint
router.get('/sessions', async (req, res) => {
  res.json({
    success: true,
    message: 'Get user sessions endpoint - coming soon',
    data: { sessions: [] }
  });
});

// Get suggestions endpoint
router.get('/suggestions', async (req, res) => {
  res.json({
    success: true,
    message: 'Get suggestions endpoint - coming soon',
    data: { suggestions: [] }
  });
});

// Get FAQ endpoint
router.get('/faq', async (req, res) => {
  res.json({
    success: true,
    message: 'Get FAQ endpoint - coming soon',
    data: { faqItems: [] }
  });
});

// Clear chat history endpoint
router.delete('/history/:sessionId', async (req, res) => {
  res.json({
    success: true,
    message: 'Clear chat history endpoint - coming soon'
  });
});

// Track feedback endpoint
router.post('/feedback', async (req, res) => {
  res.json({
    success: true,
    message: 'Track feedback endpoint - coming soon'
  });
});

export default router;
