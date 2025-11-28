import { useState, useEffect, useCallback } from 'react';
import { detectLanguage, findBestMatch, getReply } from '../../../../data/predefinedStudentResponses';
import studentKBData from '../../../../data/studentKB.json';

export interface ChatMessage {
  id: string;
  text: string;
  isUser: boolean;
  timestamp: Date;
  language?: 'en' | 'ar';
}

interface UseChatReturn {
  messages: ChatMessage[];
  isLoading: boolean;
  sendMessage: (text: string) => Promise<void>;
  clearChat: () => void;
  exportChat: () => void;
}

const STORAGE_KEY = 'studentChatHistory';
const MAX_MESSAGES = 200;

export const useChat = (): UseChatReturn => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Load chat history from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsedMessages = JSON.parse(saved).map((msg: any) => ({
          ...msg,
          timestamp: new Date(msg.timestamp)
        }));
        setMessages(parsedMessages);
      }
    } catch (error) {
      console.error('Error loading chat history:', error);
    }
  }, []);

  // Save messages to localStorage whenever messages change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch (error) {
      console.error('Error saving chat history:', error);
    }
  }, [messages]);

  // Check knowledge base for exact matches
  const checkKnowledgeBase = (message: string): string | null => {
    const lowerMessage = message.toLowerCase();
    
    for (const kbEntry of studentKBData) {
      for (const keyword of kbEntry.keywords) {
        if (lowerMessage.includes(keyword.toLowerCase())) {
          const language = detectLanguage(message);
          return language === 'ar' ? kbEntry.reply_ar : kbEntry.reply_en;
        }
      }
    }
    
    return null;
  };

  // Check predefined responses
  const checkPredefinedResponses = (message: string): string | null => {
    const response = findBestMatch(message);
    if (response) {
      const language = detectLanguage(message);
      return getReply(response, language);
    }
    return null;
  };

  // Call backend API for complex queries
  const callBackendAPI = async (message: string): Promise<string> => {
    try {
      const language = detectLanguage(message);
      
      // Get user ID from auth context if available
      const userId = localStorage.getItem('userId') || null;
      
      const response = await fetch('http://localhost:3001/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message,
          lang: language,
          userId: userId ? parseInt(userId) : null
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      
      if (data.success) {
        return data.reply || data.message || 'Sorry, I could not process your request.';
      } else {
        throw new Error(data.error || 'Unknown error');
      }
    } catch (error) {
      console.error('Backend API error:', error);
      const language = detectLanguage(message);
      
      if (language === 'ar') {
        return 'عذرًا، لا أستطيع الحصول على إجابة الآن. حاول مرة أخرى بعد قليل.';
      } else {
        return "Sorry, I can't fetch an answer right now. Try again in a moment.";
      }
    }
  };

  // Main message processing logic
  const processMessage = async (userMessage: string): Promise<string> => {
    // Step 1: Check knowledge base
    const kbReply = checkKnowledgeBase(userMessage);
    if (kbReply) {
      return kbReply;
    }

    // Step 2: Check predefined responses
    const predefinedReply = checkPredefinedResponses(userMessage);
    if (predefinedReply) {
      return predefinedReply;
    }

    // Step 3: Call backend API
    return await callBackendAPI(userMessage);
  };

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim() || isLoading) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      text: text.trim(),
      isUser: true,
      timestamp: new Date(),
      language: detectLanguage(text)
    };

    // Add user message immediately
    setMessages(prev => {
      const newMessages = [...prev, userMessage];
      return newMessages.slice(-MAX_MESSAGES);
    });

    setIsLoading(true);

    try {
      // Simulate typing delay (1 second)
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Process message and get reply
      const replyText = await processMessage(text);
      const language = detectLanguage(replyText);

      const botMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        text: replyText,
        isUser: false,
        timestamp: new Date(),
        language
      };

      setMessages(prev => {
        const newMessages = [...prev, botMessage];
        return newMessages.slice(-MAX_MESSAGES);
      });
    } catch (error) {
      console.error('Error processing message:', error);
      
      const language = detectLanguage(text);
      const errorMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        text: language === 'ar' 
          ? 'عذرًا، حدث خطأ في معالجة رسالتك. حاول مرة أخرى.'
          : 'Sorry, there was an error processing your message. Please try again.',
        isUser: false,
        timestamp: new Date(),
        language
      };

      setMessages(prev => {
        const newMessages = [...prev, errorMessage];
        return newMessages.slice(-MAX_MESSAGES);
      });
    } finally {
      setIsLoading(false);
    }
  }, [isLoading]);

  const clearChat = useCallback(() => {
    setMessages([]);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  const exportChat = useCallback(() => {
    const chatText = messages.map(msg => {
      const timestamp = msg.timestamp.toLocaleString();
      const sender = msg.isUser ? 'You' : 'Assistant';
      return `[${timestamp}] ${sender}: ${msg.text}`;
    }).join('\n\n');

    const blob = new Blob([chatText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `student-chat-${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [messages]);

  return {
    messages,
    isLoading,
    sendMessage,
    clearChat,
    exportChat
  };
};
