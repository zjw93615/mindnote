'use client';

import { type UseChatHelpers, useChat as useBaseChat } from '@ai-sdk/react';
import { AIChatPlugin, aiCommentToRange } from '@platejs/ai/react';
import { BlockSelectionPlugin } from '@platejs/selection/react';
import { TextStreamChatTransport, type UIMessage } from 'ai';
import { useEditorRef, usePluginOption } from 'platejs/react';
import * as React from 'react';

import { aiChatPlugin } from '@/components/editor/plugins/ai-kit';

import { API_URL } from '@/api';
import { useAuthStore } from '@/store/authStore';

export type ToolName = 'comment' | 'edit' | 'generate';

export type TComment = {
  comment: {
    blockId: string;
    comment: string;
    content: string;
  } | null;
  status: 'finished' | 'streaming';
};

export type MessageDataPart = {
  toolName: ToolName;
  comment?: TComment;
};

export type Chat = UseChatHelpers<ChatMessage>;

export type ChatMessage = UIMessage<{}, MessageDataPart>;

export const useChat = () => {
  const editor = useEditorRef();
  const options = usePluginOption(aiChatPlugin, 'chatOptions');

  const baseChat = useBaseChat<ChatMessage>({
    id: 'editor',
    transport: new TextStreamChatTransport({
      api: `${API_URL}/ai/chat/completions`,
      fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
        const bodyOptions = editor.getOptions(aiChatPlugin).chatOptions?.body;

        // Fix: init.body might already be a stringified JSON.
        // If we JSON.stringify it AGAIN, it becomes a string of a string, causing the backend error.
        // We need to parse it first if it's a string, merge our options, and then stringify ONCE.

        let initBody = {};
        if (init?.body) {
          if (typeof init.body === 'string') {
            try {
              // Check if it's already a stringified JSON
              initBody = JSON.parse(init.body);
            } catch (e) {
              console.error('[AI Debug] Failed to parse init.body', e);
              // Maybe it's not JSON, or something else.
            }
          } else if (typeof init.body === 'object') {
            initBody = init.body;
          }
        }

        const body = {
          model: 'qwen-plus',
          ...initBody,
          ...bodyOptions,
          stream: true,
        };

        const token = useAuthStore.getState().accessToken;

        return fetch(input, {
          ...init,
          headers: {
            ...init?.headers,
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(body),
        });
      },
    }),
    onData(data) {
      if (data.type === 'data-toolName') {
        editor.setOption(AIChatPlugin, 'toolName', data.data);
      }

      if (data.type === 'data-comment' && data.data) {
        if (data.data.status === 'finished') {
          editor.getApi(BlockSelectionPlugin).blockSelection.deselect();

          return;
        }

        const aiComment = data.data.comment!;
        const range = aiCommentToRange(editor, aiComment);

        if (!range) return console.warn('No range found for AI comment');

      }
    },

    ...options,
  });

  const chat = {
    ...baseChat,
  };

  React.useEffect(() => {
    editor.setOption(AIChatPlugin, 'chat', chat as any);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chat.status, chat.messages, chat.error]);

  return chat;
};
