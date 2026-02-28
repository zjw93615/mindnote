'use client';

import { useEffect, useRef } from 'react';
import { normalizeNodeId } from 'platejs';
import { Plate, usePlateEditor } from 'platejs/react';
import { deserializeMd, serializeMd } from '@platejs/markdown';

import { EditorKit } from '@/components/editor/editor-kit';
import { SettingsDialog } from '@/components/editor/settings-dialog';
import { Editor, EditorContainer } from '@/components/ui/editor';

interface PlateEditorProps {
  initialValue?: string; // Markdown string
  onChange?: (value: string) => void;
  readOnly?: boolean;
}

import { CustomFloatingToolbar } from '@/components/ui/custom-floating-toolbar';

export function PlateEditor({ initialValue = '', onChange, readOnly = false }: PlateEditorProps) {
  const editor = usePlateEditor({
    plugins: EditorKit,
    value: undefined, // We'll hydrate in useEffect
  });

  const isInitialized = useRef(false);

  useEffect(() => {
    // Only hydrate if editor exists and we haven't initialized, or if the editor is empty (new note)
    // We assume parent handles key-based remounting for different notes
    if (editor && !isInitialized.current) {
      if (initialValue) {
        const nodes = deserializeMd(editor, initialValue);
        if (nodes) {
          editor.children = normalizeNodeId(nodes as any) as any;
          editor.operations = [];
          // Force a reset if we are re-initializing with new content
          editor.history = { undos: [], redos: [] };
          (editor as any).onChange();
          isInitialized.current = true;
        }
      } else {
        editor.children = normalizeNodeId([
          { type: 'p', children: [{ text: '' }] },
        ]) as any;
        editor.operations = [];
        editor.history = { undos: [], redos: [] };
        (editor as any).onChange();
        isInitialized.current = true;
      }
    }
  }, [editor, initialValue]);

  return (
    <Plate
      editor={editor}
      onValueChange={({ value }) => {
        // Serialize to markdown on change
        // We debounce this in the parent or here if needed, but for now direct call
        const md = serializeMd(editor);
        onChange?.(md);
      }}
      readOnly={readOnly}
    >
      <EditorContainer>
        <Editor variant="fullWidth" readOnly={readOnly} />
        <CustomFloatingToolbar />
      </EditorContainer>

      <SettingsDialog />
    </Plate>
  );
}

