'use client';

import {
  AIChatPlugin,
  AIPlugin,
  useEditorChat,
  useLastAssistantMessage,
} from '@platejs/ai/react';
import { getTransientCommentKey } from '@platejs/comment';
import { BlockSelectionPlugin, useIsSelecting } from '@platejs/selection/react';
import { getTransientSuggestionKey } from '@platejs/suggestion';
import { Command as CommandPrimitive } from 'cmdk';
import {
  Album,
  BadgeHelp,
  BookOpenCheck,
  Check,
  CornerUpLeft,
  FeatherIcon,
  ListEnd,
  ListMinus,
  ListPlus,
  Loader2Icon,
  Maximize2,
  PauseIcon,
  PenLine,
  SmileIcon,
  Sparkles,
  Wand,
  X,
} from 'lucide-react';
import {
  isHotkey,
  KEYS,
  NodeApi,
  type NodeEntry,
  type SlateEditor,
  TextApi,
} from 'platejs';
import {
  type PlateEditor,
  useEditorPlugin,
  useEditorRef,
  useHotkeys,
  usePluginOption,
} from 'platejs/react';
import * as React from 'react';
import { commentPlugin } from '@/components/editor/plugins/comment-kit';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandGroup,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';

import { AIChatEditor } from './ai-chat-editor';

export function AIMenu() {
  const { api, editor } = useEditorPlugin(AIChatPlugin);
  const mode = usePluginOption(AIChatPlugin, 'mode');
  const toolName = usePluginOption(AIChatPlugin, 'toolName');

  const streaming = usePluginOption(AIChatPlugin, 'streaming');
  const isSelecting = useIsSelecting();
  const open = usePluginOption(AIChatPlugin, 'open');
  const [value, setValue] = React.useState('');

  const [input, setInput] = React.useState('');

  const chat = usePluginOption(AIChatPlugin, 'chat');

  const { messages, status } = chat;
  const [anchorElement, setAnchorElement] = React.useState<HTMLElement | null>(
    null
  );

  const normalizeAnchorElement = (el: HTMLElement | null) => {
    if (!el) return null;
    const slateEditor = document.querySelector(
      '[data-slate-editor]'
    ) as HTMLElement | null;
    const closest = el.closest?.('[data-slate-node="element"]') as
      | HTMLElement
      | null;
    if (closest && (!slateEditor || slateEditor.contains(closest))) return closest;
    if (el.getAttribute('data-slate-node') === 'element') return el;
    return closest ?? el;
  };

  const content = useLastAssistantMessage()?.parts.find(
    (part) => part.type === 'text'
  )?.text;

  React.useEffect(() => {
    if (streaming) {
      const anchor = api.aiChat.node({ anchor: true });
      setTimeout(() => {
        const anchorDom = editor.api.toDOMNode(anchor![0])!;
        setAnchorElement(normalizeAnchorElement(anchorDom));
      }, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streaming]);

  const setOpen = (open: boolean) => {
    if (open) {
      api.aiChat.show();
    } else {
      api.aiChat.hide();
    }
  };

  const show = (el?: HTMLElement | null) => {
    if (el) setAnchorElement(normalizeAnchorElement(el));
    api.aiChat.show();
  };

  React.useEffect(() => {
    if (open && !anchorElement) {
      try {
        const domSelection = window.getSelection();
        let element: HTMLElement | null = null;

        const slateEditor = document.querySelector(
          '[data-slate-editor]'
        ) as HTMLElement | null;

        const editorFocused = !!(
          slateEditor &&
          document.activeElement &&
          slateEditor.contains(document.activeElement)
        );

        if (editorFocused && domSelection?.anchorNode && domSelection.rangeCount > 0) {
          const nodeEl =
            domSelection.anchorNode instanceof HTMLElement
              ? domSelection.anchorNode
              : domSelection.anchorNode.parentElement;
          element = normalizeAnchorElement(nodeEl);
        }

        if (!element) {
          const selection = editor.selection;
          if (selection) {
            const entry = editor.api.block({ at: selection.focus });
            if (entry) {
              element = normalizeAnchorElement(
                (editor.api.toDOMNode(entry[0]) as HTMLElement | null) ?? null
              );
            }
          }
        }

        if (!element) {
          const firstBlock = editor.api.block({ at: [0] });
          if (firstBlock) {
            element = normalizeAnchorElement(
              (editor.api.toDOMNode(firstBlock[0]) as HTMLElement | null) ?? null
            );
          }
        }

        if (!element) {
          element =
            (slateEditor?.querySelector(
              '[data-slate-node="element"]'
            ) as HTMLElement | null) ?? null;
        }

        if (element) {
          setAnchorElement(element);
        }
      } catch (e) {
        console.error(e);
      }
    }
  }, [open, anchorElement, editor]);

  useEditorChat({
    onOpenBlockSelection: (blocks: NodeEntry[]) => {
      show(editor.api.toDOMNode(blocks.at(-1)![0])!);
    },
    onOpenChange: (open) => {
      if (!open) {
        setAnchorElement(null);
        setInput('');
      }
    },
    onOpenCursor: () => {
      const [ancestor] = editor.api.block({ highest: true })!;

      if (!editor.api.isAt({ end: true }) && !editor.api.isEmpty(ancestor)) {
        editor
          .getApi(BlockSelectionPlugin)
          .blockSelection.set(ancestor.id as string);
      }

      show(editor.api.toDOMNode(ancestor)!);
    },
    onOpenSelection: () => {
      show(editor.api.toDOMNode(editor.api.blocks().at(-1)![0])!);
    },
  });

  useHotkeys('esc', () => {
    api.aiChat.stop();
  });

  const isLoading = status === 'streaming' || status === 'submitted';

  React.useEffect(() => {
    if (toolName === 'edit' && mode === 'chat' && !isLoading) {
      let anchorNode = editor.api.node({
        at: [],
        reverse: true,
        match: (n) => !!n[KEYS.suggestion] && !!n[getTransientSuggestionKey()],
      });

      if (!anchorNode) {
        anchorNode = editor
          .getApi(BlockSelectionPlugin)
          .blockSelection.getNodes({ selectionFallback: true, sort: true })
          .at(-1);
      }

      if (!anchorNode) return;

      const block = editor.api.block({ at: anchorNode[1] });
      setAnchorElement(
        normalizeAnchorElement(editor.api.toDOMNode(block![0]!) as HTMLElement)
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading]);

  if (isLoading && mode === 'insert') return null;

  if (toolName === 'comment') return null;

  if (toolName === 'edit' && mode === 'chat' && isLoading) return null;

  const popoverOpen = open && !!anchorElement;

  return (
    <Popover modal={false} onOpenChange={setOpen} open={popoverOpen}>
      {anchorElement && <PopoverAnchor virtualRef={{ current: anchorElement }} />}

      <PopoverContent
        align="center"
        className="border-none bg-transparent p-0 shadow-none"
        onEscapeKeyDown={(e) => {
          e.preventDefault();
          api.aiChat.hide();
        }}
        side="bottom"
        style={{
          width: anchorElement?.offsetWidth,
        }}
      >
        <Command
          className="w-full rounded-lg border shadow-md"
          onValueChange={setValue}
          value={value}
        >
          {mode === 'chat' &&
            isSelecting &&
            content &&
            toolName === 'generate' && <AIChatEditor content={content} />}

          {isLoading ? (
            <div className="flex grow select-none items-center gap-2 p-2 text-muted-foreground text-sm">
              <Loader2Icon className="size-4 animate-spin" />
              {messages.length > 1 ? 'Editing...' : 'Thinking...'}
            </div>
          ) : (
            <CommandPrimitive.Input
              autoFocus
              className={cn(
                'flex h-9 w-full min-w-0 border-input bg-transparent px-3 py-1 text-base outline-none transition-[color,box-shadow] placeholder:text-muted-foreground md:text-sm dark:bg-input/30',
                'aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40',
                'border-b focus-visible:ring-transparent'
              )}
              data-plate-focus
              onKeyDown={(e) => {
                if (isHotkey('backspace')(e) && input.length === 0) {
                  e.preventDefault();
                  api.aiChat.hide();
                }
                if (isHotkey('enter')(e) && !e.shiftKey && !value) {
                  e.preventDefault();
                  void api.aiChat.submit(input);
                  setInput('');
                }
              }}
              onValueChange={setInput}
              placeholder="Ask AI anything..."
              value={input}
            />
          )}

          {!isLoading && (
            <CommandList>
              <AIMenuItems
                input={input}
                setInput={setInput}
                setValue={setValue}
              />
            </CommandList>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
}

type EditorChatState =
  | 'cursorCommand'
  | 'cursorSuggestion'
  | 'selectionCommand'
  | 'selectionSuggestion';

const AICommentIcon = () => (
  <svg
    fill="none"
    height="24"
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth="2"
    viewBox="0 0 24 24"
    width="24"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path d="M0 0h24v24H0z" fill="none" stroke="none" />
    <path d="M8 9h8" />
    <path d="M8 13h4.5" />
    <path d="M10 19l-1 -1h-3a3 3 0 0 1 -3 -3v-8a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v4.5" />
    <path d="M17.8 20.817l-2.172 1.138a.392 .392 0 0 1 -.568 -.41l.415 -2.411l-1.757 -1.707a.389 .389 0 0 1 .217 -.665l2.428 -.352l1.086 -2.193a.392 .392 0 0 1 .702 0l1.086 2.193l2.428 .352a.39 .39 0 0 1 .217 .665l-1.757 1.707l.414 2.41a.39 .39 0 0 1 -.567 .411l-2.172 -1.138z" />
  </svg>
);

const aiChatItems = {
  accept: {
    icon: <Check />,
    label: '接受',
    value: 'accept',
    onSelect: ({ aiEditor, editor }) => {
      const { mode, toolName } = editor.getOptions(AIChatPlugin);

      if (mode === 'chat' && toolName === 'generate') {
        return editor
          .getTransforms(AIChatPlugin)
          .aiChat.replaceSelection(aiEditor);
      }

      editor.getTransforms(AIChatPlugin).aiChat.accept();
      editor.tf.focus({ edge: 'end' });
    },
  },
  comment: {
    icon: <AICommentIcon />,
    label: '评论',
    value: 'comment',
    onSelect: ({ editor, input }) => {
      editor.getApi(AIChatPlugin).aiChat.submit(input, {
        mode: 'insert',
        prompt:
          '请对以下内容进行评论，并提供合理且有意义的反馈。',
        toolName: 'comment',
      });
    },
  },
  continueWrite: {
    icon: <PenLine />,
    label: '续写',
    value: 'continueWrite',
    onSelect: ({ editor, input }) => {
      const ancestorNode = editor.api.block({ highest: true });

      if (!ancestorNode) return;

      const isEmpty = NodeApi.string(ancestorNode[0]).trim().length === 0;

      void editor.getApi(AIChatPlugin).aiChat.submit(input, {
        mode: 'insert',
        prompt: isEmpty
          ? `<Document>
{editor}
</Document>
在 <Document> 之后开始写一个新段落，仅限一句话`
          : '在 <Block> 之后继续写作，仅限一句话。不要重复内容。',
        toolName: 'generate',
      });
    },
  },
  discard: {
    icon: <X />,
    label: '放弃',
    shortcut: 'Escape',
    value: 'discard',
    onSelect: ({ editor }) => {
      editor.getTransforms(AIPlugin).ai.undo();
      editor.getApi(AIChatPlugin).aiChat.hide();
    },
  },
  emojify: {
    icon: <SmileIcon />,
    label: '添加表情',
    value: 'emojify',
    onSelect: ({ editor, input }) => {
      const selectedText = editor.api.string(editor.selection);
      void editor.getApi(AIChatPlugin).aiChat.submit(input, {
        prompt: `添加表情符号到以下内容:\n\n${selectedText}`,
        toolName: 'edit',
      });
    },
  },
  expand: {
    icon: <Maximize2 />,
    label: '扩写',
    value: 'expand',
    onSelect: ({ editor, input }) => {
      const selectedText = editor.api.string(editor.selection);
      void editor.getApi(AIChatPlugin).aiChat.submit(input, {
        prompt: `扩写以下内容:\n\n${selectedText}`,
        toolName: 'edit',
      });
    },
  },
  explain: {
    icon: <BadgeHelp />,
    label: '解释',
    value: 'explain',
    onSelect: ({ editor, input }) => {
      const selectedText = editor.api.string(editor.selection);
      void editor.getApi(AIChatPlugin).aiChat.submit(input, {
        prompt: `解释以下内容:\n\n${selectedText}`,
        toolName: 'edit',
      });
    },
  },
  fixSpelling: {
    icon: <Check />,
    label: '修复拼写和语法',
    value: 'fixSpelling',
    onSelect: ({ editor, input }) => {
      const selectedText = editor.api.string(editor.selection);
      void editor.getApi(AIChatPlugin).aiChat.submit(input, {
        prompt: `修复以下内容的拼写和语法:\n\n${selectedText}`,
        toolName: 'edit',
      });
    },
  },
  generateMarkdownSample: {
    icon: <BookOpenCheck />,
    label: '生成 Markdown 示例',
    value: 'generateMarkdownSample',
    onSelect: ({ editor, input }) => {
      void editor.getApi(AIChatPlugin).aiChat.submit(input, {
        prompt: '生成一个 markdown 示例',
        toolName: 'generate',
      });
    },
  },
  generateMdxSample: {
    icon: <BookOpenCheck />,
    label: '生成 MDX 示例',
    value: 'generateMdxSample',
    onSelect: ({ editor, input }) => {
      void editor.getApi(AIChatPlugin).aiChat.submit(input, {
        prompt: '生成一个 mdx 示例',
        toolName: 'generate',
      });
    },
  },
  improveWriting: {
    icon: <Wand />,
    label: '改进写作',
    value: 'improveWriting',
    onSelect: ({ editor, input }) => {
      const selectedText = editor.api.string(editor.selection);
      void editor.getApi(AIChatPlugin).aiChat.submit(input, {
        prompt: `改进以下内容的写作:\n\n${selectedText}`,
        toolName: 'edit',
      });
    },
  },
  insertBelow: {
    icon: <ListEnd />,
    label: '在下方插入',
    value: 'insertBelow',
    onSelect: ({ aiEditor, editor }) => {
      /** Format: 'none' Fix insert table */
      void editor
        .getTransforms(AIChatPlugin)
        .aiChat.insertBelow(aiEditor, { format: 'none' });
    },
  },
  makeLonger: {
    icon: <ListPlus />,
    label: '变长',
    value: 'makeLonger',
    onSelect: ({ editor, input }) => {
      const selectedText = editor.api.string(editor.selection);
      void editor.getApi(AIChatPlugin).aiChat.submit(input, {
        prompt: `使以下内容变长:\n\n${selectedText}`,
        toolName: 'edit',
      });
    },
  },
  makeShorter: {
    icon: <ListMinus />,
    label: '变短',
    value: 'makeShorter',
    onSelect: ({ editor, input }) => {
      const selectedText = editor.api.string(editor.selection);
      void editor.getApi(AIChatPlugin).aiChat.submit(input, {
        prompt: `使以下内容变短:\n\n${selectedText}`,
        toolName: 'edit',
      });
    },
  },
  polish: {
    icon: <Sparkles />,
    label: '润色',
    value: 'polish',
    onSelect: ({ editor, input }) => {
      const selectedText = editor.api.string(editor.selection);
      void editor.getApi(AIChatPlugin).aiChat.submit(input, {
        prompt: `润色以下内容:\n\n${selectedText}`,
        toolName: 'edit',
      });
    },
  },
  replace: {
    icon: <Check />,
    label: '替换选区',
    value: 'replace',
    onSelect: ({ aiEditor, editor }) => {
      void editor.getTransforms(AIChatPlugin).aiChat.replaceSelection(aiEditor);
    },
  },
  simplifyLanguage: {
    icon: <FeatherIcon />,
    label: '简化语言',
    value: 'simplifyLanguage',
    onSelect: ({ editor, input }) => {
      const selectedText = editor.api.string(editor.selection);
      void editor.getApi(AIChatPlugin).aiChat.submit(input, {
        prompt: `简化以下内容的语言:\n\n${selectedText}`,
        toolName: 'edit',
      });
    },
  },
  summarize: {
    icon: <Album />,
    label: '添加摘要',
    value: 'summarize',
    onSelect: ({ editor, input }) => {
      void editor.getApi(AIChatPlugin).aiChat.submit(input, {
        mode: 'insert',
        prompt: {
          default: '总结 {editor}',
          selecting: '总结',
        },
        toolName: 'generate',
      });
    },
  },
  tryAgain: {
    icon: <CornerUpLeft />,
    label: '重试',
    value: 'tryAgain',
    onSelect: ({ editor }) => {
      void editor.getApi(AIChatPlugin).aiChat.reload();
    },
  },
} satisfies Record<
  string,
  {
    icon: React.ReactNode;
    label: string;
    value: string;
    component?: React.ComponentType<{ menuState: EditorChatState }>;
    filterItems?: boolean;
    items?: { label: string; value: string }[];
    shortcut?: string;
    onSelect?: ({
      aiEditor,
      editor,
      input,
    }: {
      aiEditor: SlateEditor;
      editor: PlateEditor;
      input: string;
    }) => void;
  }
>;

const menuStateItems: Record<
  EditorChatState,
  {
    items: (typeof aiChatItems)[keyof typeof aiChatItems][];
    heading?: string;
  }[]
> = {
  cursorCommand: [
    {
      items: [
        aiChatItems.comment,
        aiChatItems.generateMdxSample,
        aiChatItems.generateMarkdownSample,
        aiChatItems.continueWrite,
        aiChatItems.summarize,
        aiChatItems.explain,
      ],
    },
  ],
  cursorSuggestion: [
    {
      items: [aiChatItems.accept, aiChatItems.discard, aiChatItems.tryAgain],
    },
  ],
  selectionCommand: [
    {
      items: [
        aiChatItems.expand,
        aiChatItems.polish,
        aiChatItems.explain,
        aiChatItems.improveWriting,
        aiChatItems.comment,
        aiChatItems.emojify,
        aiChatItems.makeLonger,
        aiChatItems.makeShorter,
        aiChatItems.fixSpelling,
        aiChatItems.simplifyLanguage,
      ],
    },
  ],
  selectionSuggestion: [
    {
      items: [
        aiChatItems.accept,
        aiChatItems.discard,
        aiChatItems.insertBelow,
        aiChatItems.tryAgain,
      ],
    },
  ],
};

export const AIMenuItems = ({
  input,
  setInput,
  setValue,
}: {
  input: string;
  setInput: (value: string) => void;
  setValue: (value: string) => void;
}) => {
  const editor = useEditorRef();
  const { messages } = usePluginOption(AIChatPlugin, 'chat');
  const aiEditor = usePluginOption(AIChatPlugin, 'aiEditor')!;
  const isSelecting = useIsSelecting();

  const menuState = React.useMemo(() => {
    if (messages && messages.length > 0) {
      return isSelecting ? 'selectionSuggestion' : 'cursorSuggestion';
    }

    return isSelecting ? 'selectionCommand' : 'cursorCommand';
  }, [isSelecting, messages]);

  const menuGroups = React.useMemo(() => {
    const items = menuStateItems[menuState];

    return items;
  }, [menuState]);

  React.useEffect(() => {
    if (menuGroups.length > 0 && menuGroups[0].items.length > 0) {
      setValue(menuGroups[0].items[0].value);
    }
  }, [menuGroups, setValue]);

  return (
    <>
      {menuGroups.map((group, index) => (
        <CommandGroup heading={group.heading} key={index}>
          {group.items.map((menuItem) => (
            <CommandItem
              className="[&_svg]:text-muted-foreground"
              key={menuItem.value}
              onSelect={() => {
                menuItem.onSelect?.({
                  aiEditor,
                  editor,
                  input,
                });
                setInput('');
              }}
              value={menuItem.value}
            >
              {menuItem.icon}
              <span>{menuItem.label}</span>
            </CommandItem>
          ))}
        </CommandGroup>
      ))}
    </>
  );
};

export function AILoadingBar() {
  const editor = useEditorRef();

  const toolName = usePluginOption(AIChatPlugin, 'toolName');
  const chat = usePluginOption(AIChatPlugin, 'chat');
  const mode = usePluginOption(AIChatPlugin, 'mode');

  const { status } = chat;

  const { api } = useEditorPlugin(AIChatPlugin);

  const isLoading = status === 'streaming' || status === 'submitted';

  const handleComments = (type: 'accept' | 'reject') => {
    console.log('[AI Debug] handleComments called', { type, toolName, status });
    if (type === 'accept') {
      if (toolName === 'comment') {
        editor.tf.unsetNodes([getTransientCommentKey()], {
          at: [],
          match: (n) => TextApi.isText(n) && !!n[KEYS.comment],
        });
      } else {
        // For edit mode, we want to replace the selection with the AI content.
        // Using replaceSelection is more robust than accept() for "Expand/Polish" use cases
        // as it directly takes the AI output.
        const aiEditor = editor.getOption(AIChatPlugin, 'aiEditor');
        console.log('[AI Debug] Accepting changes. AI Editor:', aiEditor);
        if (aiEditor) {
          console.log('[AI Debug] Replacing selection with AI content');
          editor.getTransforms(AIChatPlugin).aiChat.replaceSelection(aiEditor);
        } else {
          console.log('[AI Debug] Calling aiChat.accept()');
          editor.getTransforms(AIChatPlugin).aiChat.accept();
        }
        editor.tf.focus();
      }
    }

    if (type === 'reject') {
      console.log('[AI Debug] Rejecting changes');
      if (toolName === 'comment') {
        editor
          .getTransforms(commentPlugin)
          .comment.unsetMark({ transient: true });
      } else {
        // For edit mode, reject means undoing
        editor.getTransforms(AIPlugin).ai.undo();
      }
    }

    api.aiChat.hide();
  };

  useHotkeys('esc', () => {
    api.aiChat.stop();
  });

  if (
    isLoading &&
    (mode === 'insert' ||
      toolName === 'comment' ||
      (toolName === 'edit' && mode === 'chat'))
  ) {
    return (
      <div
        className={cn(
          '-translate-x-1/2 absolute bottom-4 left-1/2 z-20 flex items-center gap-3 rounded-md border border-border bg-muted px-3 py-1.5 text-muted-foreground text-sm shadow-md transition-all duration-300'
        )}
      >
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
        <span>{status === 'submitted' ? 'Thinking...' : 'Writing...'}</span>
        <Button
          className="flex items-center gap-1 text-xs"
          onClick={() => api.aiChat.stop()}
          size="sm"
          variant="ghost"
        >
          <PauseIcon className="h-4 w-4" />
          Stop
          <kbd className="ml-1 rounded bg-border px-1 font-mono text-[10px] text-muted-foreground shadow-sm">
            Esc
          </kbd>
        </Button>
      </div>
    );
  }

  // Show Accept/Reject for edit mode as well when finished
  if (toolName === 'comment' && status === 'ready') {
    return (
      <div
        className={cn(
          '-translate-x-1/2 absolute bottom-4 left-1/2 z-50 flex flex-col items-center gap-0 rounded-xl border border-border/50 bg-popover p-1 text-muted-foreground text-sm shadow-xl backdrop-blur-sm',
          'p-3'
        )}
      >
        {/* Header with controls */}
        <div className="flex w-full items-center justify-between gap-3">
          <div className="flex items-center gap-5">
            <Button
              disabled={isLoading}
              onClick={() => handleComments('accept')}
              size="sm"
            >
              接受
            </Button>

            <Button
              disabled={isLoading}
              onClick={() => handleComments('reject')}
              size="sm"
            >
              放弃
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
