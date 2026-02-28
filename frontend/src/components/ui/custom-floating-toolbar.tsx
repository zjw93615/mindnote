'use client';

import React, { useEffect, useState } from 'react';
import { AIChatPlugin } from '@platejs/ai/react';
import { useEditorRef } from 'platejs/react';
import { Wand2 } from 'lucide-react';

import { Button } from './button';

export function CustomFloatingToolbar() {
  const editor = useEditorRef();
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });

  useEffect(() => {
    const updatePosition = () => {
      const selection = window.getSelection();

      if (!selection || selection.isCollapsed) {
        setIsOpen(false);
        return;
      }

      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      
      // 简单的检查：如果选区不可见或宽高为0，不显示
      if (rect.width === 0 || rect.height === 0) {
        setIsOpen(false);
        return;
      }

      // 检查选区是否在编辑器内
      const anchorNode = selection.anchorNode;
      const focusNode = selection.focusNode;
      if (!anchorNode || !focusNode) return;

      const editorElement = document.querySelector('[data-slate-editor]');
      if (!editorElement) return;

      if (!editorElement.contains(anchorNode) && !editorElement.contains(focusNode)) {
        setIsOpen(false);
        return;
      }
      
      // 使用 fixed 定位，直接使用 rect 坐标
      // 位置计算：显示在选区上方中间
      // 减去工具栏高度（假设约 40px）和一些间距
      setPosition({
        top: rect.top - 50, // 50px offset upwards
        left: rect.left + rect.width / 2, // center horizontally
      });
      setIsOpen(true);
    };

    // 监听 selectionchange 事件
    document.addEventListener('selectionchange', updatePosition);
    
    // 监听滚动事件，以便更新位置
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);

    return () => {
      document.removeEventListener('selectionchange', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [editor]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed z-50 flex -translate-x-1/2 items-center rounded-md border bg-popover p-1 shadow-md animate-in fade-in zoom-in-95"
      style={{
        top: position.top,
        left: position.left,
      }}
      onMouseDown={(e) => {
        // 防止点击工具栏时失去焦点导致选区消失
        e.preventDefault();
      }}
    >
      <Button
        variant="ghost"
        size="sm"
        className="h-8 gap-2 px-2 text-xs"
        onClick={() => {
          // Keep selection before showing AI menu
          const selection = window.getSelection();
          if (selection && selection.rangeCount > 0) {
            // No specific action needed for DOM selection, but ensure Plate editor keeps it.
            // Plate usually handles this, but custom toolbar click might blur.
            // We preventDefault onMouseDown, so focus should stay.
          }
          editor.getApi(AIChatPlugin).aiChat.show();
          setIsOpen(false);
        }}
      >
        <Wand2 className="size-3.5" />
        Ask AI
      </Button>
    </div>
  );
}
