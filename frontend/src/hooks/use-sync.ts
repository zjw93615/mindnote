import { useEffect, useState, useCallback, useRef } from 'react';
import { wsManager } from '../utils/websocket-manager';

interface SyncOptions {
  onUpdate?: (content: string, version: number) => void;
  onConflict?: (remoteContent: string, serverVersion: number) => void;
}

export const useSync = (
  noteId: number | string,
  currentContent: string,
  currentVersion: number,
  options?: SyncOptions
) => {
  const [status, setStatus] = useState<'connected' | 'disconnected' | 'connecting'>('disconnected');
  const [conflict, setConflict] = useState<boolean>(false);
  const [serverVersion, setServerVersion] = useState<number>(currentVersion);
  const [remoteContent, setRemoteContent] = useState<string | null>(null);
  
  // Refs for accessing latest values in callbacks/effects without triggering re-renders/re-subscriptions
  const currentContentRef = useRef(currentContent);
  const optionsRef = useRef(options);
  const lastSyncedContentRef = useRef(currentContent);
  const isDirtyRef = useRef(false);
  const pendingUpdatesRef = useRef<Set<string>>(new Set());

  // Update refs
  useEffect(() => {
    currentContentRef.current = currentContent;
  }, [currentContent]);

  useEffect(() => {
    optionsRef.current = options;
  }, [options]);

  // Update dirty state
  useEffect(() => {
      if (currentContent !== lastSyncedContentRef.current) {
          isDirtyRef.current = true;
      } else {
          isDirtyRef.current = false;
      }
  }, [currentContent]);

  // Update server version ref when prop changes (e.g. after save/load)
  useEffect(() => {
    if (currentVersion > serverVersion) {
        setServerVersion(currentVersion);
        lastSyncedContentRef.current = currentContent;
        isDirtyRef.current = false;
    }
  }, [currentVersion, currentContent, serverVersion]);

  useEffect(() => {
    const handleMessage = (data: any) => {
      const currentContent = currentContentRef.current;
      const options = optionsRef.current;

      if (data.type === 'update') {
        // Check if this update is for our note
        if (String(data.note_id || data.noteId) !== String(noteId)) return;

        const newVersion = data.version;
        const newContent = data.content;
        
        if (newVersion > serverVersion) {
            // Update known server version
            setServerVersion(newVersion);
            
            // Check if it's our own update (pending)
            if (pendingUpdatesRef.current.has(newContent)) {
                pendingUpdatesRef.current.delete(newContent);
                lastSyncedContentRef.current = newContent;
                // It's our update, so we accept the version bump.
                // We keep our current content (which might be ahead).
                options?.onUpdate?.(currentContent, newVersion);
                return;
            }

            // Check if content matches current (identical update from elsewhere or just echo)
            if (newContent === currentContent) {
                lastSyncedContentRef.current = newContent;
                isDirtyRef.current = false;
                options?.onUpdate?.(newContent, newVersion);
            } else if (!isDirtyRef.current) {
                // Clean auto-update (remote update, we are clean)
                lastSyncedContentRef.current = newContent;
                options?.onUpdate?.(newContent, newVersion);
            } else {
                // Dirty conflict (remote update, we are dirty)
                setConflict(true);
                setRemoteContent(newContent);
                options?.onConflict?.(newContent, newVersion);
            }
        }
      } else if (data.type === 'error' && data.code === 'conflict') {
          setConflict(true);
          if (data.server_version) {
              setServerVersion(data.server_version);
          }
      }
    };

    wsManager.subscribe(String(noteId), handleMessage);
    wsManager.connect();

    return () => {
      wsManager.unsubscribe(String(noteId), handleMessage);
    };
  }, [noteId, serverVersion]);

  const sendUpdate = useCallback((content: string) => {
      pendingUpdatesRef.current.add(content);
      wsManager.send({
          type: 'update',
          note_id: noteId,
          noteId: noteId,
          content: content,
          version: serverVersion
      });
  }, [noteId, serverVersion]);

  const resolveConflict = useCallback((keepMine: boolean) => {
      setConflict(false);
      const options = optionsRef.current;
      
      if (keepMine) {
          // Send update with current content based on new serverVersion
          sendUpdate(currentContentRef.current);
      } else {
          // Keep remote
          if (remoteContent !== null) {
              lastSyncedContentRef.current = remoteContent;
              isDirtyRef.current = false;
              options?.onUpdate?.(remoteContent, serverVersion);
          }
      }
      setRemoteContent(null);
  }, [remoteContent, serverVersion, sendUpdate]);

  return {
      status,
      conflict,
      remoteContent,
      sendUpdate,
      resolveConflict
  };
};
