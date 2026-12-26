import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CONTINUITY_DECK_BUTTONS,
  describeRemoteAction,
  enhanceCapturedImageCanvas,
  formatBatteryTelemetry,
  getContinuityTabLabel,
  parseContinuityMessage,
  readLocalDeviceTelemetry,
  type ContinuityDeckButtonDef,
  type ContinuityEnhanceMode,
  type ContinuityRemoteAction,
  type ContinuityTelemetrySnapshot,
} from '../lib/continuityEngine';
import { formatFileSize } from '../lib/imageDropUtils';
import {
  P2P_CHUNK_SIZE,
  P2P_ICE_SERVERS,
  ackP2pSignals,
  announceP2pPeer,
  createSessionPeerId,
  detectFriendlyDeviceProfile,
  leaveP2pRoom,
  loadStoredP2pDeviceName,
  loadStoredP2pRoom,
  pollP2pRoom,
  sendP2pSignal,
  waitForIceGatheringComplete,
  type P2pPeerInfo,
  type P2pSignalEnvelope,
} from '../lib/p2pRadarEngine';
import type { TapticKind } from '../lib/tapticEngine';

interface ContinuityHubPanelProps {
  active: boolean;
  activeView: string;
  isStealth: boolean;
  onRemoteCommand?: (command: ContinuityRemoteAction) => { ok: boolean; label: string };
  onTriggerTaptic?: (kind: TapticKind) => void;
}

interface ReceivedPhoto {
  id: string;
  name: string;
  mime: string;
  size: number;
  width: number;
  height: number;
  enhanced: boolean;
  capturedAt: number;
  url: string;
  blob: Blob;
  direction: 'sent' | 'received';
}

interface IncomingPhotoBuffer {
  id: string;
  name: string;
  mime: string;
  size: number;
  width: number;
  height: number;
  enhanced: boolean;
  capturedAt: number;
  chunks: ArrayBuffer[];
  receivedBytes: number;
}

function renderDeckIcon(icon: ContinuityDeckButtonDef['icon']) {
  switch (icon) {
    case 'home':
      return (
        <path
          d="M3.2 8.4L10 3L16.8 8.4V16.2C16.8 16.6 16.4 17 16 17H4C3.6 17 3.2 16.6 3.2 16.2V8.4Z"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinejoin="round"
        />
      );
    case 'calendar':
      return (
        <>
          <rect x="3" y="4.5" width="14" height="12.5" rx="2.4" stroke="currentColor" strokeWidth="1.65" />
          <path d="M3 8.5H17M7 2.8V5.6M13 2.8V5.6" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
        </>
      );
    case 'wallet':
      return (
        <>
          <rect x="2.8" y="4.8" width="14.4" height="10.8" rx="2.4" stroke="currentColor" strokeWidth="1.65" />
          <path d="M12.5 10.2H17.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );
    case 'book':
      return (
        <path
          d="M3.4 4.5H7.8C9 4.5 10 5.3 10 6.5V16.2C10 15.3 9.2 14.8 8.2 14.8H3.4V4.5ZM16.6 4.5H12.2C11 4.5 10 5.3 10 6.5V16.2C10 15.3 10.8 14.8 11.8 14.8H16.6V4.5Z"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinejoin="round"
        />
      );
    case 'grid':
      return (
        <>
          <rect x="3.2" y="3.2" width="5.4" height="5.4" rx="1.4" stroke="currentColor" strokeWidth="1.65" />
          <rect x="11.4" y="3.2" width="5.4" height="5.4" rx="1.4" stroke="currentColor" strokeWidth="1.65" />
          <rect x="3.2" y="11.4" width="5.4" height="5.4" rx="1.4" stroke="currentColor" strokeWidth="1.65" />
          <rect x="11.4" y="11.4" width="5.4" height="5.4" rx="1.4" stroke="currentColor" strokeWidth="1.65" />
        </>
      );
    case 'eye':
      return (
        <>
          <path
            d="M2.5 10C4.3 6.6 6.9 5 10 5C13.1 5 15.7 6.6 17.5 10C15.7 13.4 13.1 15 10 15C6.9 15 4.3 13.4 2.5 10Z"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <circle cx="10" cy="10" r="2.2" stroke="currentColor" strokeWidth="1.65" />
        </>
      );
    case 'lock':
      return (
        <>
          <rect x="4" y="9" width="12" height="8.2" rx="2.2" stroke="currentColor" strokeWidth="1.65" />
          <path d="M6.8 9V6.8C6.8 4.9 8.2 3.4 10 3.4C11.8 3.4 13.2 4.9 13.2 6.8V9" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
        </>
      );
    case 'moon':
      return (
        <path
          d="M13.8 12.6A5.6 5.6 0 017.4 6.2a6.1 6.1 0 106.4 6.4z"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinejoin="round"
        />
      );
    case 'search':
      return (
        <>
          <circle cx="9" cy="9" r="5.2" stroke="currentColor" strokeWidth="1.65" />
          <path d="M13 13L16.6 16.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );
    default:
      return (
        <path
          d="M16 10A6 6 0 1114.2 5.7M16.2 3.2V6.4H13"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
  }
}

export const ContinuityHubPanel: React.FC<ContinuityHubPanelProps> = ({
  active,
  activeView,
  isStealth,
  onRemoteCommand,
  onTriggerTaptic,
}) => {
  const peerIdRef = useRef<string>(createSessionPeerId());
  const deviceProfile = useMemo(
    () => detectFriendlyDeviceProfile(typeof navigator !== 'undefined' ? navigator.userAgent : ''),
    []
  );
  const [deviceName] = useState<string>(() => loadStoredP2pDeviceName());
  const [baseRoom] = useState<string>(() => loadStoredP2pRoom());
  const continuityRoom = `${baseRoom}-cont`;

  const [peers, setPeers] = useState<P2pPeerInfo[]>([]);
  const [selectedPeerId, setSelectedPeerId] = useState<string | null>(null);
  const [connState, setConnState] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  const [statusNote, setStatusNote] = useState<string>('Mencari perangkat Ditya lain di room yang sama...');

  const [localTelemetry, setLocalTelemetry] = useState<ContinuityTelemetrySnapshot | null>(null);
  const [remoteTelemetry, setRemoteTelemetry] = useState<ContinuityTelemetrySnapshot | null>(null);
  const [lastAck, setLastAck] = useState<{ label: string; ok: boolean } | null>(null);

  const [enhanceMode, setEnhanceMode] = useState<ContinuityEnhanceMode>('document');
  const [incomingCamRequest, setIncomingCamRequest] = useState<ContinuityEnhanceMode | null>(null);
  const [liveCamOpen, setLiveCamOpen] = useState(false);
  const [sendingPhoto, setSendingPhoto] = useState(false);
  const [photos, setPhotos] = useState<ReceivedPhoto[]>([]);
  const [previewPhoto, setPreviewPhoto] = useState<ReceivedPhoto | null>(null);
  const [copyToast, setCopyToast] = useState<string | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const connectedPeerIdRef = useRef<string | null>(null);
  const incomingPhotoRef = useRef<IncomingPhotoBuffer | null>(null);
  const fileCaptureInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const photosRef = useRef<ReceivedPhoto[]>([]);
  photosRef.current = photos;

  const latestPropsRef = useRef({ activeView, isStealth, deviceName, deviceProfile, onRemoteCommand, onTriggerTaptic });
  latestPropsRef.current = { activeView, isStealth, deviceName, deviceProfile, onRemoteCommand, onTriggerTaptic };

  const stopLiveCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setLiveCamOpen(false);
  }, []);

  const closeConnection = useCallback((notifyRemote = false) => {
    if (notifyRemote && connectedPeerIdRef.current) {
      void sendP2pSignal({
        room: continuityRoom,
        from: peerIdRef.current,
        to: connectedPeerIdRef.current,
        kind: 'hangup',
        payload: null,
      });
    }
    if (dcRef.current) {
      try {
        dcRef.current.close();
      } catch {
        // Ignore close errors
      }
      dcRef.current = null;
    }
    if (pcRef.current) {
      try {
        pcRef.current.close();
      } catch {
        // Ignore close errors
      }
      pcRef.current = null;
    }
    connectedPeerIdRef.current = null;
    incomingPhotoRef.current = null;
    setRemoteTelemetry(null);
    setConnState('idle');
  }, [continuityRoom]);

  const sendControlJson = useCallback((payload: unknown): boolean => {
    const dc = dcRef.current;
    if (!dc || dc.readyState !== 'open') return false;
    try {
      dc.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }, []);

  const pushLocalTelemetry = useCallback(async () => {
    const { deviceName: name, deviceType: dType } = {
      deviceName: latestPropsRef.current.deviceName,
      deviceType: latestPropsRef.current.deviceProfile.deviceType,
    };
    const snap = await readLocalDeviceTelemetry({
      deviceName: name,
      deviceType: dType,
      activeView: latestPropsRef.current.activeView,
      isStealth: latestPropsRef.current.isStealth,
    });
    setLocalTelemetry(snap);
    sendControlJson({ type: 'continuity_telemetry', telemetry: snap });
  }, [sendControlJson]);

  const handleDataMessage = useCallback((event: MessageEvent) => {
    if (typeof event.data === 'string') {
      const msg = parseContinuityMessage(event.data);
      if (!msg) return;

      if (msg.type === 'continuity_telemetry') {
        setRemoteTelemetry(msg.telemetry);
        return;
      }

      if (msg.type === 'continuity_cmd') {
        const exec = latestPropsRef.current.onRemoteCommand;
        const result = exec
          ? exec(msg.command)
          : { ok: true, label: describeRemoteAction(msg.command) };
        latestPropsRef.current.onTriggerTaptic?.('tap');
        sendControlJson({
          type: 'continuity_cmd_ack',
          cmdId: msg.cmdId,
          ok: result.ok,
          label: result.label,
        });
        setLastAck({ label: `Eksekusi: ${result.label}`, ok: result.ok });
        window.setTimeout(() => {
          void pushLocalTelemetry();
        }, 120);
        return;
      }

      if (msg.type === 'continuity_cmd_ack') {
        latestPropsRef.current.onTriggerTaptic?.(msg.ok ? 'success' : 'tap');
        setLastAck({ label: msg.label, ok: msg.ok });
        return;
      }

      if (msg.type === 'continuity_camera_request') {
        latestPropsRef.current.onTriggerTaptic?.('toggle');
        setEnhanceMode(msg.enhanceMode);
        setIncomingCamRequest(msg.enhanceMode);
        setStatusNote('Perangkat sebelah meminta jepretan Continuity Camera.');
        return;
      }

      if (msg.type === 'continuity_photo_meta') {
        incomingPhotoRef.current = {
          id: msg.photoId,
          name: msg.name,
          mime: msg.mime,
          size: msg.size,
          width: msg.width,
          height: msg.height,
          enhanced: msg.enhanced,
          capturedAt: msg.capturedAt,
          chunks: [],
          receivedBytes: 0,
        };
        setStatusNote('Menerima foto langsung via WebRTC P2P...');
        return;
      }

      if (msg.type === 'continuity_photo_done') {
        const buf = incomingPhotoRef.current;
        if (!buf || buf.id !== msg.photoId) return;
        incomingPhotoRef.current = null;
        const blob = new Blob(buf.chunks, { type: buf.mime });
        const url = URL.createObjectURL(blob);
        const item: ReceivedPhoto = {
          id: buf.id,
          name: buf.name,
          mime: buf.mime,
          size: blob.size || buf.size,
          width: buf.width,
          height: buf.height,
          enhanced: buf.enhanced,
          capturedAt: buf.capturedAt,
          url,
          blob,
          direction: 'received',
        };
        latestPropsRef.current.onTriggerTaptic?.('success');
        setPhotos((prev) => [item, ...prev].slice(0, 8));
        setStatusNote('Foto Continuity diterima instan (0 byte lewat server).');
        return;
      }
      return;
    }

    if (event.data instanceof ArrayBuffer && incomingPhotoRef.current) {
      incomingPhotoRef.current.chunks.push(event.data);
      incomingPhotoRef.current.receivedBytes += event.data.byteLength;
    }
  }, [pushLocalTelemetry, sendControlJson]);

  const bindDataChannel = useCallback((dc: RTCDataChannel) => {
    dc.binaryType = 'arraybuffer';
    dcRef.current = dc;
    dc.onopen = () => {
      setConnState('connected');
      setStatusNote('Terhubung langsung via WebRTC P2P. Siap kamera & Stream Deck.');
      void pushLocalTelemetry();
    };
    dc.onmessage = handleDataMessage;
    dc.onclose = () => {
      if (dcRef.current === dc) {
        dcRef.current = null;
        setConnState('idle');
        setRemoteTelemetry(null);
        setStatusNote('Koneksi Continuity terputus. Pilih perangkat untuk menyambung ulang.');
      }
    };
  }, [handleDataMessage, pushLocalTelemetry]);

  const createPeerConnection = useCallback((targetPeerId: string) => {
    closeConnection(false);
    const pc = new RTCPeerConnection({ iceServers: P2P_ICE_SERVERS });
    pcRef.current = pc;
    connectedPeerIdRef.current = targetPeerId;
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        setConnState('error');
        setStatusNote('Jalur P2P terputus. Pastikan kedua perangkat aktif dan sambungkan ulang.');
      }
    };
    pc.ondatachannel = (ev) => {
      bindDataChannel(ev.channel);
    };
    return pc;
  }, [bindDataChannel, closeConnection]);

  const connectToPeer = useCallback(async (peer: P2pPeerInfo) => {
    setSelectedPeerId(peer.id);
    setConnState('connecting');
    setStatusNote(`Menghubungkan ke ${peer.name}...`);
    const pc = createPeerConnection(peer.id);
    const dc = pc.createDataChannel('ditya-continuity', { ordered: true });
    bindDataChannel(dc);

    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await waitForIceGatheringComplete(pc, 1500);
      await sendP2pSignal({
        room: continuityRoom,
        from: peerIdRef.current,
        to: peer.id,
        kind: 'offer',
        payload: pc.localDescription,
      });
    } catch {
      setConnState('error');
      setStatusNote('Gagal membuat koneksi P2P. Coba ulangi.');
    }
  }, [bindDataChannel, continuityRoom, createPeerConnection]);

  const handleIncomingSignal = useCallback(async (sig: P2pSignalEnvelope) => {
    if (sig.kind === 'hangup') {
      closeConnection(false);
      setStatusNote('Perangkat sebelah menutup sesi Continuity.');
      return;
    }

    if (sig.kind === 'offer' && sig.payload && typeof sig.payload === 'object') {
      setSelectedPeerId(sig.from);
      setConnState('connecting');
      const pc = createPeerConnection(sig.from);
      try {
        await pc.setRemoteDescription(sig.payload as RTCSessionDescriptionInit);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await waitForIceGatheringComplete(pc, 1500);
        await sendP2pSignal({
          room: continuityRoom,
          from: peerIdRef.current,
          to: sig.from,
          kind: 'answer',
          payload: pc.localDescription,
        });
      } catch {
        setConnState('error');
        setStatusNote('Gagal menerima panggilan Continuity.');
      }
      return;
    }

    if (sig.kind === 'answer' && pcRef.current && sig.payload && typeof sig.payload === 'object') {
      try {
        await pcRef.current.setRemoteDescription(sig.payload as RTCSessionDescriptionInit);
      } catch {
        setConnState('error');
      }
    }
  }, [closeConnection, continuityRoom, createPeerConnection]);

  // Initial local telemetry read & live updates on tab/stealth changes.
  useEffect(() => {
    if (!active) return;
    void pushLocalTelemetry();
  }, [active, activeView, isStealth, pushLocalTelemetry]);

  // Periodic battery refresh while Continuity tab is open.
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => {
      void pushLocalTelemetry();
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [active, pushLocalTelemetry]);

  // Signaling room discovery & heartbeat.
  useEffect(() => {
    if (!active) {
      stopLiveCamera();
      closeConnection(true);
      return;
    }

    let cancelled = false;
    const currentPeerId = peerIdRef.current;

    const processSignals = async (signals: P2pSignalEnvelope[]) => {
      if (signals.length === 0) return;
      const ids = signals.map((s) => s.id);
      await ackP2pSignals(continuityRoom, currentPeerId, ids);
      for (const sig of signals) {
        if (cancelled) break;
        await handleIncomingSignal(sig);
      }
    };

    const boot = async () => {
      const res = await announceP2pPeer({
        room: continuityRoom,
        peerId: currentPeerId,
        name: deviceName,
        deviceType: deviceProfile.deviceType,
      });
      if (cancelled || !res) return;
      setPeers(res.peers);
      if (res.peers.length > 0 && !connectedPeerIdRef.current) {
        setStatusNote('Perangkat terdeteksi. Ketuk untuk menghubungkan Continuity.');
      }
      await processSignals(res.signals);
    };
    void boot();

    const pollTimer = window.setInterval(async () => {
      if (cancelled) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const res = await pollP2pRoom(continuityRoom, currentPeerId);
      if (cancelled || !res) return;
      setPeers(res.peers);
      await processSignals(res.signals);
    }, 2500);

    const heartbeatTimer = window.setInterval(() => {
      if (cancelled) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void announceP2pPeer({
        room: continuityRoom,
        peerId: currentPeerId,
        name: deviceName,
        deviceType: deviceProfile.deviceType,
      });
    }, 24_000);

    const onVisibilityChange = () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      void announceP2pPeer({
        room: continuityRoom,
        peerId: currentPeerId,
        name: deviceName,
        deviceType: deviceProfile.deviceType,
      });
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
      stopLiveCamera();
      closeConnection(true);
      void leaveP2pRoom(continuityRoom, currentPeerId);
    };
  }, [active, closeConnection, continuityRoom, deviceName, deviceProfile.deviceType, handleIncomingSignal, stopLiveCamera]);

  // Clean up object URLs on unmount.
  useEffect(() => {
    return () => {
      photosRef.current.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, []);

  const streamCanvasBlob = useCallback(async (canvas: HTMLCanvasElement, mode: ContinuityEnhanceMode) => {
    setSendingPhoto(true);
    try {
      enhanceCapturedImageCanvas(canvas, mode);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', mode === 'document' ? 0.9 : 0.84)
      );
      if (!blob) {
        setStatusNote('Gagal memproses gambar kamera.');
        return;
      }

      const photoId = `img_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const filename = `ditya-${mode === 'document' ? 'scan' : 'cam'}-${Date.now()}.jpg`;
      const url = URL.createObjectURL(blob);
      const localItem: ReceivedPhoto = {
        id: photoId,
        name: filename,
        mime: 'image/jpeg',
        size: blob.size,
        width: canvas.width,
        height: canvas.height,
        enhanced: mode === 'document',
        capturedAt: Date.now(),
        url,
        blob,
        direction: 'sent',
      };
      setPhotos((prev) => [localItem, ...prev].slice(0, 8));

      const dc = dcRef.current;
      if (dc && dc.readyState === 'open') {
        sendControlJson({
          type: 'continuity_photo_meta',
          photoId,
          name: filename,
          mime: 'image/jpeg',
          size: blob.size,
          width: canvas.width,
          height: canvas.height,
          enhanced: mode === 'document',
          capturedAt: localItem.capturedAt,
        });

        const arrayBuf = await blob.arrayBuffer();
        let offset = 0;
        while (offset < arrayBuf.byteLength) {
          const end = Math.min(arrayBuf.byteLength, offset + P2P_CHUNK_SIZE);
          dc.send(arrayBuf.slice(offset, end));
          offset = end;
        }
        sendControlJson({ type: 'continuity_photo_done', photoId });
        onTriggerTaptic?.('success');
        setStatusNote('Foto dikirim instan ke perangkat sebelah (P2P).');
      } else {
        setStatusNote('Foto disimpan lokal. Hubungkan perangkat untuk mengirim otomatis.');
      }
      setIncomingCamRequest(null);
    } finally {
      setSendingPhoto(false);
    }
  }, [onTriggerTaptic, sendControlJson]);

  const handleOpenLiveCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      fileCaptureInputRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setLiveCamOpen(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => undefined);
        }
      }, 60);
    } catch {
      fileCaptureInputRef.current?.click();
    }
  };

  const handleShutterClick = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    stopLiveCamera();
    await streamCanvasBlob(canvas, enhanceMode);
  };

  const handleFileCaptureChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const imgUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Gagal membaca gambar'));
        el.src = imgUrl;
      });
      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      await streamCanvasBlob(canvas, enhanceMode);
    } finally {
      URL.revokeObjectURL(imgUrl);
    }
  };

  const handleRequestRemoteCamera = () => {
    const requestId = `cam_${Date.now().toString(36)}`;
    const sent = sendControlJson({
      type: 'continuity_camera_request',
      requestId,
      enhanceMode,
    });
    if (sent) {
      onTriggerTaptic?.('toggle');
      setStatusNote('Permintaan kamera dikirim. Ambil foto dari perangkat sebelah.');
    } else {
      setStatusNote('Hubungkan perangkat dulu sebelum meminta jepretan jarak jauh.');
    }
  };

  const handleDeckPress = (btn: ContinuityDeckButtonDef) => {
    onTriggerTaptic?.('tap');
    const cmdId = `cmd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const sent = sendControlJson({
      type: 'continuity_cmd',
      cmdId,
      command: btn.command,
    });
    if (sent) {
      setLastAck({ label: `Mengirim: ${btn.label}...`, ok: true });
    } else {
      setLastAck({
        label: 'Belum terhubung. Pilih perangkat untuk kontrol jarak jauh.',
        ok: false,
      });
    }
  };

  const handleCopyPhoto = async (item: ReceivedPhoto) => {
    try {
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        const pngCanvas = document.createElement('canvas');
        const img = new Image();
        img.src = item.url;
        await img.decode();
        pngCanvas.width = img.width;
        pngCanvas.height = img.height;
        pngCanvas.getContext('2d')?.drawImage(img, 0, 0);
        const pngBlob = await new Promise<Blob | null>((res) => pngCanvas.toBlob(res, 'image/png'));
        if (pngBlob) {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
          setCopyToast('Gambar disalin ke clipboard.');
          onTriggerTaptic?.('success');
          window.setTimeout(() => setCopyToast(null), 2000);
          return;
        }
      }
      setCopyToast('Browser ini belum mendukung salin gambar langsung.');
      window.setTimeout(() => setCopyToast(null), 2400);
    } catch {
      setCopyToast('Gagal menyalin gambar.');
      window.setTimeout(() => setCopyToast(null), 2000);
    }
  };

  const localBattery = formatBatteryTelemetry(localTelemetry);
  const remoteBattery = formatBatteryTelemetry(remoteTelemetry);
  const connectedPeer = peers.find((p) => p.id === selectedPeerId) || null;
  const isPaired = connState === 'connected';

  const navButtons = CONTINUITY_DECK_BUTTONS.filter((b) => b.group === 'nav');
  const actionButtons = CONTINUITY_DECK_BUTTONS.filter((b) => b.group === 'action');

  return (
    <div className="cont-panel">
      <div className="cont-status-bar" data-state={connState}>
        <span className="cont-status-dot" aria-hidden="true" />
        <span className="cont-status-text">{statusNote}</span>
        {isPaired ? (
          <button
            type="button"
            className="cont-disconnect-btn"
            onClick={() => closeConnection(true)}
          >
            Putus
          </button>
        ) : null}
      </div>

      {/* 1. Live Battery & Device Telemetry */}
      <div className="cont-telemetry-grid">
        <div className="cont-device-card">
          <div className="cont-device-head">
            <span className="cont-device-tag">Perangkat Ini</span>
            <span className="cont-device-conn">{localTelemetry?.connectionType || 'Online'}</span>
          </div>
          <div className="cont-device-name">{deviceName}</div>
          <div className="cont-bat-row">
            <span className="cont-bat-pct tabular" data-tone={localBattery.tone}>
              {localBattery.label}
            </span>
            <span className="cont-bat-sub">{localBattery.chargingLabel}</span>
          </div>
          {localBattery.pct !== null ? (
            <div className="cont-bat-track" aria-hidden="true">
              <div
                className="cont-bat-fill"
                data-tone={localBattery.tone}
                style={{ width: `${Math.max(4, localBattery.pct)}%` }}
              />
            </div>
          ) : null}
          <div className="cont-meta-pills">
            <span className="cont-mini-pill">Tab: {getContinuityTabLabel(activeView)}</span>
            <span className="cont-mini-pill">{isStealth ? 'Stealth Aktif' : 'Normal'}</span>
          </div>
        </div>

        <div className="cont-device-card" data-paired={isPaired ? 'true' : 'false'}>
          <div className="cont-device-head">
            <span className="cont-device-tag">Perangkat Terhubung</span>
            <span className="cont-device-conn">
              {isPaired ? 'P2P Live' : peers.length > 0 ? `${peers.length} Ditemukan` : 'Offline'}
            </span>
          </div>

          {isPaired && remoteTelemetry ? (
            <>
              <div className="cont-device-name">{remoteTelemetry.deviceName}</div>
              <div className="cont-bat-row">
                <span className="cont-bat-pct tabular" data-tone={remoteBattery.tone}>
                  {remoteBattery.label}
                </span>
                <span className="cont-bat-sub">{remoteBattery.chargingLabel}</span>
              </div>
              {remoteBattery.pct !== null ? (
                <div className="cont-bat-track" aria-hidden="true">
                  <div
                    className="cont-bat-fill"
                    data-tone={remoteBattery.tone}
                    style={{ width: `${Math.max(4, remoteBattery.pct)}%` }}
                  />
                </div>
              ) : null}
              <div className="cont-meta-pills">
                <span className="cont-mini-pill">
                  Tab: {getContinuityTabLabel(remoteTelemetry.activeView)}
                </span>
                <span className="cont-mini-pill">
                  {remoteTelemetry.isStealth ? 'Stealth Aktif' : 'Normal'}
                </span>
              </div>
            </>
          ) : peers.length > 0 ? (
            <div className="cont-peer-list">
              {peers.map((peer) => (
                <button
                  key={peer.id}
                  type="button"
                  className="cont-peer-btn"
                  disabled={connState === 'connecting' && selectedPeerId === peer.id}
                  onClick={() => void connectToPeer(peer)}
                >
                  <span className="cont-peer-name">{peer.name}</span>
                  <span className="cont-peer-action">
                    {connState === 'connecting' && selectedPeerId === peer.id
                      ? 'Menyambung...'
                      : 'Hubungkan'}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="cont-empty-note">
              Buka tab Continuity di iPhone dan Laptop dalam room <strong>{baseRoom}</strong> untuk koneksi langsung P2P.
            </p>
          )}
        </div>
      </div>

      {/* Incoming Remote Camera Request Banner */}
      {incomingCamRequest ? (
        <div className="cont-cam-prompt" role="alert">
          <div>
            <strong>Permintaan Continuity Camera</strong>
            <p>
              Mode: {incomingCamRequest === 'document' ? 'Scan Dokumen' : 'Foto Asli'}
            </p>
          </div>
          <div className="cont-cam-prompt-actions">
            <button type="button" className="dh-btn dh-btn-primary" onClick={() => void handleOpenLiveCamera()}>
              Buka Kamera
            </button>
            <button type="button" className="dh-btn" onClick={() => setIncomingCamRequest(null)}>
              Nanti
            </button>
          </div>
        </div>
      ) : null}

      {/* 2. Continuity Camera Card */}
      <section className="cont-section-card" aria-labelledby="cont-cam-heading">
        <div className="cont-section-head">
          <div>
            <h3 id="cont-cam-heading" className="cont-section-title">Continuity Camera</h3>
            <p className="cont-section-sub">
              Jepret dokumen atau foto di iPhone, langsung tampil di Laptop tanpa upload ke server.
            </p>
          </div>

          <div className="cont-mode-toggle" role="group" aria-label="Pilih mode kamera">
            <button
              type="button"
              className="cont-mode-btn"
              aria-pressed={enhanceMode === 'original'}
              onClick={() => setEnhanceMode('original')}
            >
              Foto Asli
            </button>
            <button
              type="button"
              className="cont-mode-btn"
              aria-pressed={enhanceMode === 'document'}
              onClick={() => setEnhanceMode('document')}
            >
              Scan Dokumen
            </button>
          </div>
        </div>

        <input
          ref={fileCaptureInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={(e) => void handleFileCaptureChange(e)}
        />

        {liveCamOpen ? (
          <div className="cont-live-cam-box">
            <video ref={videoRef} playsInline muted className="cont-live-video" />
            <div className="cont-live-cam-actions">
              <button
                type="button"
                className="dh-btn dh-btn-primary"
                disabled={sendingPhoto}
                onClick={() => void handleShutterClick()}
              >
                {sendingPhoto ? 'Mengirim...' : 'Jepret & Kirim'}
              </button>
              <button type="button" className="dh-btn" onClick={stopLiveCamera}>
                Tutup
              </button>
            </div>
          </div>
        ) : (
          <div className="cont-cam-actions">
            <button
              type="button"
              className="dh-btn dh-btn-primary"
              disabled={sendingPhoto}
              onClick={() => void handleOpenLiveCamera()}
            >
              {sendingPhoto ? 'Memproses...' : 'Buka Kamera & Kirim'}
            </button>
            <button
              type="button"
              className="dh-btn"
              disabled={!isPaired}
              onClick={handleRequestRemoteCamera}
              title={isPaired ? `Minta kamera ${connectedPeer?.name || 'perangkat sebelah'}` : 'Hubungkan perangkat dulu'}
            >
              Minta dari Perangkat Sebelah
            </button>
          </div>
        )}

        {copyToast ? <div className="cont-copy-toast" role="status">{copyToast}</div> : null}

        {photos.length > 0 ? (
          <div className="cont-gallery" data-no-tab-swipe="true">
            {photos.map((item) => (
              <div key={item.id} className="cont-photo-card">
                <button
                  type="button"
                  className="cont-photo-thumb-btn"
                  onClick={() => setPreviewPhoto(item)}
                  aria-label={`Lihat pratinjau ${item.name}`}
                >
                  <img src={item.url} alt={item.name} className="cont-photo-thumb" width="128" height="96" />
                </button>
                <div className="cont-photo-meta">
                  <span>{item.direction === 'sent' ? 'Terkirim' : 'Diterima'}</span>
                  <span className="tabular">{formatFileSize(item.size)}</span>
                </div>
                <div className="cont-photo-btns">
                  <button type="button" className="cont-mini-btn" onClick={() => void handleCopyPhoto(item)}>
                    Salin
                  </button>
                  <a href={item.url} download={item.name} className="cont-mini-btn">
                    Unduh
                  </a>
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {previewPhoto ? (
          <div className="cont-lightbox" role="dialog" aria-label="Pratinjau foto Continuity">
            <img src={previewPhoto.url} alt={previewPhoto.name} className="cont-lightbox-img" />
            <div className="cont-live-cam-actions">
              <button type="button" className="dh-btn dh-btn-primary" onClick={() => void handleCopyPhoto(previewPhoto)}>
                Salin Gambar
              </button>
              <a href={previewPhoto.url} download={previewPhoto.name} className="dh-btn">
                Unduh
              </a>
              <button type="button" className="dh-btn" onClick={() => setPreviewPhoto(null)}>
                Tutup
              </button>
            </div>
          </div>
        ) : null}
      </section>

      {/* 3. Stream Deck / Touch Bar Control Grid */}
      <section className="cont-section-card" aria-labelledby="cont-deck-heading">
        <div className="cont-section-head">
          <div>
            <h3 id="cont-deck-heading" className="cont-section-title">Stream Deck Kontrol Jarak Jauh</h3>
            <p className="cont-section-sub">
              Kendalikan tab, Stealth Mode, dan kunci layar perangkat sebelah dalam 1 ketukan.
            </p>
          </div>
          {lastAck ? (
            <span className="cont-ack-pill" data-ok={lastAck.ok ? 'true' : 'false'} role="status">
              {lastAck.label}
            </span>
          ) : null}
        </div>

        <div className="cont-deck-group-label">Navigasi Tab</div>
        <div className="cont-deck-grid">
          {navButtons.map((btn) => {
            const isRemoteActive =
              isPaired &&
              remoteTelemetry &&
              btn.command.action === 'navigate_tab' &&
              remoteTelemetry.activeView === btn.command.tab;
            return (
              <button
                key={btn.id}
                type="button"
                className="cont-deck-tile"
                data-active={isRemoteActive ? 'true' : 'false'}
                onClick={() => handleDeckPress(btn)}
              >
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  {renderDeckIcon(btn.icon)}
                </svg>
                <span className="cont-deck-label">{btn.label}</span>
              </button>
            );
          })}
        </div>

        <div className="cont-deck-group-label">Aksi Cepat</div>
        <div className="cont-deck-grid">
          {actionButtons.map((btn) => {
            const isRemoteStealth =
              isPaired &&
              remoteTelemetry &&
              btn.command.action === 'toggle_stealth' &&
              remoteTelemetry.isStealth;
            return (
              <button
                key={btn.id}
                type="button"
                className="cont-deck-tile"
                data-active={isRemoteStealth ? 'true' : 'false'}
                data-danger={btn.command.action === 'lock_screen' ? 'true' : 'false'}
                onClick={() => handleDeckPress(btn)}
              >
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  {renderDeckIcon(btn.icon)}
                </svg>
                <span className="cont-deck-label">{btn.label}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
