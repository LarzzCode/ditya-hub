import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { NativeDialog } from './NativeDialog';
import {
  querySpotlight,
  type SpotlightAction,
  type SpotlightContext,
  type SpotlightResultItem,
} from '../lib/spotlightEngine';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

interface SpotlightDialogProps {
  open: boolean;
  onClose: () => void;
  context: SpotlightContext;
  onExecuteAction: (action: SpotlightAction) => void;
}

export const SpotlightDialog: React.FC<SpotlightDialogProps> = ({
  open,
  onClose,
  context,
  onExecuteAction,
}) => {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);

  const speechSupported = useMemo(() => Boolean(getSpeechCtor()), []);

  const results = useMemo<SpotlightResultItem[]>(
    () => querySpotlight(query, context),
    [context, query]
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [query, results.length]);

  useEffect(() => {
    if (open) {
      setVoiceNote(null);
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 40);
      return () => window.clearTimeout(timer);
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      recognitionRef.current = null;
    }
    setListening(false);
    setQuery('');
  }, [open]);

  const runItem = (item: SpotlightResultItem | undefined) => {
    if (!item) return;
    onClose();
    onExecuteAction(item.action);
  };

  const handleToggleVoice = () => {
    setVoiceNote(null);
    if (listening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
      setListening(false);
      return;
    }

    const Ctor = getSpeechCtor();
    if (!Ctor) {
      setVoiceNote('Perintah suara belum didukung pada browser ini.');
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = 'id-ID';
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.onresult = (ev) => {
        let spoken = '';
        for (let i = 0; i < ev.results.length; i += 1) {
          spoken += `${ev.results[i][0]?.transcript || ''} `;
        }
        setQuery(spoken.trim());
      };
      rec.onerror = () => {
        setListening(false);
        setVoiceNote('Tidak dapat menangkap suara. Pastikan izin mikrofon aktif.');
      };
      rec.onend = () => {
        setListening(false);
        recognitionRef.current = null;
      };
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setVoiceNote('Gagal memulai mikrofon.');
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (results.length > 0) {
        setActiveIndex((prev) => (prev + 1) % results.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (results.length > 0) {
        setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
      }
    } else if (e.key === 'Enter' && results.length > 0) {
      e.preventDefault();
      runItem(results[activeIndex] || results[0]);
    }
  };

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title="Spotlight Ditya Hub"
      subtitle="Cari jadwal rekan kerja, saldo kas, bacaan wirid, atau jalankan utilitas secara instan."
    >
      <div className="dh-dialog-body">
        <div className="dh-spotlight-bar">
          <label htmlFor={inputId} className="skip-link">
            Cari perintah cepat
          </label>
          <input
            ref={inputRef}
            id={inputId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Ketik: ajeng besok, siapa shift 2, sisa saldo, mulk..."
            className="dh-input"
            style={{ flex: '1 1 auto' }}
          />
          {speechSupported ? (
            <button
              type="button"
              onClick={handleToggleVoice}
              aria-pressed={listening}
              aria-label={listening ? 'Hentikan perintah suara' : 'Cari dengan perintah suara'}
              title={listening ? 'Mendengarkan...' : 'Perintah suara Bahasa Indonesia'}
              className={`dh-btn ${listening ? 'dh-btn-primary' : ''}`}
              style={{ flexShrink: 0 }}
            >
              {listening ? 'Mendengarkan...' : 'Suara'}
            </button>
          ) : null}
        </div>

        {voiceNote ? (
          <div className="dh-person-sub" role="status" style={{ color: 'var(--amber-tint-text)' }}>
            {voiceNote}
          </div>
        ) : null}

        {results.length === 0 ? (
          <div className="dh-state-box">
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              Tidak ditemukan hasil untuk "{query}". Coba ketik nama rekan kerja, "shift 2", "sisa saldo", "al mulk", atau "compress".
            </p>
          </div>
        ) : (
          <div className="dh-spotlight-list" role="listbox" aria-label="Hasil pencarian cepat">
            {results.map((item, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  data-active={active ? 'true' : 'false'}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => runItem(item)}
                  className="dh-spotlight-item"
                >
                  <span style={{ minInlineSize: 0 }}>
                    <span className="dh-spotlight-title">{item.title}</span>
                    <span className="dh-spotlight-sub">{item.subtitle}</span>
                  </span>
                  <span className="dh-spotlight-badge tabular">{item.badge}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </NativeDialog>
  );
};
