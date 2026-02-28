import React from 'react';
import { Modal, Button, Typography, Space } from 'antd';
import { ExclamationCircleOutlined } from '@ant-design/icons';

interface ConflictModalProps {
  visible: boolean;
  remoteContent: string | null;
  onKeepMine: () => void;
  onKeepRemote: () => void;
}

export const ConflictModal: React.FC<ConflictModalProps> = ({
  visible,
  remoteContent,
  onKeepMine,
  onKeepRemote
}) => {
  return (
    <Modal
      title={
        <Space>
          <ExclamationCircleOutlined style={{ color: '#faad14' }} />
          Conflict Detected
        </Space>
      }
      open={visible}
      footer={[
        <Button key="remote" onClick={onKeepRemote}>
          Discard My Changes (Keep Remote)
        </Button>,
        <Button key="mine" type="primary" danger onClick={onKeepMine}>
          Overwrite Remote (Keep Mine)
        </Button>,
      ]}
      closable={false}
      maskClosable={false}
    >
      <Typography.Paragraph>
        This note has been modified on another device since you last synced.
      </Typography.Paragraph>
      <Typography.Paragraph>
        You have unsaved changes that conflict with the remote version.
      </Typography.Paragraph>
      {remoteContent && (
        <Typography.Paragraph type="secondary" style={{ maxHeight: 200, overflow: 'auto', background: '#f5f5f5', padding: 8, borderRadius: 4 }}>
          <strong>Remote Content Preview:</strong><br/>
          {remoteContent.substring(0, 200)}{remoteContent.length > 200 ? '...' : ''}
        </Typography.Paragraph>
      )}
    </Modal>
  );
};
