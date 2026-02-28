import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Layout, Input, Button, Space, Typography, message, Modal, Dropdown } from 'antd';
import type { MenuProps } from 'antd';
import { ArrowLeftOutlined, SaveOutlined, UploadOutlined, FileWordOutlined, FilePdfOutlined, FileMarkdownOutlined } from '@ant-design/icons';
import { useNotebookStore } from '../store/notebookStore';
import type { Note } from '../store/notebookStore';
import { getErrorMessage } from '../utils/error';
import { PlateEditor } from '../components/editor/PlateEditor';
import { importDocx, importPdf, importMarkdown, exportDocx, exportPdf, exportMarkdown } from '../utils/fileHandlers';
import { ThemeToggle } from '../components/ThemeToggle';
import { useSync } from '../hooks/use-sync';
import { ConflictModal } from '../components/ui/conflict-modal';

const { Header, Content } = Layout;

export default function Editor() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { createNote, updateNote, getNote } = useNotebookStore();

  const [note, setNote] = useState<Note | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [editorKey, setEditorKey] = useState(0);

  // Sync hook
  const { status, conflict, remoteContent, sendUpdate, resolveConflict } = useSync(
    note?.id || 0,
    content,
    note?.version || 1,
    {
      onUpdate: (newContent, newVersion) => {
        if (newContent !== content) {
          setContent(newContent);
          setEditorKey(prev => prev + 1);
        }
        if (note) {
          setNote({ ...note, version: newVersion, content: newContent });
        }
        message.info('Note updated from remote');
      },
      onConflict: (remoteContent, serverVersion) => {
        message.warning('Conflict detected!');
      }
    }
  );

  // File import refs
  const docxInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const mdInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (id && id !== 'new') {
      getNote(parseInt(id))
        .then((n) => {
          console.log("useEffect", n);
          setNote(n);
          setTitle(n.title);
          setContent(n.content);
        })
        .catch((err) => {
          console.error(err);
          navigate('/notebooks');
        });
    }
  }, [id, getNote, navigate]);

  const handleSave = useCallback(async (silent = false) => {
    setSaving(true);
    try {
      if (id === 'new') {
        const newNote = await createNote(title, content);
        if (!silent) message.success('Note created successfully');
        navigate(`/editor/${newNote.id}`, { replace: true });
      } else if (note) {
        // Use WebSocket update
        sendUpdate(content);
        // Optimistically update title via REST if needed
        if (title !== note.title) {
          await updateNote(note.id, title, content, note.version);
        }
        if (!silent) message.success('Update sent');
      }
    } catch (err: any) {
      if (!silent) message.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }, [id, note, title, content, createNote, updateNote, navigate, sendUpdate]);

  // Auto-save: Check every 10 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      if (note && content !== note.content) {
        console.log('Auto-saving...');
        handleSave(true);
      }
    }, 10000);

    return () => clearInterval(timer);
  }, [note, content, handleSave]);

  // Ctrl+S handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        handleSave(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleSave]);

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>, type: 'docx' | 'pdf' | 'md') => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      try {
        let text = '';
        if (type === 'docx') text = await importDocx(file);
        if (type === 'pdf') text = await importPdf(file);
        if (type === 'md') text = await importMarkdown(file);

        setContent((prev) => prev + '\n' + text);
        message.success(`Imported ${type.toUpperCase()}`);
      } catch (err: any) {
        console.error(err);
        message.error(`Import failed: ${err.message}`);
      }
      e.target.value = ''; // Reset input
    }
  };

  const exportItems: MenuProps['items'] = [
    {
      key: 'md',
      label: 'Markdown (.md)',
      icon: <FileMarkdownOutlined />,
      onClick: () => exportMarkdown(content, `${title || 'note'}.md`),
    },
    {
      key: 'docx',
      label: 'Word (.docx)',
      icon: <FileWordOutlined />,
      onClick: () => exportDocx(content, `${title || 'note'}.docx`),
    },
    {
      key: 'pdf',
      label: 'PDF (.pdf)',
      icon: <FilePdfOutlined />,
      onClick: () => exportPdf('plate-editor-content', `${title || 'note'}.pdf`),
    },
  ];

  return (
    <Layout style={{ height: '100vh' }}>
      <Header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 16px', background: '#fff', borderBottom: '1px solid #f0f0f0' }}>
        <Space>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/notebooks')}>
            Back
          </Button>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Note Title"
            bordered={false}
            style={{ fontSize: 18, fontWeight: 600, width: 300 }}
          />
        </Space>
        <Space>
          <ThemeToggle />
          <Dropdown menu={{ items: exportItems }}>
            <Button icon={<UploadOutlined rotate={180} />}>Export</Button>
          </Dropdown>

          <Space.Compact>
            <Button icon={<FileWordOutlined />} onClick={() => docxInputRef.current?.click()}>Import DOCX</Button>
            <Button icon={<FilePdfOutlined />} onClick={() => pdfInputRef.current?.click()}>Import PDF</Button>
          </Space.Compact>

          <input type="file" ref={docxInputRef} className="hidden" style={{ display: 'none' }} onChange={(e) => handleImport(e, 'docx')} accept=".docx" />
          <input type="file" ref={pdfInputRef} className="hidden" style={{ display: 'none' }} onChange={(e) => handleImport(e, 'pdf')} accept=".pdf" />
          <input type="file" ref={mdInputRef} className="hidden" style={{ display: 'none' }} onChange={(e) => handleImport(e, 'md')} accept=".md" />

          <Button
            type="primary"
            icon={<SaveOutlined />}
            onClick={() => handleSave(false)}
            loading={saving}
          >
            Save
          </Button>
        </Space>
      </Header>
      <Content style={{ overflow: 'hidden', height: 'calc(100vh - 64px)', background: '#fff' }} id="plate-editor-content">
        {(id === 'new' || note) && (
          <PlateEditor
            key={`${note?.id}-${editorKey}`}
            initialValue={content}
            onChange={(val) => setContent(val)}
          />
        )}
        <ConflictModal
          visible={conflict}
          remoteContent={remoteContent}
          onKeepMine={() => resolveConflict(true)}
          onKeepRemote={() => resolveConflict(false)}
        />
      </Content>
    </Layout>
  );
}
