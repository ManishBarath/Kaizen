import React, { useState, useRef, useEffect } from 'react';
import { Plus, Trash2, GripHorizontal } from 'lucide-react';
import { whiteboardApi } from '../api/client';

type StickyNote = {
  id: string;
  text: string;
  x: number;
  y: number;
  color: string;
};

const NOTE_COLORS = [
  'bg-sky-100',
  'bg-blue-100',
  'bg-indigo-100',
  'bg-cyan-100',
  'bg-blue-50',
  'bg-sky-50'
];

export const Whiteboard = () => {
  const [notes, setNotes] = useState<StickyNote[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [draggedNote, setDraggedNote] = useState<string | null>(null);

  const saved = useRef(''); // what the server already has

  // Pointer positions are tracked by hand: movementX is unreliable for touch input.
  const lastPointer = useRef({ x: 0, y: 0 });

  useEffect(() => {
    whiteboardApi.getNotes()
      .then(res => {
        setNotes(res.data || []);
        saved.current = JSON.stringify(res.data || []);
        setIsLoaded(true);
      })
      .catch(err => {
        console.error('Failed to load notes', err);
        // Leave isLoaded false: syncing an empty board would delete the saved notes.
        setLoadFailed(true);
      });
  }, []);

  useEffect(() => {
    if (!isLoaded || JSON.stringify(notes) === saved.current) return;
    const timer = setTimeout(() => {
      saved.current = JSON.stringify(notes);
      whiteboardApi.syncNotes({ notes }).catch(err => {
        console.error('Failed to sync whiteboard', err);
      });
    }, 1000);

    return () => clearTimeout(timer);
  }, [notes, isLoaded]);

  const addNote = () => {
    const newNote: StickyNote = {
      id: crypto.randomUUID(),
      text: '',
      x: -pan.x + window.innerWidth / 2 - 100,
      y: -pan.y + window.innerHeight / 2 - 100,
      color: NOTE_COLORS[Math.floor(Math.random() * NOTE_COLORS.length)]
    };
    setNotes([...notes, newNote]);
  };

  const updateNote = (id: string, text: string) => {
    setNotes(notes.map(n => n.id === id ? { ...n, text } : n));
  };

  const deleteNote = (id: string) => {
    setNotes(notes.filter(n => n.id !== id));
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    lastPointer.current = { x: e.clientX, y: e.clientY };
    // If middle click or space+click (often used for panning), or directly clicking the background
    if ((e.target as HTMLElement).id === 'whiteboard-canvas') {
      setIsPanning(true);
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isPanning && !draggedNote) return;
    const dx = e.clientX - lastPointer.current.x;
    const dy = e.clientY - lastPointer.current.y;
    lastPointer.current = { x: e.clientX, y: e.clientY };
    if (isPanning) {
      setPan(prev => ({ x: prev.x + dx, y: prev.y + dy }));
    } else if (draggedNote) {
      setNotes(notes.map(n => 
        n.id === draggedNote 
          ? { ...n, x: n.x + dx, y: n.y + dy } 
          : n
      ));
    }
  };

  const handlePointerUp = () => {
    setIsPanning(false);
    setDraggedNote(null);
  };

  const handleNoteDragStart = (e: React.PointerEvent, id: string) => {
    e.stopPropagation();
    lastPointer.current = { x: e.clientX, y: e.clientY };
    setDraggedNote(id);
    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture(e.pointerId);
  };

  return (
    <div className="relative flex h-[calc(100dvh-8rem)] flex-col md:h-screen">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-6">
        <div>
          <h1 className="text-lg font-semibold">Whiteboard</h1>
          <p className="text-xs text-muted">{loadFailed ? 'Could not load your notes. Reload the page to try again.' : 'Drag the background to pan'}</p>
        </div>
        <button onClick={addNote} disabled={!isLoaded} className="btn btn-primary">
          <Plus className="h-4 w-4" />New note
        </button>
      </div>

      <div
        id="whiteboard-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="relative w-full flex-1 cursor-grab touch-none overflow-hidden active:cursor-grabbing"
        style={{
          backgroundImage: 'radial-gradient(var(--line) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
          backgroundPosition: `${pan.x}px ${pan.y}px`
        }}
      >
        <div className="pointer-events-none absolute left-0 top-0 h-full w-full" style={{ transform: `translate(${pan.x}px, ${pan.y}px)` }}>
          {notes.map(note => (
            <div
              key={note.id}
              className={`pointer-events-auto absolute flex min-h-52 min-w-52 resize flex-col overflow-hidden rounded-2xl text-slate-800 shadow-md ${note.color} dark:brightness-90`}
              style={{ transform: `translate(${note.x}px, ${note.y}px)`, zIndex: draggedNote === note.id ? 50 : 10 }}
            >
              <div onPointerDown={(e) => handleNoteDragStart(e, note.id)} className="flex h-9 cursor-grab touch-none items-center justify-between border-b border-black/5 px-3 active:cursor-grabbing">
                <GripHorizontal className="h-4 w-4 text-slate-500" />
                <button
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => { if (!note.text || window.confirm('Delete this note?')) deleteNote(note.id); }}
                  className="rounded-md p-1 text-slate-500 hover:bg-black/5 hover:text-red-700"
                  aria-label="Delete note"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <textarea value={note.text} onChange={(e) => updateNote(note.id, e.target.value)} placeholder="Capture an idea" className="w-full flex-1 resize-none bg-transparent p-4 leading-relaxed outline-none placeholder:text-slate-500" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
