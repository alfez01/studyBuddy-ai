const API_BASE_URL =
  window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
    ? "http://localhost:3000"
    : window.location.origin;

const AIService = {
  API_BASE_URL,

  async checkStatus() {
    try {
      const res = await fetch(`${this.API_BASE_URL}/api/health`);
      if (!res.ok) throw new Error("Backend offline");
      const data = await res.json();
      return {
        connected: Boolean(data.aiReady),
        message: data.aiReady
          ? "Gemini AI Connected"
          : "Backend Running (Add API Key in .env)"
      };
    } catch (err) {
      return {
        connected: false,
        message: "AI Backend Offline"
      };
    }
  },

  async generateResponse(feature, prompt) {
    try {
      const res = await fetch(`${this.API_BASE_URL}/api/ai`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feature, prompt })
      });

      const data = await res.json();
      if (!res.ok) {
        return {
          success: false,
          text: data.error || "AI server returned an error."
        };
      }

      return {
        success: true,
        text: data.reply || data.text || "No response received."
      };
    } catch (error) {
      return {
        success: false,
        text: `Cannot reach backend server (${this.API_BASE_URL}). Please try again in a moment.`
      };
    }
  },

  async generateMockTest({ category, subject, difficulty, count }) {
    try {
      const res = await fetch(`${this.API_BASE_URL}/api/mock-test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, subject, difficulty, count })
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error || "Failed to create mock test." };
      }
      return { success: true, questions: data.questions || [] };
    } catch (err) {
      return {
        success: false,
        error: "Backend offline! Please try again in a moment."
      };
    }
  }
};
