import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout, List, Card, Button, Typography, Space, Popconfirm, Row, Col, Spin } from 'antd';
import { PlusOutlined, LogoutOutlined, DeleteOutlined, EditOutlined } from '@ant-design/icons';
import { useNotebookStore } from '../store/notebookStore';
import { useAuthStore } from '../store/authStore';

const { Header, Content } = Layout;
const { Title, Text } = Typography;

export default function Notebooks() {
  const { notes, loading, fetchNotes, deleteNote } = useNotebookStore();
  const logout = useAuthStore((state) => state.logout);
  const navigate = useNavigate();

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  const handleCreate = () => {
    navigate('/editor/new');
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 24px', background: '#fff', borderBottom: '1px solid #f0f0f0' }}>
        <Title level={3} style={{ margin: 0 }}>My Notebooks</Title>
        <Space>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
            New Note
          </Button>
          <Button icon={<LogoutOutlined />} onClick={handleLogout} danger>
            Logout
          </Button>
        </Space>
      </Header>
      <Content style={{ padding: '24px 50px' }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: 50 }}>
            <Spin size="large" />
          </div>
        ) : (
          <List
            grid={{
              gutter: 16,
              xs: 1,
              sm: 2,
              md: 3,
              lg: 3,
              xl: 4,
              xxl: 4,
            }}
            dataSource={notes}
            renderItem={(note) => (
              <List.Item>
                <Card
                  hoverable
                  title={<Text strong>{note.title || 'Untitled'}</Text>}
                  extra={
                    <Popconfirm
                      title="Delete the note"
                      description="Are you sure to delete this note?"
                      onConfirm={(e) => {
                        e?.stopPropagation();
                        deleteNote(note.id);
                      }}
                      onCancel={(e) => e?.stopPropagation()}
                      okText="Yes"
                      cancelText="No"
                    >
                      <Button 
                        type="text" 
                        danger 
                        icon={<DeleteOutlined />} 
                        onClick={(e) => e.stopPropagation()} 
                      />
                    </Popconfirm>
                  }
                  onClick={() => navigate(`/editor/${note.id}`)}
                  actions={[
                    <Space key="updated">
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {new Date(note.updatedAt).toLocaleString()}
                      </Text>
                    </Space>
                  ]}
                >
                  <div style={{ height: 60, overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical' }}>
                    <Text type="secondary">{note.content.substring(0, 100) || 'No content'}</Text>
                  </div>
                </Card>
              </List.Item>
            )}
          />
        )}
      </Content>
    </Layout>
  );
}
