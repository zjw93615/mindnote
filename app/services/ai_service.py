from typing import AsyncGenerator, Optional
from openai import AsyncOpenAI
from app.core.config import settings
from app.core.logging import logger

class AIService:
    def __init__(self):
        self.client = AsyncOpenAI(
            api_key=settings.AI_API_KEY,
            base_url=settings.AI_BASE_URL,
        )

    async def chat_completion_stream(
        self,
        messages: list,
        model: str,
        temperature: float = 0.7,
        **kwargs
    ) -> AsyncGenerator[str, None]:
        """
        Stream chat completion responses from the AI provider.
        Yields chunks of content as they arrive.
        """
        try:
            logger.info(f"Starting AI stream with model: {model}")
            stream = await self.client.chat.completions.create(
                model=model,
                messages=messages,
                temperature=temperature,
                stream=True,
                **kwargs
            )

            async for chunk in stream:
                if chunk.choices and chunk.choices[0].delta.content:
                    yield chunk.choices[0].delta.content
                    
        except Exception as e:
            logger.error(f"Error in AI stream: {str(e)}")
            # In a real agent system, we might want to yield a specific error structure
            # For now, re-raising to be handled by the caller or yielding an error message
            raise e

# Global instance
ai_service = AIService()
