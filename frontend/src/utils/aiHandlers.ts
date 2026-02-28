import { API_URL } from '../api';
import { useAuthStore } from '../store/authStore';

// Configuration from environment variables
const MODEL = import.meta.env.VITE_AI_MODEL || 'qwen-plus';

export interface AIResponse {
  text: string;
}

/**
 * Call AI with streaming support.
 * @param prompt The prompt to send
 * @param context Context text
 * @param onChunk Optional callback for streaming chunks. If provided, the request will use streaming.
 * @returns The full text response (accumulated from stream if streaming)
 */
export const callAI = async (
  prompt: string,
  context: string = '',
  onChunk?: (chunk: string) => void
): Promise<string> => {
  const token = useAuthStore.getState().accessToken;
  const isStreaming = !!onChunk;

  try {
    const response = await fetch(`${API_URL}/ai/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: 'system', content: 'You are a helpful writing assistant. Output only the requested text. Use markdown formatting.' },
          { role: 'user', content: `${prompt}\n\nContext:\n${context}` }
        ],
        temperature: 0.7,
        stream: isStreaming // Request streaming only if callback is provided
      })
    });

    if (response.status === 401) {
      useAuthStore.getState().logout();
      throw new Error('Session expired. Please login again.');
    }

    if (!response.ok) {
      const errorText = await response.text();
      let errorMessage = errorText;
      try {
        const errorJson = JSON.parse(errorText);
        errorMessage = errorJson.detail || errorJson.error?.message || errorText;
      } catch (e) {
        // ignore JSON parse error
      }
      throw new Error(`AI Request Failed: ${errorMessage}`);
    }

    // Handle streaming response
    if (isStreaming && response.body) {
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let fullText = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        if (chunk) {
          fullText += chunk;
          onChunk(chunk);
        }
      }
      return fullText;
    }

    // Handle non-streaming response (fallback or if onChunk not provided)
    // Note: If backend returns streaming response but we didn't request stream, 
    // fetch API still allows reading body as text() usually, but here we explicitly controlled `stream` param.
    // If stream=false, backend returns JSON.
    else {
      const data = await response.json();
      return data.choices[0].message.content;
    }

  } catch (error: any) {
    console.error('AI Request failed', error);
    throw error;
  }
};

export const aiActions = {
  continue: (text: string, onChunk?: (chunk: string) => void) => callAI('Continue writing the following text:', text, onChunk),
  rewrite: (text: string, onChunk?: (chunk: string) => void) => callAI('Rewrite the following text to be more clear and concise:', text, onChunk),
  summarize: (text: string, onChunk?: (chunk: string) => void) => callAI('Summarize the following text:', text, onChunk),
  custom: (prompt: string, text: string, onChunk?: (chunk: string) => void) => callAI(prompt, text, onChunk),
  shorter: (text: string, onChunk?: (chunk: string) => void) => callAI('Rewrite the following text to be shorter:', text, onChunk),
  longer: (text: string, onChunk?: (chunk: string) => void) => callAI('Rewrite the following text to be longer and more detailed:', text, onChunk),
  fixSpelling: (text: string, onChunk?: (chunk: string) => void) => callAI('Fix spelling and grammar in the following text:', text, onChunk),
};
