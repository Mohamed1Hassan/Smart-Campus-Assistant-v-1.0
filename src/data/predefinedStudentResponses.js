// Predefined responses for common student queries
export const predefinedResponses = [
  {
    id: "greeting",
    patterns: ["hello", "hi", "hey", "good morning", "good afternoon", "good evening"],
    reply_en: "Hello! I'm your Smart Campus Assistant. How can I help you today?",
    reply_ar: "مرحباً! أنا مساعد الحرم الجامعي الذكي. كيف يمكنني مساعدتك اليوم؟"
  },
  {
    id: "schedule_help",
    patterns: ["schedule", "my schedule", "class schedule", "timetable", "when are my classes"],
    reply_en: "You can view your class schedule by going to the 'My Schedule' page in the sidebar. It shows all your classes with times, rooms, and instructors.",
    reply_ar: "يمكنك عرض جدول حصصك بالذهاب إلى صفحة 'جدولي' في الشريط الجانبي. يعرض جميع حصصك مع الأوقات والقاعات والأساتذة."
  },
  {
    id: "attendance_help",
    patterns: ["attendance", "my attendance", "attendance record", "missed classes"],
    reply_en: "Check your attendance record in the 'Attendance' page. It shows your attendance percentage, missed classes, and detailed records for each course.",
    reply_ar: "تحقق من سجل حضورك في صفحة 'الحضور'. يعرض نسبة حضورك والفصول المفقودة والسجلات التفصيلية لكل مقرر."
  },
  {
    id: "general_help",
    patterns: ["help", "don't know", "confused", "lost", "what should I do"],
    reply_en: "I'm here to help! You can ask me about your schedule, attendance, campus locations, or any other university-related questions. What specific information do you need?",
    reply_ar: "أنا هنا للمساعدة! يمكنك أن تسألني عن جدولك أو حضورك أو مواقع الحرم الجامعي أو أي أسئلة أخرى متعلقة بالجامعة. ما هي المعلومات المحددة التي تحتاجها؟"
  }
];

// Helper functions
export const findBestMatch = (userMessage, responses = predefinedResponses) => {
  const message = userMessage.toLowerCase().trim();
  
  for (const response of responses) {
    for (const pattern of response.patterns) {
      if (message.includes(pattern.toLowerCase())) {
        return response;
      }
    }
  }
  
  return null;
};

export const detectLanguage = (text) => {
  const arabicRegex = /[\u0600-\u06FF]/;
  return arabicRegex.test(text) ? 'ar' : 'en';
};

export const getReply = (response, language = 'en') => {
  if (!response) return null;
  return language === 'ar' ? response.reply_ar : response.reply_en;
};