import { create } from 'zustand';
import api from '../api';

export interface Note {
  id: number;
  title: string;
  content: string;
  version: number;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
}

interface NotebookState {
  notes: Note[];
  total: number;
  loading: boolean;
  fetchNotes: (page?: number, pageSize?: number) => Promise<void>;
  createNote: (title: string, content: string) => Promise<Note>;
  deleteNote: (id: number) => Promise<void>;
  updateNote: (id: number, title: string, content: string, version: number) => Promise<Note>;
  getNote: (id: number) => Promise<Note>;
}

export const useNotebookStore = create<NotebookState>((set, get) => ({
  notes: [],
  total: 0,
  loading: false,
  fetchNotes: async (page = 1, pageSize = 20) => {
    set({ loading: true });
    try {
      const res = await api.get('/notebooks', { params: { page, page_size: pageSize } });
      const { items, total } = res.data.data;
      set({ notes: items, total, loading: false });
    } catch (error) {
      set({ loading: false });
      throw error;
    }
  },
  createNote: async (title, content) => {
    const res = await api.post('/notebooks', { title, content });
    const newNote = res.data.data;
    set((state) => ({ notes: [newNote, ...state.notes], total: state.total + 1 }));
    return newNote;
  },
  deleteNote: async (id) => {
    await api.delete(`/notebooks/${id}`);
    set((state) => ({
      notes: state.notes.filter((n) => n.id !== id),
      total: state.total - 1,
    }));
  },
  updateNote: async (id, title, content, version) => {
    const res = await api.put(`/notebooks/${id}`, { title, content, version });
    const updatedNote = res.data.data;
    set((state) => ({
      notes: state.notes.map((n) => (n.id === id ? updatedNote : n)),
    }));
    return updatedNote;
  },
  getNote: async (id) => {
    const res = await api.get(`/notebooks/${id}`);
    return res.data.data;
  }
}));
