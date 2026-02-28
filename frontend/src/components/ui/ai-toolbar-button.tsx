'use client';

import { AIChatPlugin } from '@platejs/ai/react';
import { useEditorPlugin, useEditorRef } from 'platejs/react';
import type * as React from 'react';

import { ToolbarButton } from './toolbar';

export function AIToolbarButton(
  props: React.ComponentProps<typeof ToolbarButton>
) {
  const { api } = useEditorPlugin(AIChatPlugin);
  const editor = useEditorRef();

  return (
    <ToolbarButton
      {...props}
      onClick={() => {
        api.aiChat.show();
        editor.tf.focus();
      }}
      onMouseDown={(e) => {
        e.preventDefault();
      }}
      onPointerDown={(e) => {
        e.preventDefault();
      }}
    />
  );
}
