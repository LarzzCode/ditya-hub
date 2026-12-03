import React, { useEffect, useState } from 'react';
import { NativeDialog } from './NativeDialog';
import type { QuranRoutineItem } from '../lib/ecosystemData';

interface AyatItem {
  nomorAyat: number;
  teksArab: string;
  teksLatin: string;
  teksIndonesia: string;
}

interface SurahApiData {
  nomor: number;
  namaLatin: string;
  arti: string;
  jumlahAyat: number;
  ayat: AyatItem[];
}

interface QuranQuickReaderDialogProps {
  routine: QuranRoutineItem | null;
  externalQuranUrl: string;
  isCheckedToday: boolean;
  onToggleCheckedToday: () => void;
  onClose: () => void;
}

const SURAH_MAP: Record<QuranRoutineItem['id'], { surahNo: number; start?: number; end?: number }> = {
  waqiah: { surahNo: 56 },
  mulk: { surahNo: 67 },
  baqarah_last3: { surahNo: 2, start: 284, end: 286 },
};

export const QuranQuickReaderDialog: React.FC<QuranQuickReaderDialogProps> = ({
  routine,
  externalQuranUrl,
  isCheckedToday,
  onToggleCheckedToday,
  onClose,
}) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [ayatList, setAyatList] = useState<AyatItem[]>([]);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    if (!routine) return;
    let cancelled = false;
    const spec = SURAH_MAP[routine.id];
    const cacheKey = `ditya_hub_surah_cache_${spec.surahNo}`;

    const load = async () => {
      setLoading(true);
      setErrorMsg(null);

      try {
        const cached = localStorage.getItem(cacheKey);
        if (cached) {
          const parsed = JSON.parse(cached) as SurahApiData;
          if (Array.isArray(parsed.ayat)) {
            const sliced = spec.start
              ? parsed.ayat.filter(
                  (a) => a.nomorAyat >= (spec.start || 1) && a.nomorAyat <= (spec.end || 999)
                )
              : parsed.ayat;
            if (!cancelled) {
              setAyatList(sliced);
              setLoading(false);
            }
            return;
          }
        }
      } catch {
        // Ignore corrupt local cache and re-fetch from equran.id API.
      }

      try {
        const res = await fetch(`https://equran.id/api/v2/surat/${spec.surahNo}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as { code: number; data?: SurahApiData };
        if (!json.data || !Array.isArray(json.data.ayat)) {
          throw new Error('Format ayat tidak sesuai.');
        }

        try {
          localStorage.setItem(cacheKey, JSON.stringify(json.data));
        } catch {
          // Storage full; keep in memory for current reading session.
        }

        const sliced = spec.start
          ? json.data.ayat.filter(
              (a) => a.nomorAyat >= (spec.start || 1) && a.nomorAyat <= (spec.end || 999)
            )
          : json.data.ayat;

        if (!cancelled) {
          setAyatList(sliced);
        }
      } catch {
        if (!cancelled) {
          setErrorMsg(
            'Gagal memuat teks ayat karena perangkat sedang offline dan surat ini belum tersimpan di cache lokal.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [routine, reloadNonce]);

  if (!routine) return null;

  const cleanExternal = externalQuranUrl.trim().replace(/\/+$/, '');
  const deepLink = cleanExternal ? `${cleanExternal}/?routine=${routine.queryParam}` : '';

  return (
    <NativeDialog
      open={Boolean(routine)}
      onClose={onClose}
      title={routine.title}
      subtitle={`${routine.surahLabel} • Tersimpan otomatis untuk akses offline setelah dibuka pertama kali`}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
        <button
          type="button"
          onClick={onToggleCheckedToday}
          className={`dh-btn ${isCheckedToday ? 'dh-btn-active' : 'dh-btn-primary'}`}
        >
          {isCheckedToday ? 'Sudah Dibaca Hari Ini' : 'Tandai Selesai Dibaca'}
        </button>
        {deepLink ? (
          <a
            href={deepLink}
            target="_blank"
            rel="noopener noreferrer"
            className="dh-btn"
          >
            Buka di AlQuranPWA Penuh
          </a>
        ) : null}
      </div>

      {loading ? (
        <div className="dh-state-box" role="status" aria-live="polite">
          Memuat ayat {routine.title}...
        </div>
      ) : null}

      {errorMsg ? (
        <div className="dh-state-box dh-state-error" role="alert">
          <p>{errorMsg}</p>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="dh-btn"
            style={{ marginTop: '0.6rem' }}
          >
            Coba Muat Ulang
          </button>
        </div>
      ) : null}

      {!loading && !errorMsg && ayatList.length > 0 ? (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
            maxHeight: '52dvh',
            overflowY: 'auto',
            paddingRight: '0.25rem',
          }}
        >
          {ayatList.map((a) => (
            <article key={a.nomorAyat} className="dh-state-box">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '0.45rem',
                }}
              >
                <span className="dh-shift-mini badge-cobalt tabular">Ayat {a.nomorAyat}</span>
              </div>
              <p
                dir="rtl"
                lang="ar"
                style={{
                  fontSize: '1.55rem',
                  lineHeight: 2.05,
                  textAlign: 'right',
                  fontFamily: '"Geeza Pro", "Traditional Arabic", "Amiri", serif',
                  marginBottom: '0.5rem',
                }}
              >
                {a.teksArab}
              </p>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: '0.3rem' }}>
                {a.teksLatin}
              </p>
              <p style={{ fontSize: '0.88rem' }}>{a.teksIndonesia}</p>
            </article>
          ))}
        </div>
      ) : null}
    </NativeDialog>
  );
};
