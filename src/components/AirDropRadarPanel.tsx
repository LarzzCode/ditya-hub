import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { formatFileSize } from '../lib/imageDropUtils';
import { triggerTaptic } from '../lib/tapticEngine';
import {
  P2P_BUFFER_HIGH_WATER,
  P2P_BUFFER_LOW_THRESHOLD,
  P2P_CHUNK_SIZE,
  P2P_ICE_SERVERS,
  P2P_RING_CIRCUMFERENCE,
  P2P_RING_RADIUS,
  ackP2pSignals,
  announceP2pPeer,
  buildPeerRadarPositions,
  calculateTransferMetrics,
  createFileOfferMessage,
  createSessionPeerId,
  detectFriendlyDeviceProfile,
  leaveP2pRoom,
  loadStoredP2pDeviceName,
  loadStoredP2pRoom,
  normalizeRoomCode,
  parseP2pControlMessage,
  pollP2pRoom,
  saveStoredP2pDeviceName,
  saveStoredP2pRoom,
  sendP2pSignal,
  waitForIceGatheringComplete,
  type P2pDeviceType,
  type P2pPeerInfo,
  type P2pSignalEnvelope,
} from '../lib/p2pRadarEngine';

interface AirDropRadarPanelProps {
  active: boolean;
}

interface ActiveTransferState {
  transferId: string;
  direction: 'send' | 'receive';
  peerId: string;
  peerName: string;
  fileName: string;
  totalBytes: number;
  doneBytes: number;
  startedAt: number;
  pct: number;
  speedLabel: string;
  etaLabel: string;
  status: 'connecting' | 'waiting_accept' | 'transferring' | 'done' | 'error';
  errorText?: string;
}

interface IncomingOfferState {
  transferId: string;
  peerId: string;
  peerName: string;
  fileName: string;
  size: number;
  mime: string;
}

interface ReceivedFileItem {
  id: string;
  name: string;
  size: number;
  mime: string;
  senderName: string;
  objectUrl: string;
  isImage: boolean;
}

function renderDeviceGlyph(deviceType: P2pDeviceType, size = 22): React.ReactNode {
  if (deviceType === 'iphone' || deviceType === 'android') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="6.5" y="2.8" width="11" height="18.4" rx="2.6" stroke="currentColor" strokeWidth="1.8" />
        <path d="M10.2 5.6H13.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="12" cy="18" r="0.9" fill="currentColor" />
      </svg>
    );
  }
  if (deviceType === 'ipad') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="4.5" y="3.2" width="15" height="17.6" rx="2.4" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="12" cy="18" r="0.9" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4" y="4.5" width="16" height="11" rx="2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M2.5 18.2H21.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export const AirDropRadarPanel: React.FC<AirDropRadarPanelProps> = ({ active }) => {
  const nameInputId = useId();
  const roomInputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const localProfile = useMemo(
    () => detectFriendlyDeviceProfile(typeof navigator !== 'undefined' ? navigator.userAgent : ''),
    []
  );
  const peerIdRef = useRef<string>(createSessionPeerId());

  const [deviceName, setDeviceName] = useState<string>(() => loadStoredP2pDeviceName());
  const [roomCode, setRoomCode] = useState<string>(() => loadStoredP2pRoom());
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [peers, setPeers] = useState<P2pPeerInfo[]>([]);
  const [signalStatus, setSignalStatus] = useState<'idle' | 'scanning' | 'offline'>('idle');
  const [selectedPeerId, setSelectedPeerId] = useState<string | null>(null);
  const [isDragOverRadar, setIsDragOverRadar] = useState(false);

  const [incomingOffer, setIncomingOffer] = useState<IncomingOfferState | null>(null);
  const [transfer, setTransfer] = useState<ActiveTransferState | null>(null);
  const [receivedFiles, setReceivedFiles] = useState<ReceivedFileItem[]>([]);
  const [radarNotice, setRadarNotice] = useState<string | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const connectedPeerIdRef = useRef<string | null>(null);
  const peersRef = useRef<P2pPeerInfo[]>([]);
  const deviceNameRef = useRef(deviceName);
  const roomCodeRef = useRef(roomCode);
  const processedSignalIdsRef = useRef<Set<string>>(new Set());

  const pendingSendFileRef = useRef<File | null>(null);
  const pendingSendTransferIdRef = useRef<string | null>(null);
  const pendingQueueRef = useRef<Array<{ peer: P2pPeerInfo; file: File }>>([]);
  const triggerSendRef = useRef<((peer: P2pPeerInfo, file: File) => Promise<void>) | null>(null);
  const cancelSendRef = useRef(false);

  const recvMetaRef = useRef<IncomingOfferState | null>(null);
  const recvChunksRef = useRef<ArrayBuffer[]>([]);
  const recvBytesRef = useRef(0);
  const recvStartedAtRef = useRef(0);
  const receivedFilesRef = useRef<ReceivedFileItem[]>([]);

  useEffect(() => {
    peersRef.current = peers;
  }, [peers]);

  useEffect(() => {
    deviceNameRef.current = deviceName;
  }, [deviceName]);

  useEffect(() => {
    roomCodeRef.current = roomCode;
  }, [roomCode]);

  useEffect(() => {
    receivedFilesRef.current = receivedFiles;
  }, [receivedFiles]);

  const closePeerConnection = useCallback(() => {
    cancelSendRef.current = true;
    try {
      dcRef.current?.close();
    } catch {
      // Ignore close errors
    }
    try {
      pcRef.current?.close();
    } catch {
      // Ignore close errors
    }
    dcRef.current = null;
    pcRef.current = null;
    connectedPeerIdRef.current = null;
    pendingSendFileRef.current = null;
    pendingSendTransferIdRef.current = null;
    recvMetaRef.current = null;
    recvChunksRef.current = [];
    recvBytesRef.current = 0;
  }, []);

  const streamFileOverChannel = useCallback(async (file: File, transferId: string, peer: P2pPeerInfo) => {
    const dc = dcRef.current;
    if (!dc || dc.readyState !== 'open') {
      setTransfer({
        transferId,
        direction: 'send',
        peerId: peer.id,
        peerName: peer.name,
        fileName: file.name,
        totalBytes: file.size,
        doneBytes: 0,
        startedAt: Date.now(),
        pct: 0,
        speedLabel: '0 KB/s',
        etaLabel: 'Gagal',
        status: 'error',
        errorText: 'Koneksi WebRTC tertutup sebelum pengiriman dimulai.',
      });
      return;
    }

    cancelSendRef.current = false;
    dc.bufferedAmountLowThreshold = P2P_BUFFER_LOW_THRESHOLD;
    const startedAt = Date.now();
    let offset = 0;
    let lastUiUpdate = 0;

    setTransfer({
      transferId,
      direction: 'send',
      peerId: peer.id,
      peerName: peer.name,
      fileName: file.name,
      totalBytes: file.size,
      doneBytes: 0,
      startedAt,
      pct: 0,
      speedLabel: 'Mulai...',
      etaLabel: 'Hitung...',
      status: 'transferring',
    });

    try {
      while (offset < file.size) {
        if (cancelSendRef.current || dc.readyState !== 'open') {
          dc.send(JSON.stringify({ type: 'file_cancel', transferId }));
          setTransfer(null);
          setRadarNotice('Pengiriman dibatalkan.');
          return;
        }

        if (dc.bufferedAmount > P2P_BUFFER_HIGH_WATER) {
          await new Promise<void>((resolve) => {
            const onLow = () => {
              dc.removeEventListener('bufferedamountlow', onLow);
              dc.removeEventListener('close', onClose);
              resolve();
            };
            const onClose = () => {
              dc.removeEventListener('bufferedamountlow', onLow);
              dc.removeEventListener('close', onClose);
              resolve();
            };
            dc.addEventListener('bufferedamountlow', onLow);
            dc.addEventListener('close', onClose);
          });
          if (dc.readyState !== 'open') break;
        }

        const slice = file.slice(offset, offset + P2P_CHUNK_SIZE);
        const buf = await slice.arrayBuffer();
        dc.send(buf);
        offset += buf.byteLength;

        const now = Date.now();
        if (now - lastUiUpdate > 85 || offset >= file.size) {
          lastUiUpdate = now;
          const metrics = calculateTransferMetrics(offset, file.size, now - startedAt);
          setTransfer({
            transferId,
            direction: 'send',
            peerId: peer.id,
            peerName: peer.name,
            fileName: file.name,
            totalBytes: file.size,
            doneBytes: offset,
            startedAt,
            pct: metrics.pct,
            speedLabel: metrics.speedLabel,
            etaLabel: metrics.etaLabel,
            status: offset >= file.size ? 'done' : 'transferring',
          });
        }
      }

      dc.send(JSON.stringify({ type: 'file_complete', transferId }));
      triggerTaptic('success');
      pendingSendFileRef.current = null;
      pendingSendTransferIdRef.current = null;

      const nextQueued = pendingQueueRef.current.shift();
      if (nextQueued && triggerSendRef.current) {
        setRadarNotice(
          `Terkirim: ${file.name}. Melanjutkan ${nextQueued.file.name} (${pendingQueueRef.current.length + 1} antrean)...`
        );
        window.setTimeout(() => {
          void triggerSendRef.current?.(nextQueued.peer, nextQueued.file);
        }, 120);
      } else {
        setRadarNotice(`Terkirim ke ${peer.name}: ${file.name} (${formatFileSize(file.size)})`);
      }
    } catch (err) {
      setTransfer({
        transferId,
        direction: 'send',
        peerId: peer.id,
        peerName: peer.name,
        fileName: file.name,
        totalBytes: file.size,
        doneBytes: offset,
        startedAt,
        pct: Math.round((offset / Math.max(1, file.size)) * 100),
        speedLabel: '0 KB/s',
        etaLabel: 'Gagal',
        status: 'error',
        errorText: err instanceof Error ? err.message : 'Gagal mengirim potongan data P2P.',
      });
    }
  }, []);

  const attachDataChannelHandlers = useCallback(
    (dc: RTCDataChannel, remotePeerId: string) => {
      dc.binaryType = 'arraybuffer';
      dcRef.current = dc;

      dc.onopen = () => {
        const pendingFile = pendingSendFileRef.current;
        const pendingId = pendingSendTransferIdRef.current;
        const peer = peersRef.current.find((p) => p.id === remotePeerId) || {
          id: remotePeerId,
          name: 'Perangkat Rekan',
          deviceType: 'other' as P2pDeviceType,
          lastSeen: Date.now(),
        };
        if (pendingFile && pendingId) {
          dc.send(
            JSON.stringify(
              createFileOfferMessage({
                transferId: pendingId,
                name: pendingFile.name,
                size: pendingFile.size,
                mime: pendingFile.type || 'application/octet-stream',
              })
            )
          );
          setTransfer({
            transferId: pendingId,
            direction: 'send',
            peerId: peer.id,
            peerName: peer.name,
            fileName: pendingFile.name,
            totalBytes: pendingFile.size,
            doneBytes: 0,
            startedAt: Date.now(),
            pct: 0,
            speedLabel: 'Siap',
            etaLabel: 'Menunggu persetujuan...',
            status: 'waiting_accept',
          });
        }
      };

      dc.onmessage = (event) => {
        if (typeof event.data === 'string') {
          const msg = parseP2pControlMessage(event.data);
          if (!msg) return;
          const peerName =
            peersRef.current.find((p) => p.id === remotePeerId)?.name || 'Perangkat Lain';

          if (msg.type === 'file_offer') {
            triggerTaptic('toggle');
            setIncomingOffer({
              transferId: msg.transferId,
              peerId: remotePeerId,
              peerName,
              fileName: msg.name,
              size: msg.size,
              mime: msg.mime,
            });
            return;
          }

          if (msg.type === 'file_accept') {
            const file = pendingSendFileRef.current;
            const peer = peersRef.current.find((p) => p.id === remotePeerId) || {
              id: remotePeerId,
              name: peerName,
              deviceType: 'other' as P2pDeviceType,
              lastSeen: Date.now(),
            };
            if (file && pendingSendTransferIdRef.current === msg.transferId) {
              void streamFileOverChannel(file, msg.transferId, peer);
            }
            return;
          }

          if (msg.type === 'file_reject') {
            pendingSendFileRef.current = null;
            pendingSendTransferIdRef.current = null;
            setTransfer(null);
            setRadarNotice(`${peerName} menolak file yang dikirim.`);
            return;
          }

          if (msg.type === 'file_cancel') {
            setIncomingOffer(null);
            recvMetaRef.current = null;
            recvChunksRef.current = [];
            recvBytesRef.current = 0;
            setTransfer(null);
            setRadarNotice(`Transfer dibatalkan oleh ${peerName}.`);
            return;
          }

          if (msg.type === 'file_complete' && recvMetaRef.current?.transferId === msg.transferId) {
            const meta = recvMetaRef.current;
            const blob = new Blob(recvChunksRef.current, { type: meta.mime });
            const objectUrl = URL.createObjectURL(blob);
            setReceivedFiles((prev) => [
              {
                id: meta.transferId,
                name: meta.fileName,
                size: meta.size || blob.size,
                mime: meta.mime,
                senderName: meta.peerName,
                objectUrl,
                isImage: meta.mime.startsWith('image/'),
              },
              ...prev,
            ]);
            setTransfer((prev) =>
              prev && prev.transferId === meta.transferId
                ? { ...prev, pct: 100, doneBytes: meta.size || blob.size, etaLabel: 'Selesai', status: 'done' }
                : prev
            );
            triggerTaptic('success');
            setRadarNotice(`File diterima dari ${meta.peerName}: ${meta.fileName}`);
            recvMetaRef.current = null;
            recvChunksRef.current = [];
            recvBytesRef.current = 0;
          }
          return;
        }

        if (event.data instanceof ArrayBuffer && recvMetaRef.current) {
          const meta = recvMetaRef.current;
          recvChunksRef.current.push(event.data);
          recvBytesRef.current += event.data.byteLength;
          const metrics = calculateTransferMetrics(
            recvBytesRef.current,
            meta.size,
            Date.now() - recvStartedAtRef.current
          );
          setTransfer({
            transferId: meta.transferId,
            direction: 'receive',
            peerId: meta.peerId,
            peerName: meta.peerName,
            fileName: meta.fileName,
            totalBytes: meta.size,
            doneBytes: recvBytesRef.current,
            startedAt: recvStartedAtRef.current,
            pct: metrics.pct,
            speedLabel: metrics.speedLabel,
            etaLabel: metrics.etaLabel,
            status: 'transferring',
          });
        }
      };

      dc.onerror = () => {
        setRadarNotice('Koneksi WebRTC terputus. Pastikan kedua perangkat sama-sama membuka Radar.');
      };
    },
    [streamFileOverChannel]
  );

  const ensurePeerConnection = useCallback(
    (remotePeerId: string, isInitiator: boolean): RTCPeerConnection => {
      if (pcRef.current && connectedPeerIdRef.current === remotePeerId) {
        if (pcRef.current.connectionState !== 'closed' && pcRef.current.connectionState !== 'failed') {
          return pcRef.current;
        }
      }

      if (pcRef.current) {
        try {
          pcRef.current.close();
        } catch {
          // Ignore close errors
        }
      }

      const pc = new RTCPeerConnection({ iceServers: P2P_ICE_SERVERS });
      pcRef.current = pc;
      connectedPeerIdRef.current = remotePeerId;

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          if (pendingSendFileRef.current) {
            setRadarNotice('Gagal menyambung langsung P2P. Coba ulangi di jaringan Wi-Fi yang sama.');
            setTransfer(null);
            pendingSendFileRef.current = null;
            pendingSendTransferIdRef.current = null;
          }
        }
      };

      if (isInitiator) {
        const dc = pc.createDataChannel('ditya-airdrop', { ordered: true });
        attachDataChannelHandlers(dc, remotePeerId);
      } else {
        pc.ondatachannel = (event) => {
          attachDataChannelHandlers(event.channel, remotePeerId);
        };
      }

      return pc;
    },
    [attachDataChannelHandlers]
  );

  const handleIncomingSignals = useCallback(
    async (signals: P2pSignalEnvelope[]) => {
      if (signals.length === 0) return;
      const toAck: string[] = [];

      for (const sig of signals) {
        if (processedSignalIdsRef.current.has(sig.id)) continue;
        processedSignalIdsRef.current.add(sig.id);
        toAck.push(sig.id);

        try {
          if (sig.kind === 'offer') {
            const pc = ensurePeerConnection(sig.from, false);
            await pc.setRemoteDescription(new RTCSessionDescription(sig.payload as RTCSessionDescriptionInit));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            await waitForIceGatheringComplete(pc, 1500);
            if (pc.localDescription) {
              await sendP2pSignal({
                room: roomCodeRef.current,
                from: peerIdRef.current,
                to: sig.from,
                kind: 'answer',
                payload: pc.localDescription.toJSON(),
              });
            }
          } else if (sig.kind === 'answer' && pcRef.current && connectedPeerIdRef.current === sig.from) {
            await pcRef.current.setRemoteDescription(
              new RTCSessionDescription(sig.payload as RTCSessionDescriptionInit)
            );
          } else if (sig.kind === 'hangup' && connectedPeerIdRef.current === sig.from) {
            closePeerConnection();
            setTransfer(null);
            setIncomingOffer(null);
          }
        } catch {
          setRadarNotice('Sinkronisasi sinyal P2P gagal. Coba ketuk ulang perangkat.');
        }
      }

      if (toAck.length > 0) {
        void ackP2pSignals(roomCodeRef.current, peerIdRef.current, toAck);
      }
    },
    [closePeerConnection, ensurePeerConnection]
  );

  useEffect(() => {
    if (!active) {
      closePeerConnection();
      setSignalStatus('idle');
      setPeers([]);
      setIncomingOffer(null);
      return;
    }

    let cancelled = false;
    const myPeerId = peerIdRef.current;

    const runAnnounce = async () => {
      const res = await announceP2pPeer({
        room: roomCodeRef.current,
        peerId: myPeerId,
        name: deviceNameRef.current,
        deviceType: localProfile.deviceType,
      });
      if (cancelled) return;
      if (!res) {
        setSignalStatus('offline');
        return;
      }
      setSignalStatus('scanning');
      setPeers(res.peers);
      if (res.signals.length > 0) {
        void handleIncomingSignals(res.signals);
      }
    };

    const runPoll = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const res = await pollP2pRoom(roomCodeRef.current, myPeerId);
      if (cancelled) return;
      if (!res) {
        setSignalStatus('offline');
        return;
      }
      setSignalStatus('scanning');
      setPeers(res.peers);
      if (res.signals.length > 0) {
        void handleIncomingSignals(res.signals);
      }
    };

    const runVisibleAnnounce = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void runAnnounce();
    };

    void runAnnounce();
    const pollTimer = window.setInterval(() => void runPoll(), 2000);
    const heartbeatTimer = window.setInterval(runVisibleAnnounce, 22000);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void runAnnounce();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }

    return () => {
      cancelled = true;
      window.clearInterval(pollTimer);
      window.clearInterval(heartbeatTimer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
      void leaveP2pRoom(roomCode, myPeerId);
      closePeerConnection();
    };
  }, [active, closePeerConnection, handleIncomingSignals, localProfile.deviceType, roomCode]);

  // Debounced re-announce so editing device name updates nearby peers within ~1s.
  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => {
      void announceP2pPeer({
        room: roomCodeRef.current,
        peerId: peerIdRef.current,
        name: deviceName.trim() || localProfile.defaultName,
        deviceType: localProfile.deviceType,
      });
    }, 450);
    return () => window.clearTimeout(timer);
  }, [active, deviceName, localProfile.defaultName, localProfile.deviceType]);

  useEffect(() => {
    return () => {
      for (const f of receivedFilesRef.current) {
        URL.revokeObjectURL(f.objectUrl);
      }
    };
  }, []);

  const initiateSendToPeer = useCallback(
    async (peer: P2pPeerInfo, file: File) => {
      if (typeof RTCPeerConnection === 'undefined') {
        setRadarNotice('Browser ini belum mendukung WebRTC P2P.');
        return;
      }

      const transferId = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      pendingSendFileRef.current = file;
      pendingSendTransferIdRef.current = transferId;
      setRadarNotice(null);

      setTransfer({
        transferId,
        direction: 'send',
        peerId: peer.id,
        peerName: peer.name,
        fileName: file.name,
        totalBytes: file.size,
        doneBytes: 0,
        startedAt: Date.now(),
        pct: 0,
        speedLabel: 'Menyambung...',
        etaLabel: 'Menyiapkan jalur P2P...',
        status: 'connecting',
      });

      const dc = dcRef.current;
      if (connectedPeerIdRef.current === peer.id && dc && dc.readyState === 'open') {
        dc.send(
          JSON.stringify(
            createFileOfferMessage({
              transferId,
              name: file.name,
              size: file.size,
              mime: file.type || 'application/octet-stream',
            })
          )
        );
        setTransfer((prev) =>
          prev ? { ...prev, status: 'waiting_accept', etaLabel: 'Menunggu persetujuan...' } : prev
        );
        return;
      }

      try {
        const pc = ensurePeerConnection(peer.id, true);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await waitForIceGatheringComplete(pc, 1500);
        if (!pc.localDescription) {
          throw new Error('Gagal membuat offer WebRTC.');
        }
        const ok = await sendP2pSignal({
          room: roomCodeRef.current,
          from: peerIdRef.current,
          to: peer.id,
          kind: 'offer',
          payload: pc.localDescription.toJSON(),
        });
        if (!ok) {
          throw new Error('Gagal mengirim sinyal ke perangkat tujuan.');
        }
      } catch (err) {
        pendingSendFileRef.current = null;
        pendingSendTransferIdRef.current = null;
        setTransfer(null);
        setRadarNotice(err instanceof Error ? err.message : 'Gagal menghubungkan ke perangkat.');
      }
    },
    [ensurePeerConnection]
  );

  const handleAcceptIncoming = () => {
    if (!incomingOffer) return;
    triggerTaptic('success');
    recvMetaRef.current = incomingOffer;
    recvChunksRef.current = [];
    recvBytesRef.current = 0;
    recvStartedAtRef.current = Date.now();
    dcRef.current?.send(
      JSON.stringify({ type: 'file_accept', transferId: incomingOffer.transferId })
    );
    setTransfer({
      transferId: incomingOffer.transferId,
      direction: 'receive',
      peerId: incomingOffer.peerId,
      peerName: incomingOffer.peerName,
      fileName: incomingOffer.fileName,
      totalBytes: incomingOffer.size,
      doneBytes: 0,
      startedAt: Date.now(),
      pct: 0,
      speedLabel: 'Menerima...',
      etaLabel: 'Hitung...',
      status: 'transferring',
    });
    setIncomingOffer(null);
  };

  const handleRejectIncoming = () => {
    if (!incomingOffer) return;
    triggerTaptic('tap');
    dcRef.current?.send(
      JSON.stringify({ type: 'file_reject', transferId: incomingOffer.transferId })
    );
    setIncomingOffer(null);
  };

  useEffect(() => {
    triggerSendRef.current = initiateSendToPeer;
  }, [initiateSendToPeer]);

  const enqueueFilesForPeer = useCallback(
    (targetPeer: P2pPeerInfo, fileList: FileList | File[]) => {
      const files = Array.from(fileList || []).filter((f) => f && f.size >= 0);
      if (files.length === 0) return;
      if (pendingSendFileRef.current) {
        for (const f of files) {
          pendingQueueRef.current.push({ peer: targetPeer, file: f });
        }
        setRadarNotice(`${files.length} file ditambahkan ke antrean kirim ke ${targetPeer.name}.`);
        return;
      }
      const [first, ...rest] = files;
      for (const f of rest) {
        pendingQueueRef.current.push({ peer: targetPeer, file: f });
      }
      void initiateSendToPeer(targetPeer, first);
    },
    [initiateSendToPeer]
  );

  const handleFileInputSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    const files = fileList ? Array.from(fileList) : [];
    e.target.value = '';
    if (files.length === 0) return;
    const targetPeer =
      peers.find((p) => p.id === selectedPeerId) || peers[0] || null;
    if (!targetPeer) {
      setRadarNotice('Belum ada perangkat tujuan terdeteksi di Radar.');
      return;
    }
    enqueueFilesForPeer(targetPeer, files);
  };

  const radarPositions = useMemo(() => buildPeerRadarPositions(peers), [peers]);

  return (
    <div className="p2p-panel">
      {/* Compact identity & room bar */}
      <div className="p2p-identity-bar">
        <div className="p2p-identity-text">
          <strong>{deviceName}</strong>
          <span>
            {signalStatus === 'scanning'
              ? peers.length > 0
                ? `${peers.length} perangkat siap terima • Tanpa batas 10 MB`
                : 'Memindai perangkat di sekitar • Ruang ' + roomCode
              : signalStatus === 'offline'
                ? 'Sinyal radar sedang offline'
                : 'Menyiapkan radar WebRTC...'}
          </span>
        </div>

        <button
          type="button"
          className="dh-btn"
          style={{
            minBlockSize: '36px',
            fontSize: '0.78rem',
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}
          aria-expanded={settingsOpen}
          onClick={() => {
            triggerTaptic('tap');
            setSettingsOpen((prev) => !prev);
          }}
        >
          {settingsOpen ? 'Tutup' : 'Ubah Nama'}
        </button>
      </div>

      <div className="ios-disclosure" hidden={!settingsOpen}>
        <div className="p2p-settings-box">
          <div className="dh-field">
            <label htmlFor={nameInputId} className="dh-label">
              Nama Perangkat di Radar
            </label>
            <input
              id={nameInputId}
              type="text"
              maxLength={32}
              value={deviceName}
              onChange={(e) => {
                setDeviceName(e.target.value);
                saveStoredP2pDeviceName(e.target.value);
              }}
              className="dh-input"
              placeholder="Contoh: iPhone Gilar / Laptop Gilar"
            />
          </div>
          <div className="dh-field">
            <label htmlFor={roomInputId} className="dh-label">
              Kode Ruang Pribadi (samakan di HP dan Laptop)
            </label>
            <input
              id={roomInputId}
              type="text"
              maxLength={24}
              value={roomCode}
              onChange={(e) => {
                const next = normalizeRoomCode(e.target.value);
                setRoomCode(next);
                saveStoredP2pRoom(next);
              }}
              className="dh-input"
              placeholder="ditya-personal"
            />
          </div>
        </div>
      </div>

      {/* Hidden unlimited multi-file picker */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={handleFileInputSelected}
        style={{ display: 'none' }}
      />

      {/* Apple AirDrop Concentric Radar Stage */}
      <div
        className="p2p-radar-stage"
        data-dragging={isDragOverRadar ? 'true' : 'false'}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOverRadar(true);
        }}
        onDragLeave={() => setIsDragOverRadar(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOverRadar(false);
          const droppedFiles = e.dataTransfer.files;
          if (!droppedFiles || droppedFiles.length === 0) return;
          const targetPeer = peers[0];
          if (!targetPeer) {
            setRadarNotice('Buka Ditya Hub di HP atau laptop tujuan terlebih dahulu agar muncul di Radar.');
            return;
          }
          enqueueFilesForPeer(targetPeer, droppedFiles);
        }}
        aria-label="Radar AirDrop P2P antar perangkat"
      >
        <div className="p2p-radar-ring p2p-radar-ring-1" aria-hidden="true" />
        <div className="p2p-radar-ring p2p-radar-ring-2" aria-hidden="true" />
        <div className="p2p-radar-ring p2p-radar-ring-3" aria-hidden="true" />

        {/* Center Local Device Hub */}
        <div className="p2p-center-hub">
          <div className="p2p-center-circle" aria-hidden="true">
            {renderDeviceGlyph(localProfile.deviceType, 22)}
          </div>
          <span className="p2p-center-label">Anda</span>
        </div>

        {/* Detected Remote Peers */}
        {radarPositions.map(({ peer, xPct, yPct }) => {
          const isActivePeer = transfer?.peerId === peer.id && transfer.status !== 'error';
          const pct = isActivePeer ? transfer.pct : 0;
          const dashOffset = P2P_RING_CIRCUMFERENCE * (1 - pct / 100);

          return (
            <button
              key={peer.id}
              type="button"
              className="p2p-peer-node"
              style={
                {
                  insetInlineStart: `${xPct}%`,
                  insetBlockStart: `${yPct}%`,
                } as React.CSSProperties
              }
              onClick={() => {
                triggerTaptic('tap');
                setSelectedPeerId(peer.id);
                fileInputRef.current?.click();
              }}
              aria-label={`Kirim file langsung ke ${peer.name}`}
            >
              <span className="p2p-peer-avatar-wrap">
                <svg className="p2p-peer-ring-svg" width="66" height="66" viewBox="0 0 84 84" aria-hidden="true">
                  <circle
                    className="p2p-peer-ring-track"
                    cx="42"
                    cy="42"
                    r={P2P_RING_RADIUS}
                    fill="none"
                    strokeWidth="5"
                  />
                  {isActivePeer ? (
                    <circle
                      className="p2p-peer-ring-fill"
                      data-done={transfer.status === 'done' ? 'true' : 'false'}
                      cx="42"
                      cy="42"
                      r={P2P_RING_RADIUS}
                      fill="none"
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray={P2P_RING_CIRCUMFERENCE}
                      strokeDashoffset={dashOffset}
                    />
                  ) : null}
                </svg>
                <span className="p2p-peer-circle">
                  {renderDeviceGlyph(peer.deviceType, 22)}
                </span>
              </span>
              <span className="p2p-peer-name">{peer.name}</span>
              <span className="p2p-peer-status">
                {isActivePeer
                  ? transfer.status === 'done'
                    ? 'Terkirim'
                    : `${transfer.pct}%`
                  : 'Ketuk kirim'}
              </span>
            </button>
          );
        })}

        {peers.length === 0 ? (
          <div className="p2p-empty-hint">
            Buka menu AirDrop di iPhone atau laptop Anda (ruang: <strong>{roomCode}</strong>) untuk langsung mendeteksi perangkat secara otomatis.
          </div>
        ) : null}
      </div>

      {/* Incoming File Offer */}
      <div className="ios-disclosure" hidden={!incomingOffer}>
        {incomingOffer ? (
          <div className="p2p-incoming-card" role="alertdialog" aria-label="Permintaan transfer file P2P">
            <div>
              <strong>{incomingOffer.peerName} ingin mengirim file</strong>
              <p>
                {incomingOffer.fileName} ({formatFileSize(incomingOffer.size)})
              </p>
            </div>
            <div className="p2p-incoming-actions">
              <button type="button" className="dh-btn dh-btn-primary" onClick={handleAcceptIncoming}>
                Terima File
              </button>
              <button type="button" className="dh-btn" onClick={handleRejectIncoming}>
                Tolak
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Live Transfer Status Card */}
      {transfer ? (
        <div className="p2p-transfer-card" role="status" aria-live="polite">
          <div className="p2p-transfer-head">
            <strong className="p2p-transfer-name">{transfer.fileName}</strong>
            <span className="p2p-transfer-pct tabular">{transfer.pct}%</span>
          </div>
          <div className="p2p-progress-track" aria-hidden="true">
            <div
              className="p2p-progress-fill"
              style={{ transform: `scaleX(${Math.max(0.01, transfer.pct / 100)})` }}
            />
          </div>
          <div className="p2p-transfer-meta tabular">
            <span>
              {transfer.direction === 'send' ? 'Mengirim ke' : 'Menerima dari'} {transfer.peerName} •{' '}
              {formatFileSize(transfer.doneBytes)} / {formatFileSize(transfer.totalBytes)}
            </span>
            <span>
              {transfer.speedLabel} • {transfer.etaLabel}
            </span>
          </div>
          {transfer.errorText ? (
            <p className="dh-state-error" style={{ margin: 0, fontSize: '0.78rem' }}>
              {transfer.errorText}
            </p>
          ) : null}
          {transfer.status === 'transferring' || transfer.status === 'connecting' || transfer.status === 'waiting_accept' ? (
            <div>
              <button
                type="button"
                className="dh-btn"
                style={{ minBlockSize: '34px', fontSize: '0.76rem' }}
                onClick={() => {
                  cancelSendRef.current = true;
                  dcRef.current?.send(
                    JSON.stringify({ type: 'file_cancel', transferId: transfer.transferId })
                  );
                  setTransfer(null);
                }}
              >
                Batalkan
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {radarNotice ? (
        <div className="dh-state-box badge-emerald" role="status" aria-live="polite">
          {radarNotice}
        </div>
      ) : null}

      {/* Received Files Tray */}
      {receivedFiles.length > 0 ? (
        <div className="p2p-received-list">
          <div className="dh-label">File Diterima ({receivedFiles.length})</div>
          {receivedFiles.map((item) => (
            <div key={item.id} className="p2p-received-item">
              {item.isImage ? (
                <img src={item.objectUrl} alt={item.name} className="p2p-received-thumb" />
              ) : null}
              <div className="p2p-received-meta">
                <strong>{item.name}</strong>
                <span>
                  Dari {item.senderName} • {formatFileSize(item.size)}
                </span>
              </div>
              <div className="p2p-received-actions">
                <a href={item.objectUrl} download={item.name} className="dh-btn dh-btn-primary">
                  Simpan
                </a>
                <button
                  type="button"
                  className="dh-btn"
                  onClick={() => {
                    URL.revokeObjectURL(item.objectUrl);
                    setReceivedFiles((prev) => prev.filter((f) => f.id !== item.id));
                  }}
                >
                  Hapus
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
};
