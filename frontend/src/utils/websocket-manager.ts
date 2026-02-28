import { useAuthStore } from '../store/authStore';

type MessageHandler = (data: any) => void;

interface QueuedMessage {
  id: string;
  payload: any;
  timestamp: number;
}

export class WebSocketManager {
  private static instance: WebSocketManager;
  private ws: WebSocket | null = null;
  private subscribers: Map<string, Set<MessageHandler>> = new Map();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;
  private reconnectTimeout: any = null;
  private heartbeatInterval: any = null;
  private isConnecting = false;
  private messageQueueKey = 'ws_offline_queue';
  private userId: number | null = null;
  private token: string | null = null;

  private constructor() {}

  public static getInstance(): WebSocketManager {
    if (!WebSocketManager.instance) {
      WebSocketManager.instance = new WebSocketManager();
    }
    return WebSocketManager.instance;
  }

  public connect(token?: string): void {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }

    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      console.log('WebSocket already connected or connecting');
      return;
    }

    const authStore = useAuthStore.getState();
    this.token = token || authStore.accessToken;
    const user = authStore.user;
    this.userId = user?.id || null;

    if (!this.token || !this.userId) {
      console.error('Cannot connect: Missing token or user ID');
      return;
    }

    this.isConnecting = true;
    const wsUrl = `ws://localhost:8000/ws/notebooks/${this.userId}?token=${this.token}`;

    try {
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = this.handleOpen.bind(this);
      this.ws.onclose = this.handleClose.bind(this);
      this.ws.onerror = this.handleError.bind(this);
      this.ws.onmessage = this.handleMessage.bind(this);
    } catch (error) {
      console.error('WebSocket connection error:', error);
      this.scheduleReconnect();
    }
  }

  public disconnect(): void {
    if (this.ws) {
      this.stopHeartbeat();
      // Remove listeners to prevent reconnect attempts during manual disconnect
      this.ws.onclose = null;
      this.ws.onerror = null;
      this.ws.close();
      this.ws = null;
    }
    this.isConnecting = false;
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
  }

  public send(message: any): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    } else {
      console.warn('WebSocket not connected. Queueing message for offline sync.');
      this.queueMessage(message);
    }
  }

  public subscribe(noteId: string, callback: MessageHandler): void {
    if (!this.subscribers.has(noteId)) {
      this.subscribers.set(noteId, new Set());
    }
    this.subscribers.get(noteId)?.add(callback);
  }

  public unsubscribe(noteId: string, callback?: MessageHandler): void {
    if (callback) {
      this.subscribers.get(noteId)?.delete(callback);
    } else {
      this.subscribers.delete(noteId);
    }
  }

  private handleOpen(): void {
    console.log('WebSocket connected');
    this.isConnecting = false;
    this.reconnectAttempts = 0;
    this.startHeartbeat();
    this.flushMessageQueue();
  }

  private handleClose(event: CloseEvent): void {
    console.log('WebSocket closed:', event.code, event.reason);
    this.stopHeartbeat();
    this.ws = null;
    this.isConnecting = false;
    
    // Don't reconnect if it was a normal closure or if we've exceeded max attempts
    if (event.code !== 1000) {
      this.scheduleReconnect();
    }
  }

  private handleError(error: Event): void {
    console.error('WebSocket error:', error);
    // Error usually leads to close, so we handle reconnect there
  }

  private handleMessage(event: MessageEvent): void {
    try {
      const data = JSON.parse(event.data);
      
      // Handle heartbeat response if needed
      if (data.type === 'pong') {
        return;
      }

      // Dispatch to subscribers based on noteId if present
      // Assuming the message structure has a noteId field or similar identifier
      if (data.noteId) {
        const noteSubscribers = this.subscribers.get(String(data.noteId));
        if (noteSubscribers) {
          noteSubscribers.forEach(callback => callback(data));
        }
      }

      // Also dispatch global messages or if structure is different
      // You might want a 'global' subscription or handle specific types
    } catch (error) {
      console.error('Error parsing WebSocket message:', error);
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('Max reconnect attempts reached');
      return;
    }

    const delay = Math.min(5000 * Math.pow(2, this.reconnectAttempts), 20000); // 5s, 10s, 20s... max 20s? Or max delay logic.
    // User requested: 5s -> 10s -> 20s. 
    // 5 * 2^0 = 5
    // 5 * 2^1 = 10
    // 5 * 2^2 = 20
    
    console.log(`Scheduling reconnect in ${delay}ms (attempt ${this.reconnectAttempts + 1}/${this.maxReconnectAttempts})`);
    
    this.reconnectTimeout = setTimeout(() => {
      this.reconnectAttempts++;
      this.connect(this.token || undefined);
    }, delay);
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatInterval = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'ping' }));
      }
    }, 30000); // 30s
  }

  private stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  private queueMessage(message: any): void {
    const queue = this.getStoredQueue();
    queue.push({
      id: this.generateId(),
      payload: message,
      timestamp: Date.now()
    });
    localStorage.setItem(this.messageQueueKey, JSON.stringify(queue));
  }

  private generateId(): string {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return Math.random().toString(36).substring(2) + Date.now().toString(36);
  }

  private getStoredQueue(): QueuedMessage[] {
    const stored = localStorage.getItem(this.messageQueueKey);
    return stored ? JSON.parse(stored) : [];
  }

  private flushMessageQueue(): void {
    const queue = this.getStoredQueue();
    if (queue.length === 0) return;

    console.log(`Flushing ${queue.length} offline messages`);
    
    // Clear queue first to avoid race conditions with re-queueing if send fails
    localStorage.removeItem(this.messageQueueKey);
    
    // Send all queued messages
    queue.forEach(msg => {
      this.send(msg.payload);
    });
  }
}

export const wsManager = WebSocketManager.getInstance();
