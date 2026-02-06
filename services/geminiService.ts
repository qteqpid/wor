import { GoogleGenAI } from "@google/genai";
import { BattleStats, SimulationConfig } from "../types";

const apiKey = process.env.API_KEY || '';
const ai = new GoogleGenAI({ apiKey });

const modelName = 'gemini-3-flash-preview';

const MAX_RETRIES = 3;
const BASE_DELAY = 2000;

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function generateWithRetry(call: () => Promise<string>, context: string): Promise<string> {
  let lastError: any;
  for (let i = 0; i < MAX_RETRIES; i++) {
    try {
      return await call();
    } catch (error: any) {
      lastError = error;
      // Check for rate limits (429) or temporary server errors (5xx)
      // "RESOURCE_EXHAUSTED" is the status string for 429 in some Google APIs
      const isRateLimit = error.status === 429 || error.code === 429 || error.message?.includes('429') || error.status === 'RESOURCE_EXHAUSTED';
      const isServerError = error.status >= 500 || error.code >= 500;
      
      if (isRateLimit || isServerError) {
        const waitTime = BASE_DELAY * Math.pow(2, i);
        console.warn(`[GeminiService] Attempt ${i + 1} failed for ${context}. Retrying in ${waitTime}ms...`);
        await delay(waitTime);
        continue;
      }
      throw error; // Non-retryable error
    }
  }
  
  console.error(`[GeminiService] All retries failed for ${context}:`, lastError);
  
  // Return user-friendly fallback messages based on the last error
  if (lastError?.status === 429 || lastError?.code === 429 || lastError?.message?.includes('429') || lastError?.status === 'RESOURCE_EXHAUSTED') {
      return "通讯受阻：API 配额已耗尽 (Rate Limit Exceeded)。";
  }
  if (lastError?.status >= 500 || lastError?.code >= 500 || lastError?.message?.includes('xhr')) {
      return "通讯中断：网络连接或服务器异常。";
  }
  
  return "战地记者暂时失联 (Unknown Error)...";
}

export const generateBattleCommentary = async (
  stats: BattleStats,
  config: SimulationConfig,
  previousContext: string
): Promise<string> => {
  if (!apiKey) return "API Key not configured.";

  const prompt = `
    Role: You are an intense war correspondent and military historian observing a 3D battle simulation.
    Context:
    - Red Army: ${config.red.count} units (${config.red.type})
    - Blue Army: ${config.blue.count} units (${config.blue.type})
    - Weather: ${config.weather}
    - Current State: ${stats.status}
    - Casualties: Red has ${stats.redCount} alive, Blue has ${stats.blueCount} alive.
    - Previous Report: ${previousContext}

    Task: Provide a 2-sentence dramatic update on the flow of battle. Focus on the momentum shifts, the impact of unit types, or the morale.
    If the battle is 'FINISHED', declare the winner decisively and summarize why they won.
    Language: Simplified Chinese (简体中文).
  `;

  return generateWithRetry(async () => {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: prompt,
      config: {
        thinkingConfig: { thinkingBudget: 0 } // Speed over deep thought for commentary
      }
    });
    return response.text || "通信中断...";
  }, "BattleCommentary");
};

export const generateStrategicAdvice = async (config: SimulationConfig): Promise<string> => {
   if (!apiKey) return "配置您的 API Key 以获取战术建议。";

   const prompt = `
     You are a grand strategist (like Sun Tzu).
     Analyze this matchup:
     Red Army: ${config.red.count} ${config.red.type} (Aggressiveness: ${config.red.aggressiveness})
     Blue Army: ${config.blue.count} ${config.blue.type} (Aggressiveness: ${config.blue.aggressiveness})
     Weather: ${config.weather}

     Predict the outcome and give one key piece of advice to the commander of the Blue Army to improve their odds.
     Language: Simplified Chinese (简体中文). Keep it concise (max 3 sentences).
   `;

   return generateWithRetry(async () => {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview', // Use Pro for better reasoning
      contents: prompt,
    });
    return response.text || "无法分析局势。";
   }, "StrategicAdvice");
};