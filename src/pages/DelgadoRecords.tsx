import { useEffect, useRef, useState } from "react";
import { ArrowLeft, AudioLines, Activity, Disc3, FolderOpen, Globe2, Radio, Usb, Play, Pause, SkipBack, SkipForward, Volume2, ListMusic, Music2, Wifi, RadioTower, Plus, Trash2, Download, CheckCircle2, AlertCircle, HardDrive, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Xr12UsbPlayer from "@/components/Xr12UsbPlayer";
import OscDiagnosticPanel from "@/components/OscDiagnosticPanel";
import { getSharedMixerSession, getUsbPlaybackSnapshot, subscribeUsbPlayback, publishUsbPlayback } from "@/lib/audio-core/shared-session";
import type { ConnectionSnapshot } from "@/lib/audio-core/types";

type WritableFileHandle = { getFile(): Promise<File>; createWritable(): Promise<{ write(data: Blob | ArrayBuffer | Uint8Array): Promise<void>; close(): Promise<void> }> };
type UsbDirectoryHandle = { name: string; getFileHandle(name: string, options?: { create?: boolean }): Promise<WritableFileHandle> };
type DirectoryPickerWindow = Window & { showDirectoryPicker?: (options?: { mode?: "readwrite" }) => Promise<UsbDirectoryHandle> };

type Track = { id: string; name: string; file: File; url: string; xr12File?: File; xr12Url?: string; conversionError?: string; conversionStatus: "converting" | "ready" | "error" };

const XR12_SAMPLE_RATE = 48_000;

async function convertToXr12Wav(file: File): Promise<File> {
  const context = new AudioContext();
  try {
    const decoded = await context.decodeAudioData(await file.arrayBuffer());
    if (!decoded.length || !Number.isFinite(decoded.duration) || decoded.duration <= 0) throw new Error("El archivo no contiene audio válido.");
    const frames = Math.ceil(decoded.duration * XR12_SAMPLE_RATE);
    if (frames * 4 + 44 > 0xffffffff) throw new Error("El audio supera el límite de WAV clásico (4 GB).");
    const offline = new OfflineAudioContext(2, frames, XR12_SAMPLE_RATE);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start(0);
    const rendered = await offline.startRendering();
    const left = rendered.getChannelData(0);
    const right = rendered.getChannelData(1);
    const dataBytes = rendered.length * 4;
    const wav = new ArrayBuffer(44 + dataBytes);
    const view = new DataView(wav);
    const writeAscii = (offset: number, value: string) => { for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i)); };
    writeAscii(0, "RIFF"); view.setUint32(4, 36 + dataBytes, true); writeAscii(8, "WAVE"); writeAscii(12, "fmt ");
    view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 2, true);
    view.setUint32(24, XR12_SAMPLE_RATE, true); view.setUint32(28, XR12_SAMPLE_RATE * 4, true);
    view.setUint16(32, 4, true); view.setUint16(34, 16, true); writeAscii(36, "data"); view.setUint32(40, dataBytes, true);
    let offset = 44;
    for (let i = 0; i < rendered.length; i++) {
      const l = Math.max(-1, Math.min(1, left[i])); const r = Math.max(-1, Math.min(1, right[i]));
      view.setInt16(offset, l < 0 ? l * 32768 : l * 32767, true);
      view.setInt16(offset + 2, r < 0 ? r * 32768 : r * 32767, true); offset += 4;
    }
    const baseName = file.name.replace(/\.[^.]+$/, "") || file.name;
    return new File([wav], `${baseName}_XR12.wav`, { type: "audio/wav", lastModified: Date.now() });
  } finally { await context.close().catch(() => undefined); }
}

const sourceCards = [
  { id: "pc", label: "MI PC", detail: "Biblioteca local", icon: FolderOpen },
  { id: "internet", label: "INTERNET", detail: "Streams & radios", icon: Globe2 },
  { id: "radio", label: "RADIO", detail: "Emisoras online", icon: RadioTower },
  { id: "usb", label: "USB XR12", detail: "Memoria en consola", icon: Usb },
] as const;

export default function DelgadoRecords() {
  const navigate = useNavigate();
  const xr12Session = getSharedMixerSession();
  const [xr12Connection, setXr12Connection] = useState<ConnectionSnapshot>(() => xr12Session.connection);
  useEffect(() => xr12Session.onConnection(setXr12Connection), [xr12Session]);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [source, setSource] = useState<string>(() => { try { return window.localStorage.getItem("audeando.records.source") || "pc"; } catch { return "pc"; } });
  const [tracks, setTracks] = useState<Track[]>([]);
  const [conversionProgress, setConversionProgress] = useState<{ total: number; done: number } | null>(null);
  const [usbDirectory, setUsbDirectory] = useState<UsbDirectoryHandle | null>(null);
  const [usbWriteProgress, setUsbWriteProgress] = useState<{ total: number; done: number; name: string } | null>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(() => source === "usb" && getUsbPlaybackSnapshot().state === 2);
  const [usbFile, setUsbFile] = useState(() => getUsbPlaybackSnapshot().file);
  const [volume, setVolume] = useState(() => { try { return Number(window.localStorage.getItem("audeando.records.volume") ?? 72); } catch { return 72; } });
  const [streamUrl, setStreamUrl] = useState("");
  const [streamName, setStreamName] = useState("Stream online");
  const [activeStream, setActiveStream] = useState<{url:string; name:string} | null>(null);
  const [notice, setNotice] = useState("Selecciona una fuente para comenzar");
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const current = tracks[index];

  useEffect(() => { if (audioRef.current) audioRef.current.volume = volume / 100; }, [volume]);
  useEffect(() => {
    try { window.localStorage.setItem("audeando.records.source", source); } catch { /* storage may be unavailable */ }
  }, [source]);
  useEffect(() => {
    try { window.localStorage.setItem("audeando.records.volume", String(volume)); } catch { /* storage may be unavailable */ }
  }, [volume]);
  useEffect(() => {
    if (source === "usb") {
      const snapshot = getUsbPlaybackSnapshot();
      setPlaying(snapshot.state === 2);
      setElapsed(snapshot.elapsed);
      setUsbFile(snapshot.file);
    } else {
      setPlaying(false);
      setElapsed(0);
    }
  }, [source, index, activeStream]);
  useEffect(() => subscribeUsbPlayback(snapshot => {
    if (source === "usb") {
      setPlaying(snapshot.state === 2);
      setElapsed(snapshot.elapsed);
      setUsbFile(snapshot.file);
    }
  }), [source]);
  const play = async () => {
    if (source === "usb") {
      if (xr12Connection.state !== "connected") { setNotice("XR12 desconectada · Conecta desde Control Digital."); return; }
      const usbSnapshot = getUsbPlaybackSnapshot();
      if (usbSnapshot.selectedIndex === null) { setNotice("Selecciona una pista USB desde Biblioteca antes de reproducir."); return; }
      try {
        // X AIR Edit's verified Play command is the transport state 2.
        // Do not send the unverified recselect action here: it interfered with playback in testing.
        await xr12Session.sendOsc({ address: "/-stat/tape/state", args: [2] });
        publishUsbPlayback({ selectedIndex: usbSnapshot.selectedIndex });
        setNotice(`XR12 conectada · Play enviado para la pista USB seleccionada.`);
        window.setTimeout(() => {
          void Promise.all([
            xr12Session.sendOsc({ address: "/-stat/tape/state", args: [] }),
            xr12Session.sendOsc({ address: "/-stat/tape/file", args: [] }),
            xr12Session.sendOsc({ address: "/-stat/tape/etime", args: [] }),
            xr12Session.sendOsc({ address: "/-stat/tape/rtime", args: [] }),
          ]).catch(() => undefined);
        }, 500);
      }
      catch { setNotice("XR12 conectada, pero no se pudo enviar el comando USB."); }
      return;
    }
    const audio = audioRef.current;
    if (!audio) return;
    try { await audio.play(); setPlaying(true); setNotice("Reproduciendo"); } catch { setNotice("No se pudo reproducir esta fuente. Comprueba el formato o la URL."); }
  };
  const pause = () => { if (source === "usb" && xr12Connection.state === "connected") { void xr12Session.sendOsc({ address: "/-stat/tape/state", args: [1] }).catch(() => setNotice("No se pudo pausar el USB XR12.")); } audioRef.current?.pause(); setPlaying(false); };
  const addFiles = async (files: FileList | null) => {
    if (!files || conversionProgress) return;
    const supportedExtensions = /\.(wav|wave|mp3|mp2|aac|m4a|flac|ogg|oga|opus|webm|aiff|aif)$/i;
    const audioFiles = Array.from(files).filter(file => file.type.startsWith("audio/") || supportedExtensions.test(file.name));
    if (!audioFiles.length) { setNotice("No se detectaron archivos de audio compatibles."); return; }
    const pending = audioFiles.map(file => ({ id: crypto.randomUUID(), name: file.name, file, url: URL.createObjectURL(file), conversionStatus: "converting" as const }));
    setTracks(prev => [...prev, ...pending]); setSource("pc"); setConversionProgress({ total: pending.length, done: 0 });
    setNotice("Conversión XR12 iniciada · 48 kHz · estéreo · PCM 16-bit WAV.");
    let done = 0;
    const added = await Promise.all(pending.map(async track => {
      const result: Track = { ...track };
      try { result.xr12File = await convertToXr12Wav(track.file); result.xr12Url = URL.createObjectURL(result.xr12File); result.conversionStatus = "ready"; }
      catch (error) { result.conversionError = error instanceof Error ? error.message : "No se pudo convertir el audio"; result.conversionStatus = "error"; }
      done += 1; setConversionProgress({ total: pending.length, done });
      setTracks(prev => prev.map(item => item.id === result.id ? result : item)); return result;
    }));
    setConversionProgress(null);
    const ready = added.filter(track => track.conversionStatus === "ready").length; const failed = added.length - ready;
    setNotice(`Conversión terminada · ${ready}/${added.length} lista(s) para XR12${failed ? ` · ${failed} con error` : ""}`);
    if (!tracks.length && added.length) setIndex(0);
  };
  const chooseUsbFolder = async () => {
    const picker = (window as DirectoryPickerWindow).showDirectoryPicker;
    if (!picker) { setNotice("Tu navegador no permite escritura directa en carpetas. Usa Chrome o Edge en PC."); return; }
    try {
      const directory = await picker({ mode: "readwrite" });
      setUsbDirectory(directory);
      setNotice(`Carpeta seleccionada: ${directory.name}. Confirma que corresponde a tu memoria USB.`);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setNotice("No se pudo acceder a la carpeta. Revisa los permisos del navegador.");
    }
  };
  const writeConvertedToUsb = async (selectedTracks?: Track[]) => {
    if (!usbDirectory) { setNotice("Primero selecciona la carpeta de tu memoria USB."); return; }
    const ready = (selectedTracks || tracks).filter(track => track.xr12File && track.conversionStatus === "ready");
    if (!ready.length) { setNotice("No hay WAV convertidos listos para copiar."); return; }
    setUsbWriteProgress({ total: ready.length, done: 0, name: ready[0].xr12File.name });
    let done = 0;
    for (const track of ready) {
      const file = track.xr12File!;
      try {
        const safeName = file.name.replace(/[\\/:*?"<>|]/g, "_");
        const fileHandle = await usbDirectory.getFileHandle(safeName, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(file);
        await writable.close();
        const saved = await fileHandle.getFile();
        if (saved.size !== file.size) throw new Error("La verificación del tamaño no coincide.");
      } catch (error) {
        setUsbWriteProgress(null);
        setNotice(`Error al copiar ${file.name}: ${error instanceof Error ? error.message : "No se pudo escribir"}`);
        return;
      }
      done += 1;
      setUsbWriteProgress({ total: ready.length, done, name: file.name });
    }
    setUsbWriteProgress(null);
    setNotice(`Transferencia verificada · ${done} WAV guardado(s) en ${usbDirectory.name}`);
  };
  const removeTrack = (id: string) => {
    setTracks(prev => { const track = prev.find(item => item.id === id); if (track) { URL.revokeObjectURL(track.url); if (track.xr12Url) URL.revokeObjectURL(track.xr12Url); } return prev.filter(item => item.id !== id); });
    setIndex(0); pause();
  };
  const loadStream = () => {
    if (!streamUrl.trim()) return;
    setActiveStream({ url: streamUrl.trim(), name: streamName.trim() || "Stream online" });
    setSource(streamUrl.trim().includes("radio") ? "radio" : "internet");
    setNotice("Fuente online cargada. Pulsa reproducir.");
  };
  const next = () => { if (tracks.length) setIndex(i => (i + 1) % tracks.length); };
  const previous = () => { if (tracks.length) setIndex(i => (i - 1 + tracks.length) % tracks.length); };
  const mediaUrl = source === "pc" ? current?.url : source === "internet" || source === "radio" ? activeStream?.url : undefined;
  const usbTrackName = usbFile.split(/[\\/]/).pop()?.trim();
  const mediaName = source === "pc" ? current?.name : source === "usb" ? (usbTrackName || "USB XR12") : activeStream?.name || "Sin fuente online";
  const format = (n: number) => { const m = Math.floor(n / 60); return m + ":" + String(Math.floor(n % 60)).padStart(2,"0"); };

  return <main className="min-h-[100dvh] bg-[#f5f5f7] text-[#1d1d1f] overflow-x-hidden">
    <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_50%_0%,rgba(201,157,75,0.10),transparent_55%)]"/>
    <header className="relative flex items-center justify-between px-3 sm:px-5 md:px-10 py-4 sm:py-5 border-b border-[#d2d2d7] gap-2">
      <button onClick={() => navigate("/browse")} className="flex items-center gap-2 text-[#6e6e73] hover:text-[#1d1d1f] text-sm"><ArrowLeft size={17}/> Volver a AUDEANDO</button>
      <div className="hidden sm:flex items-center rounded-full border border-[#d2d2d7] bg-white p-0.5"><button onClick={() => navigate("/browse")} className="rounded-full px-3 py-1.5 text-[10px] text-[#6e6e73] hover:bg-[#f5f5f7] transition"><AudioLines size={12} className="inline mr-1.5"/>AUDEANDO</button><button className="rounded-full px-3 py-1.5 text-[10px] font-medium bg-[#f5f5f7] text-[#1d1d1f]">DELGADO RECORDS</button></div><button onClick={() => navigate("/browse")} className="sm:hidden p-2 rounded-lg text-[#6e6e73] hover:bg-[#f5f5f7]" aria-label="Abrir AUDEANDO"><AudioLines size={16}/></button><div className="text-center min-w-0"><div className="text-[11px] tracking-[0.36em] font-semibold text-[#d4b16b]">DELGADO RECORDS</div><div className="text-[9px] tracking-[0.25em] text-[#86868b] mt-1">AUDIO CONTROL STATION</div></div>
      <button onClick={() => setDiagnosticsOpen(true)} className="flex items-center gap-2 rounded-full border border-[#b99a55]/30 bg-[#b99a55]/[0.06] px-3 py-2 text-[10px] tracking-wider text-[#9b7837] hover:bg-[#b99a55]/[0.12] transition" title="Abrir diagnóstico OSC XR12"><Activity size={14}/><span className="hidden sm:inline">DIAGNÓSTICO OSC</span><span className="sm:hidden">OSC</span><span className={`w-2 h-2 rounded-full ${xr12Connection.state==="connected"?"bg-emerald-400":"bg-rose-400"}`}/></button>
    </header>
    <div className="relative max-w-7xl mx-auto px-4 md:px-8 py-7">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-7">
        <div><p className="text-[#9b7837] text-xs tracking-[0.25em] mb-2">MULTI-SOURCE MUSIC PLAYER</p><h1 className="text-3xl md:text-5xl font-light tracking-tight">Tu música. <span className="text-[#86868b]">Un solo control.</span></h1><p className="text-[#6e6e73] mt-3 max-w-xl text-sm">Biblioteca local, streaming y reproducción USB de consola, reunidos en una estación de audio.</p></div>
        <div className="flex gap-2"><button onClick={() => document.getElementById("music-files")?.click()} className="rounded-full border border-[#b99a55]/40 bg-[#b99a55]/10 text-[#9b7837] px-4 py-3 text-sm hover:bg-[#b99a55]/15"><Plus size={16} className="inline mr-2"/>Añadir música</button><input id="music-files" type="file" accept="audio/*" multiple className="hidden" onChange={e=>addFiles(e.target.files)}/></div>
      </div>
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-7">
        {sourceCards.map(card => { const Icon=card.icon; const selected=source===card.id; return <button key={card.id} onClick={()=>{setSource(card.id);setNotice(card.id==="usb"?(xr12Connection.state==="connected"?"XR12 conectada · Comprueba la memoria USB desde Biblioteca.":"XR12 desconectada · Conecta desde Control Digital."):"Fuente seleccionada: "+card.label);}} className={`rounded-[22px] p-4 md:p-5 text-left border transition-all ${selected?"border-[#b99a55]/60 bg-[#b99a55]/[0.09] shadow-[0_4px_24px_rgba(0,0,0,0.04)]":"border-[#d2d2d7] bg-white hover:bg-[#f0f0f2]"}`}>
          <div className="flex justify-between items-start"><Icon className={selected?"text-[#a9823e]":"text-[#6e6e73]"} size={21}/></div><div className="font-medium tracking-widest text-sm mt-4">{card.label}</div><div className="text-xs text-[#86868b] mt-1">{card.detail}</div>
        </button>})}
      </section>
      <div className="grid lg:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)] gap-5">
        <section className="rounded-[28px] border border-[#d2d2d7] bg-white/85 backdrop-blur-xl p-5 md:p-7 shadow-[0_8px_32px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between text-[10px] tracking-[0.2em] text-[#86868b]"><span>NOW PLAYING</span><span className="flex items-center gap-2"><Wifi size={13}/> SOURCE · {source.toUpperCase()}</span></div>
          <div className="flex flex-col md:flex-row items-center gap-7 py-7">
            <div className="relative w-56 h-56 md:w-64 md:h-64 shrink-0 rounded-full bg-gradient-to-br from-[#282b2d] via-[#08090a] to-[#24282a] border border-[#d2d2d7] shadow-[0_18px_65px_rgba(0,0,0,.65)] flex items-center justify-center">
              <div className={`absolute inset-3 rounded-full border border-black/[0.07] ${playing?"animate-[spin_5s_linear_infinite] motion-reduce:animate-none":""}`}><div className="absolute inset-4 rounded-full border border-black/[0.05]"/><div className="absolute inset-8 rounded-full border border-black/[0.05]"/><div className="absolute inset-12 rounded-full border border-black/[0.05]"/></div>
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-[#d6b36d] via-[#a27a37] to-[#65471e] border border-[#f3d48b]/40 shadow-[0_0_35px_rgba(194,149,66,.25)] flex items-center justify-center z-10"><Disc3 size={42} className="text-[#16130d]"/></div>
              <div className="absolute bottom-5 text-[8px] tracking-[0.35em] text-[#a1a1a6]">DELGADO · RECORDS</div>
            </div>
            <div className="min-w-0 flex-1 text-center md:text-left"><div className="text-xs tracking-[0.2em] text-[#9b7837] mb-3">{source==="usb"?"XR12 USB PLAYER":source==="pc"?"LOCAL LIBRARY":source==="radio"?"ONLINE RADIO":"INTERNET AUDIO"}</div><h2 className="text-2xl md:text-3xl font-light truncate">{mediaName || "Selecciona música"}</h2><p className="text-sm text-[#6e6e73] mt-2">{source==="pc"&&current?current.file.name:source==="usb"&&usbTrackName?`DELGADO RECORDS · ${usbTrackName}`:"DELGADO RECORDS · Audio source"}</p><div className="mt-6 flex items-center justify-center md:justify-start gap-3"><button onClick={previous} disabled={!tracks.length||source!=="pc"} className="p-3 text-[#6e6e73] hover:text-[#1d1d1f] disabled:opacity-20"><SkipBack/></button><button onClick={playing?pause:play} className="w-14 h-14 rounded-full bg-[#b99a55] text-white shadow-[0_0_28px_rgba(210,174,102,.22)] flex items-center justify-center hover:scale-105 transition"><span>{playing?<Pause size={23}/>:<Play size={23} fill="currentColor"/>}</span></button><button onClick={next} disabled={!tracks.length||source!=="pc"} className="p-3 text-[#6e6e73] hover:text-[#1d1d1f] disabled:opacity-20"><SkipForward/></button></div>
            <div className="mt-6 flex items-center gap-3"><Volume2 size={16} className="text-[#6e6e73]"/><input type="range" min="0" max="100" value={volume} onChange={e=>setVolume(Number(e.target.value))} className="w-full accent-[#b99a55]"/><span className="text-xs text-[#6e6e73] w-8">{volume}%</span></div>
          </div>
          </div>
          <div className="flex items-center gap-3 mt-2"><span className="text-xs text-[#86868b] tabular-nums">{format(elapsed)}</span><div className="h-1 flex-1 bg-[#e5e5ea] rounded-full overflow-hidden"><div className="h-full bg-[#b99a55] transition-all" style={{width: "0%"}}/></div><span className="text-xs text-[#86868b]">--:--</span></div>
          <audio ref={audioRef} src={mediaUrl} onTimeUpdate={e=>setElapsed(e.currentTarget.currentTime)} onEnded={()=>{if(source==="pc")next();else setPlaying(false);}} onPause={()=>setPlaying(false)} onPlay={()=>setPlaying(true)} />
        <p className="text-xs text-[#86868b] mt-4">{source==="usb" ? (xr12Connection.state==="connected" ? "XR12 conectada · "+notice.replace(/^XR12 (desconectada|conectada) · /,"") : "XR12 desconectada · Conecta desde Control Digital.") : notice}</p>
      </section>
      <section className="rounded-[28px] border border-[#d2d2d7] bg-white/85 backdrop-blur-xl p-5 md:p-6 shadow-[0_8px_32px_rgba(0,0,0,0.04)]">
        <div className="flex items-center justify-between mb-5"><div><p className="text-[10px] tracking-[0.2em] text-[#86868b]">SOURCE SETUP</p><h3 className="text-lg font-light mt-1">Biblioteca & streaming</h3></div><ListMusic className="text-[#9b7837]" size={19}/></div>
        {(source==="internet"||source==="radio")&&<div className="space-y-3 mb-5"><label className="block text-xs text-[#6e6e73]">Nombre de la fuente<input value={streamName} onChange={e=>setStreamName(e.target.value)} placeholder="Radio / stream" className="mt-1 w-full rounded-lg bg-[#f5f5f7] border border-[#d2d2d7] px-3 py-2.5 text-sm text-[#1d1d1f] outline-none focus:border-[#b99a55]/60"/></label><label className="block text-xs text-[#6e6e73]">URL directa de audio<input value={streamUrl} onChange={e=>setStreamUrl(e.target.value)} placeholder="https://.../stream.mp3" className="mt-1 w-full rounded-lg bg-[#f5f5f7] border border-[#d2d2d7] px-3 py-2.5 text-sm text-[#1d1d1f] outline-none focus:border-[#b99a55]/60"/></label><button onClick={loadStream} className="w-full rounded-lg bg-[#f5f5f7] border border-[#d2d2d7] py-2.5 text-sm hover:bg-[#e8e8ed]">Cargar stream</button><p className="text-[10px] text-[#86868b]">Se requiere una URL de audio directa compatible con el navegador; algunos streams pueden bloquear reproducción por CORS.</p></div>}
        {source==="usb"&&<Xr12UsbPlayer session={xr12Session} />}
        {conversionProgress && <div className="mb-4 rounded-xl border border-[#b99a55]/25 bg-[#b99a55]/[0.06] p-3"><div className="flex items-center justify-between text-xs"><span className="font-medium text-[#9b7837]">Preparando audio para XR12…</span><span className="tabular-nums">{conversionProgress.done}/{conversionProgress.total}</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#e5e5ea]"><div className="h-full rounded-full bg-[#b99a55] transition-all" style={{width: `${conversionProgress.done / conversionProgress.total * 100}%`}}/></div><p className="mt-2 text-[10px] text-[#6e6e73]">48 kHz · Estéreo · PCM 16-bit · WAV</p></div>}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-[#6e6e73]">{tracks.length} pistas locales</span><div className="flex flex-wrap gap-2"><button onClick={()=>void chooseUsbFolder()} className="rounded-lg border border-[#d2d2d7] bg-[#f5f5f7] px-2.5 py-1.5 text-xs text-[#6e6e73] hover:bg-[#e8e8ed]"><HardDrive size={13} className="inline mr-1.5"/>{usbDirectory ? usbDirectory.name : "Elegir USB / carpeta"}</button><button disabled={!usbDirectory||!!usbWriteProgress} onClick={()=>void writeConvertedToUsb()} className="rounded-lg border border-[#b99a55]/35 bg-[#b99a55]/10 px-2.5 py-1.5 text-xs text-[#9b7837] disabled:opacity-40 hover:bg-[#b99a55]/15"><ShieldCheck size={13} className="inline mr-1.5"/>Copiar WAV listos</button><button onClick={()=>document.getElementById("music-files")?.click()} className="text-xs text-[#9b7837] hover:text-[#1d1d1f]"><FolderOpen size={14} className="inline mr-1"/>Agregar</button></div></div>
        {usbWriteProgress && (
          <div className="mb-3 rounded-xl border border-emerald-600/20 bg-emerald-600/[0.04] p-3">
            <div className="flex justify-between text-xs">
              <span className="text-emerald-700">Copiando y verificando · {usbWriteProgress.name}</span>
              <span>{usbWriteProgress.done}/{usbWriteProgress.total}</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#e5e5ea]">
              <div className="h-full bg-emerald-600 transition-all" style={{ width: `${usbWriteProgress.done / usbWriteProgress.total * 100}%` }} />
            </div>
            <p className="mt-1 text-[10px] text-[#6e6e73]">No retires la memoria durante la copia.</p>
          </div>
        )}
        {usbDirectory && (
          <p className="mb-2 text-[10px] text-[#6e6e73]">
            Destino seleccionado: <span className="font-medium">{usbDirectory.name}</span> · Confirma que sea la USB.
          </p>
        )}
        <div className="max-h-[300px] overflow-auto space-y-1">
          {tracks.length===0?<div className="rounded-xl border border-dashed border-[#d2d2d7] p-7 text-center"><Music2 className="mx-auto text-[#a1a1a6] mb-2" size={25}/><p className="text-sm text-[#6e6e73]">Tu biblioteca está vacía</p><p className="text-xs text-[#a1a1a6] mt-1">Agrega audio desde tu PC para probar el reproductor.</p></div>:tracks.map((track,i)=><div key={track.id} className={`flex items-center gap-2 rounded-lg px-3 py-2.5 ${index===i&&source==="pc"?"bg-[#b99a55]/10 border border-[#b99a55]/20":"hover:bg-white/[0.04]"}`}><button onClick={()=>{setIndex(i);setSource("pc");}} className="flex-1 min-w-0 text-left"><span className="block text-sm truncate">{track.name}</span><span className="flex items-center gap-1 text-[10px] mt-1">{track.conversionStatus==="ready"?<><CheckCircle2 size={12} className="text-emerald-600"/><span className="text-emerald-700">LISTO · WAV XR12 · 48 kHz · Stereo · PCM 16-bit</span></>:track.conversionStatus==="converting"?<><Activity size={12} className="text-[#b99a55] animate-pulse"/><span className="text-[#9b7837]">Convirtiendo audio…</span></>:<><AlertCircle size={12} className="text-amber-600"/><span className="text-amber-700 truncate">{track.conversionError||"Conversión no disponible"}</span></>}</span></button>{track.xr12Url&&<a href={track.xr12Url} download={track.xr12File?.name} aria-label="Descargar WAV compatible XR12" title="Descargar WAV preparado para XR12" className="text-[#9b7837] hover:text-[#1d1d1f] p-1"><Download size={15}/></a>}<button onClick={()=>removeTrack(track.id)} aria-label="Eliminar pista" className="text-[#a1a1a6] hover:text-red-500 p-1"><Trash2 size={14}/></button></div>)}
        </div>
      </section>
      </div>
      <footer className="text-center text-[10px] text-[#a1a1a6] tracking-[0.22em] mt-8">DELGADO RECORDS · AUDEANDO AUDIO SYSTEM</footer>
      <OscDiagnosticPanel open={diagnosticsOpen} onClose={() => setDiagnosticsOpen(false)} onOpenConnection={() => { setDiagnosticsOpen(false); navigate("/browse"); }} session={xr12Session} connection={xr12Connection} />
    </div>
  </main>;
}
