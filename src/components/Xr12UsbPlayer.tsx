import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Usb, RefreshCw, Folder, Music2, Play, Pause, Square, SkipBack, SkipForward, ChevronLeft, AlertCircle, Radio, ExternalLink } from "lucide-react";
import { useNavigate } from "react-router-dom";

import type { OscMessage, ConnectionSnapshot, OscDiagnosticEntry } from "@/lib/audio-core/types";
import type { AudioDeviceSession } from "@/lib/audio-core/session";
import { publishUsbPlayback, getUsbPlaybackSnapshot } from "@/lib/audio-core/shared-session";

type UsbEntry = { index: number; name: string; folder: boolean };

const normalizeTrackName = (name: string) => name.split(/[\\/]/).pop()?.trim().normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").replace(/~/g, "n").toLowerCase() ?? "";
const statusLabels = ["Detenido", "Pausa", "Reproduciendo", "Pausa grabación", "Grabando", "Avance", "Rebobinando"];

export default function Xr12UsbPlayer({ session }: { session: AudioDeviceSession }) {
  const navigate = useNavigate();
  const [connection, setConnection] = useState<ConnectionSnapshot>(() => session.connection);
  const [mounted, setMounted] = useState<boolean | null>(null);
  const [entries, setEntries] = useState<UsbEntry[]>([]);
  const [path, setPath] = useState("");
  const [count, setCount] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(() => getUsbPlaybackSnapshot().selectedIndex);
  const [tapeState, setTapeState] = useState<number | null>(() => getUsbPlaybackSnapshot().state);
  const [tapeFile, setTapeFile] = useState(() => getUsbPlaybackSnapshot().file);
  const [elapsed, setElapsed] = useState(() => getUsbPlaybackSnapshot().elapsed);
  const [duration, setDuration] = useState(0);
  const [usbLevel, setUsbLevel] = useState(72);
  const [usbMuted, setUsbMuted] = useState(false);
  const [usbBalance, setUsbBalance] = useState(50);
  const [error, setError] = useState("");
  const [commandStatus, setCommandStatus] = useState("Listo · esperando comando USB");
  const [selectingIndex, setSelectingIndex] = useState<number | null>(null);
  const pendingSelectionRef = useRef<{ index: number; name: string } | null>(null);
  const [diagnostics, setDiagnostics] = useState<OscDiagnosticEntry[]>([]);
  const [captureOsc, setCaptureOsc] = useState(false);
  const captureOscRef = useRef(false);
  const [oscFilter, setOscFilter] = useState("");
  const [oscDirection, setOscDirection] = useState<"all" | "tx" | "rx">("all");
  const listingKeyRef = useRef("");
  const currentPathRef = useRef("");
  const forceListingRef = useRef(false);
  const connected = connection.state === "connected";

  const send = useCallback(async (address: string, args: (string | number)[] = []) => {
    await session.sendOsc({ address, args });
  }, [session]);

  const refresh = useCallback((forceListing = false) => {
    if (!session.connection.state || session.connection.state !== "connected") return;
    setError("");
    if (forceListing) forceListingRef.current = true;
    void Promise.all([
      send("/-stat/usbmounted"),
      send("/-stat/usb/path"),
      send("/-stat/usb/count"),
      send("/-stat/tape/state"),
      send("/-stat/tape/file"),
      send("/-stat/tape/etime"),
      send("/-stat/tape/rtime"),
      send("/rtn/aux/mix/fader"),
      send("/rtn/aux/mix/on"),
      send("/rtn/aux/mix/pan"),
    ]).catch(e => setError(e instanceof Error ? e.message : "No se pudo consultar la XR12."));
  }, [session, send]);

  const loadEntries = useCallback((total: number) => {
    const key = `${currentPathRef.current}|${total}`;
    if (!forceListingRef.current && listingKeyRef.current === key) return;
    forceListingRef.current = false;
    listingKeyRef.current = key;
    setEntries([]);
    if (total <= 0) return;
    const n = Math.min(total, 200);
    for (let i = 1; i <= n; i++) {
      const suffix = String(i).padStart(3, "0");
      void send(`/-stat/usb/${suffix}/name`).catch(() => undefined);
      void send(`/-stat/usb/${suffix}/type`).catch(() => undefined);
    }
  }, [send]);

  const handleOsc = useCallback((message: OscMessage) => {
    const value = message.args[0];
    if (message.address === "/-stat/usbmounted") setMounted(Number(value) === 1);
    else if (message.address === "/-stat/usb/path") {
      const nextPath = String(value ?? "");
      if (nextPath !== currentPathRef.current) {
        currentPathRef.current = nextPath;
        listingKeyRef.current = "";
      }
      setPath(nextPath);
    }
    else if (message.address === "/-stat/usb/count") {
      const total = Number(value);
      setCount(total);
      loadEntries(total);
    } else if (/^\/-stat\/usb\/\d{3}\/name$/.test(message.address)) {
      const index = Number(message.address.match(/\/(\d{3})\/name$/)?.[1] ?? 0);
      setEntries(prev => {
        const existing = prev.find(entry => entry.index === index);
        return [...prev.filter(entry => entry.index !== index), { index, name: String(value ?? ""), folder: existing?.folder ?? false }].sort((a,b)=>a.index-b.index);
      });
    } else if (/^\/-stat\/usb\/\d{3}\/type$/.test(message.address)) {
      const index = Number(message.address.match(/\/(\d{3})\/type$/)?.[1] ?? 0);
      setEntries(prev => {
        const existing = prev.find(entry => entry.index === index);
        return [...prev.filter(entry => entry.index !== index), { index, name: existing?.name ?? "", folder: Number(value) === 1 }].sort((a,b)=>a.index-b.index);
      });
    } else if (message.address === "/-stat/tape/state") {
      const nextState = Number(value);
      setTapeState(nextState);
      publishUsbPlayback({ state: nextState });
      setCommandStatus(`Respuesta XR12 · estado ${statusLabels[nextState] || nextState}`);
    } else if (message.address === "/-stat/tape/file") {
      const nextFile = String(value ?? "");
      setTapeFile(nextFile);
      publishUsbPlayback({ file: nextFile });
      const reportedName = normalizeTrackName(nextFile);
      const matchingEntry = entries.find(entry => !entry.folder && normalizeTrackName(entry.name) === reportedName);
      const pending = pendingSelectionRef.current;
      if (matchingEntry && !pending) {
        setSelected(matchingEntry.index);
        publishUsbPlayback({ selectedIndex: matchingEntry.index, file: nextFile });
      }
      if (pending && nextFile) {
        const requestedName = normalizeTrackName(pending.name);
        if (reportedName === requestedName) {
          setSelected(pending.index);
          publishUsbPlayback({ selectedIndex: pending.index, file: nextFile });
          setCommandStatus(`Pista confirmada por XR12 · ${pending.name}`);
          pendingSelectionRef.current = null;
        } else {
          setCommandStatus(`Esperando confirmación de ${pending.name} · XR12 informa ${nextFile}`);
        }
      } else if (nextFile) setCommandStatus(`XR12 informa pista: ${nextFile}`);
    } else if (message.address === "/-stat/tape/etime") {
      const nextElapsed = Number(value);
      setElapsed(nextElapsed);
      publishUsbPlayback({ elapsed: nextElapsed });
    } else if (message.address === "/-stat/tape/rtime") {
      const nextDuration = Number(value);
      if (Number.isFinite(nextDuration) && nextDuration >= 0) setDuration(nextDuration);
    }
    else if (message.address === "/rtn/aux/mix/fader") setUsbLevel(Math.round(Number(value) * 100));
    else if (message.address === "/rtn/aux/mix/on") setUsbMuted(Number(value) === 0);
    else if (message.address === "/rtn/aux/mix/pan") setUsbBalance(Math.round(Number(value) * 100));
  }, [loadEntries, entries]);

  // Reconcile delayed USB directory responses with the file already reported by the XR12.
  useEffect(() => {
    if (!tapeFile || pendingSelectionRef.current) return;
    const reportedName = normalizeTrackName(tapeFile);
    const matchingEntry = entries.find(entry => !entry.folder && normalizeTrackName(entry.name) === reportedName);
    if (matchingEntry && matchingEntry.index !== selected) {
      setSelected(matchingEntry.index);
      publishUsbPlayback({ selectedIndex: matchingEntry.index, file: tapeFile });
    }
  }, [entries, tapeFile, selected]);

  useEffect(() => {
    setConnection(session.connection);
    const offConnection = session.onConnection(setConnection);
    const offOsc = session.onOsc(handleOsc);
    const offDiagnostic = session.onDiagnostic(entry => {
      if (!captureOscRef.current) return;
      setDiagnostics(prev => [entry, ...prev].slice(0, 1200));
    });
    return () => { offConnection(); offOsc(); offDiagnostic(); };
  }, [session, handleOsc]);

  useEffect(() => {
    if (!connected) return;
    refresh();
    const interval = window.setInterval(refresh, 8000);
    return () => window.clearInterval(interval);
  }, [connected, refresh]);

  const openEntry = async (entry: UsbEntry) => {
    setError("");
    try {
      if (entry.folder) {
        const nextPath = path ? `${path.replace(/\/$/, "")}/${entry.name}` : entry.name;
        await send("/-stat/usb/path", [nextPath]);
        await send("/-stat/usb/count");
        setCommandStatus("Solicitud de carpeta enviada · esperando respuesta OSC");
      } else {
        // The packet capture proves X AIR Edit selects tracks by writing the file path
        // to /-stat/tape/file (not by /-action/recselect with an index).
        pendingSelectionRef.current = { index: entry.index, name: entry.name };
        setSelectingIndex(entry.index);
        const normalizedPath = path.replace(/^\\/+|\\/+$/g, "");
        const requestedFile = `/${normalizedPath ? `${normalizedPath}/` : ""}${entry.name}`;
        setCommandStatus(`Deteniendo reproducción antes de seleccionar · ${entry.name}`);
        await send("/-stat/tape/state", [0]);
        await new Promise(resolve => window.setTimeout(resolve, 300));
        setCommandStatus(`Solicitando archivo USB · ${entry.name}`);
        await send("/-stat/tape/file", [requestedFile]);
        // Wait until the XR12 reports the requested filename before issuing Play.
        let confirmed = false;
        for (let attempt = 0; attempt < 6; attempt++) {
          await new Promise(resolve => window.setTimeout(resolve, 300));
          await Promise.all([send("/-stat/tape/file"), send("/-stat/tape/state"), send("/-stat/tape/etime"), send("/-stat/tape/rtime")]);
          if (!pendingSelectionRef.current) {
            confirmed = true;
            break;
          }
        }
        if (confirmed) {
          setCommandStatus(`Pista confirmada · iniciando reproducción · ${entry.name}`);
          await send("/-stat/tape/state", [2]);
          await new Promise(resolve => window.setTimeout(resolve, 250));
          await Promise.all([send("/-stat/tape/state"), send("/-stat/tape/file"), send("/-stat/tape/etime")]);
        } else {
          setCommandStatus(`La XR12 no confirmó la selección: ${entry.name}. No se inició Play.`);
          pendingSelectionRef.current = null;
        }
        setSelectingIndex(null);
      }
    } catch (e) { const message = e instanceof Error ? e.message : "No se pudo enviar el comando."; setError(message); setCommandStatus(`Error al enviar comando: ${message}`); setSelectingIndex(null); pendingSelectionRef.current = null; }
  };

  const parent = async () => {
    const trimmed = path.replace(/\/$/, "");
    const parentPath = trimmed.includes("/") ? trimmed.slice(0, trimmed.lastIndexOf("/")) : "";
    try { listingKeyRef.current = ""; await send("/-stat/usb/path", [parentPath]); await send("/-stat/usb/count"); }
    catch (e) { setError(e instanceof Error ? e.message : "No se pudo navegar."); }
  };
  const updateUsbControl = async (control: "fader" | "mute" | "pan", value: number | boolean) => {
    try { await session.sendControl({ channel: "usb:17", control, value: control === "fader" ? Number(value) / 100 : control === "pan" ? Number(value) / 100 : value }); }
    catch (e) { setError(e instanceof Error ? e.message : "Control USB no disponible"); }
  };
  const transport = async (state: 0 | 1 | 2, label: string) => {
    try {
      await send("/-stat/tape/state", [state]);
      setCommandStatus(`Comando ${label} enviado · verificando estado XR12…`);
      window.setTimeout(() => { void Promise.all([send("/-stat/tape/state"), send("/-stat/tape/file"), send("/-stat/tape/etime")]).catch(() => undefined); }, 250);
    } catch (e) { setError(e instanceof Error ? e.message : `No se pudo ${label.toLowerCase()}`); }
  };
  const skip = async (direction: -1 | 1) => {
    try {
      await send("/-action/playtrack", [direction]);
      setCommandStatus(`Comando enviado · ${direction < 0 ? "pista anterior" : "pista siguiente"} · esperando cambio de estado`);
      window.setTimeout(() => { void Promise.all([send("/-stat/tape/state"), send("/-stat/tape/file"), send("/-stat/tape/etime")]).catch(() => undefined); }, 350);
    }
    catch (e) { setError(e instanceof Error ? e.message : "Control no disponible"); }
  };
  const fileEntries = useMemo(() => entries.filter(entry => entry.name), [entries]);

  return <section className="rounded-[22px] border border-[#d2d2d7] bg-white p-4 space-y-4">
    <div className="flex items-center gap-2"><Usb size={18} className="text-[#9b7837]"/><div className="font-medium">XR12 · USB Library</div><span className={`ml-auto text-xs ${connected?"text-emerald-600":"text-[#86868b]"}`}>{connected?"AUDEANDO LINK activo":"Sin enlace"}</span></div>
    {!connected && <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.05] p-3 space-y-2"><p className="text-sm font-medium">Conecta desde Control Digital</p><p className="text-xs text-[#6e6e73]">Delgado Records utiliza la conexión central de AUDEANDO. No necesitas configurar IP ni abrir otro Bridge aquí.</p><button onClick={()=>navigate("/browse")} className="w-full rounded-lg bg-[#b99a55] text-white px-4 py-2.5 text-sm"><Radio size={14} className="inline mr-2"/>Ir a Control Digital <ExternalLink size={13} className="inline ml-1"/></button></div>}
    {connected && <div className="flex flex-wrap gap-2"><button onClick={()=>refresh(true)} className="rounded-lg border px-3 py-2 text-xs"><RefreshCw size={14} className="inline mr-1"/>Actualizar biblioteca</button><span className="rounded-lg bg-[#f5f5f7] px-3 py-2 text-xs text-[#6e6e73]">Consola · {connection.host || "Conectada"}</span></div>}
    {error && <p className="text-xs text-red-600 flex gap-1"><AlertCircle size={14}/>{error}</p>}
    <p className="text-[11px] text-[#6e6e73]" role="status">{commandStatus}</p>
    {connected && <div className="rounded-xl bg-[#f5f5f7] p-3 text-sm"><div className="flex justify-between"><span>Memoria USB</span><strong>{mounted===null?"Consultando…":mounted?"Detectada":"No detectada"}</strong></div><div className="text-xs text-[#6e6e73] mt-1">Ruta: {path || "/"} · {count ?? "—"} elementos</div></div>}
    {connected && mounted && <div className="space-y-2">
      <div className="flex items-center gap-2"><button onClick={()=>void parent()} disabled={!path || path==="/"} className="rounded-lg border px-2 py-1.5 text-xs disabled:opacity-40"><ChevronLeft size={14} className="inline"/> Atrás</button><span className="text-xs text-[#6e6e73] flex-1 truncate">{path||"/"}</span></div>
      <div className="max-h-56 overflow-auto divide-y rounded-xl border">
        {fileEntries.length===0?<p className="p-4 text-center text-xs text-[#86868b]">Consultando archivos… o carpeta vacía.</p>:fileEntries.map(entry=><button key={entry.index} disabled={selectingIndex!==null&&!entry.folder} onClick={()=>void openEntry(entry)} className={`w-full flex items-center gap-2 px-3 py-2.5 text-left hover:bg-[#f5f5f7] disabled:opacity-60 ${selected===entry.index?"bg-[#b99a55]/10":""} ${selectingIndex===entry.index?"ring-1 ring-inset ring-[#b99a55]":""}`}><span className="text-[#9b7837]">{entry.folder?<Folder size={17}/>:selectingIndex===entry.index?<RefreshCw size={16} className="animate-spin"/>:<Music2 size={17}/>}</span><span className="flex-1 text-sm truncate">{entry.name}</span><span className="text-xs font-medium text-[#9b7837]">{entry.folder?"Abrir":selectingIndex===entry.index?"Conectando…":"Seleccionar y reproducir"}</span></button>)}
      </div>
      <div className="flex items-center justify-center gap-3 border-t pt-3"><button onClick={()=>void skip(-1)} className="p-2" aria-label="Pista anterior"><SkipBack size={18}/></button><button onClick={()=>void transport(0,"Stop")} className="p-2 text-[#6e6e73]" aria-label="Detener reproducción USB"><Square size={17}/></button><button onClick={()=>void transport(1,"Pausa")} className="p-2 text-[#6e6e73]" aria-label="Pausar reproducción USB"><Pause size={18}/></button><button onClick={()=>void transport(2,"Play")} disabled={selected===null} className="rounded-full bg-[#b99a55] text-white p-3 disabled:opacity-40" aria-label="Reproducir pista seleccionada"><Play size={20}/></button><button onClick={()=>void skip(1)} className="p-2" aria-label="Pista siguiente"><SkipForward size={18}/></button></div><div className="rounded-xl border border-[#d2d2d7] p-3 space-y-3"><div className="flex items-center justify-between text-xs"><span className="font-medium">XR12 · USB Stereo Return 17/18</span><button onClick={()=>{const next=!usbMuted;setUsbMuted(next);void updateUsbControl("mute",next);}} className={usbMuted?"rounded bg-red-500 text-white px-2 py-1":"rounded border px-2 py-1"}>{usbMuted?"MUTED":"MUTE"}</button></div><label className="block text-xs text-[#6e6e73]">Nivel USB · {usbLevel}%<input type="range" min="0" max="100" value={usbLevel} onChange={e=>{const v=Number(e.target.value);setUsbLevel(v);void updateUsbControl("fader",v);}} className="w-full accent-[#b99a55]"/></label><label className="block text-xs text-[#6e6e73]">Balance L/R · {usbBalance}%<input type="range" min="0" max="100" value={usbBalance} onChange={e=>{const v=Number(e.target.value);setUsbBalance(v);void updateUsbControl("pan",v);}} className="w-full accent-[#b99a55]"/></label><p className="text-[10px] text-[#86868b]">Control OSC del retorno USB XR12 · validación física pendiente.</p></div>
      <div className="text-xs text-[#6e6e73] text-center">Estado: {statusLabels[tapeState ?? 0] || "Desconocido"} · {tapeFile || "Sin pista"} · {Math.floor(elapsed/60)}:{String(elapsed%60).padStart(2,"0")}{duration > 0 ? ` / ${Math.floor(duration/60)}:${String(duration%60).padStart(2,"0")}` : ""}</div>
      <details className="rounded-xl border bg-[#fafafa] p-3">
        <summary className="cursor-pointer text-xs font-medium">Monitor de protocolo OSC · captura interna</summary>
        <div className="mt-2 space-y-2"><div className="flex flex-wrap gap-2"><button onClick={() => { const next = !captureOsc; captureOscRef.current = next; setCaptureOsc(next); }} className={`rounded-lg px-3 py-1.5 text-xs font-medium ${captureOsc ? "bg-red-600 text-white" : "bg-[#b99a55] text-white"}`}>{captureOsc ? "Detener captura" : "Iniciar captura"}</button><button onClick={() => setDiagnostics([])} className="rounded-lg border px-3 py-1.5 text-xs">Limpiar</button><button onClick={() => { const blob = new Blob([JSON.stringify(diagnostics.slice().reverse(), null, 2)], { type: "application/json" }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = `audeando-osc-${Date.now()}.json`; a.click(); URL.revokeObjectURL(url); }} disabled={!diagnostics.length} className="rounded-lg border px-3 py-1.5 text-xs disabled:opacity-40">Exportar JSON</button><span className="ml-auto text-[10px] text-[#6e6e73]">{diagnostics.length}/1200 · {captureOsc ? "CAPTURANDO" : "EN ESPERA"}</span></div><div className="flex gap-2"><select value={oscDirection} onChange={e => setOscDirection(e.target.value as "all" | "tx" | "rx")} className="rounded-md border bg-white px-2 py-1 text-xs"><option value="all">TX + RX</option><option value="tx">TX enviados</option><option value="rx">RX recibidos</option></select><input value={oscFilter} onChange={e => setOscFilter(e.target.value)} placeholder="Filtrar comando o valor…" className="min-w-0 flex-1 rounded-md border bg-white px-2 py-1 text-xs"/></div><p className="text-[10px] text-[#86868b]">Captura OSC de Audeando, no intercepta tráfico directo de X AIR Edit.</p><div className="max-h-72 overflow-auto space-y-1 font-mono text-[10px]">
          {diagnostics.length === 0 ? <p className="text-[#86868b]">Todavía no hay señales de diagnóstico.</p> : diagnostics.filter(item => (oscDirection === "all" || item.direction === oscDirection) && (!oscFilter.trim() || `${item.address} ${JSON.stringify(item.args)} ${item.note ?? ""}`.toLowerCase().includes(oscFilter.trim().toLowerCase())).map(item => <div key={item.id} className="border-b pb-1">
            <span className={item.direction === "tx" ? "text-blue-600" : "text-emerald-600"}>{item.direction.toUpperCase()}</span>
            <span className="ml-1 text-[#86868b]">{new Date(item.timestamp).toLocaleTimeString()}</span>
            <div className="break-all text-[#303036]">{item.address} {JSON.stringify(item.args)}</div>
            {item.note && <div className="text-[#86868b]">{item.note}</div>}
          </div>)}
        </div></div>
      </details>

    </div>}
    {connected && mounted===false && <p className="text-xs text-[#6e6e73]">Inserta una memoria USB compatible y pulsa Actualizar biblioteca.</p>}
    <p className="text-[10px] text-[#86868b]">OSC USB player · comparte el enlace activo de AUDEANDO Control Digital. La comunicación de comandos se validará en XR12 física.</p>
  </section>;
}
