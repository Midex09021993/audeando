import { useCallback, useEffect, useRef, useState } from "react";
import { Usb, RefreshCw, Folder, Music2, Play, Pause, SkipBack, SkipForward, ChevronLeft, Wifi, AlertCircle } from "lucide-react";
import { decodeOscMessage } from "@/lib/audio-core/osc/codec";

const oscText = (value: string) => { const bytes = new TextEncoder().encode(value + "\\0"); const padded = new Uint8Array(Math.ceil(bytes.length / 4) * 4); padded.set(bytes); return padded; };
function encodeUsbOsc(address: string, args: (string | number)[] = []) { const chunks=[oscText(address),oscText(","+args.map(v=>typeof v==="string"?"s":"i").join(""))]; for(const arg of args){ if(typeof arg==="string") chunks.push(oscText(arg)); else { const b=new ArrayBuffer(4); new DataView(b).setInt32(0,arg,false); chunks.push(new Uint8Array(b)); }} const total=chunks.reduce((n,c)=>n+c.length,0); const out=new Uint8Array(total); let offset=0; for(const chunk of chunks){out.set(chunk,offset);offset+=chunk.length;} return out; }

type UsbEntry = { index: number; name: string; folder: boolean };
type MixerInfo = { ip: string; model?: string; name?: string };

const BRIDGE_DEFAULT = "ws://127.0.0.1:8765";
const IP_KEY = "audeando.mr18.ip";
const BRIDGE_KEY = "audeando.bridge.url";

export default function Xr12UsbPlayer() {
  const socketRef = useRef<WebSocket | null>(null);
  const timerRef = useRef<number | null>(null);
  const [bridgeUrl, setBridgeUrl] = useState(() => localStorage.getItem(BRIDGE_KEY) || BRIDGE_DEFAULT);
  const [ip, setIp] = useState(() => localStorage.getItem(IP_KEY) || "");
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [mounted, setMounted] = useState<boolean | null>(null);
  const [entries, setEntries] = useState<UsbEntry[]>([]);
  const [path, setPath] = useState("");
  const [count, setCount] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [tapeState, setTapeState] = useState<number | null>(null);
  const [tapeFile, setTapeFile] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState("");
  const pendingRef = useRef<Record<string, (args: (string | number)[]) => void>>({});
  const ws = socketRef.current;

  const send = useCallback((address: string, args: (string | number)[] = []) => {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) throw new Error("Bridge no conectado");
    socket.send(encodeUsbOsc(address, args));
  }, []);

  const query = useCallback((address: string) => {
    send(address);
  }, [send]);

  const refresh = useCallback(() => {
    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;
    query("/-stat/usbmounted");
    query("/-stat/usb/path");
    query("/-stat/usb/count");
    query("/-stat/tape/state");
    query("/-stat/tape/file");
    query("/-stat/tape/etime");
  }, [query]);

  const loadEntries = useCallback((n: number) => {
    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN || n <= 0) { setEntries([]); return; }
    const limit = Math.min(n, 200);
    for (let i = 1; i <= limit; i++) {
      const suffix = String(i).padStart(3, "0");
      query(`/-stat/usb/${suffix}/name`);
      query(`/-stat/usb/${suffix}/type`);
    }
  }, [query]);

  const disconnect = useCallback(() => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    timerRef.current = null;
    socketRef.current?.close();
    socketRef.current = null;
    setConnected(false);
    setConnecting(false);
    setMounted(null);
    setEntries([]);
    setTapeState(null);
  }, []);

  const connect = useCallback(() => {
    setError("");
    if (!ip.trim()) { setError("Ingresa la IP de la XR12."); return; }
    disconnect();
    setConnecting(true);
    localStorage.setItem(IP_KEY, ip.trim());
    localStorage.setItem(BRIDGE_KEY, bridgeUrl.trim());
    const socket = new WebSocket(bridgeUrl.trim() || BRIDGE_DEFAULT);
    socketRef.current = socket;
    socket.binaryType = "arraybuffer";
    socket.onopen = () => socket.send(JSON.stringify({ type: "connect", host: ip.trim(), port: 10024 }));
    socket.onerror = () => { setError("No se pudo abrir el Bridge de Windows. Verifica que esté ejecutándose."); setConnecting(false); };
    socket.onmessage = (event) => {
      if (typeof event.data === "string") {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === "ready") { setConnected(true); setConnecting(false); refresh(); timerRef.current = window.setInterval(refresh, 4000); }
          if (msg.type === "error") { setError(msg.error || "Error del Bridge"); setConnecting(false); }
        } catch { /* non-protocol text */ }
        return;
      }
      try {
        const osc = decodeOscMessage(new Uint8Array(event.data));
        const value = osc.args[0];
        if (osc.address === "/info" || osc.address === "/xinfo") { setConnected(true); setConnecting(false); refresh(); }
        else if (osc.address === "/-stat/usbmounted") setMounted(Number(value) === 1);
        else if (osc.address === "/-stat/usb/path") setPath(String(value ?? ""));
        else if (osc.address === "/-stat/usb/count") { const total = Number(value); setCount(total); loadEntries(total); }
        else if (osc.address.match(/^\/-stat\/usb\/\d{3}\/name$/)) {
          const num = Number(osc.address.match(/\/(\d{3})\/name$/)?.[1] || 0);
          pendingRef.current[`name:${num}`] = () => setEntries(prev => { const type = prev.find(e=>e.index===num)?.folder || false; const item={index:num,name:String(value ?? ""),folder:type}; return [...prev.filter(e=>e.index!==num),item].sort((a,b)=>a.index-b.index); });
          pendingRef.current[`name:${num}`]([]);
        } else if (osc.address.match(/^\/-stat\/usb\/\d{3}\/type$/)) {
          const num = Number(osc.address.match(/\/(\d{3})\/type$/)?.[1] || 0);
          setEntries(prev => { const old=prev.find(e=>e.index===num); const item={index:num,name:old?.name || "",folder:Number(value)===1}; return [...prev.filter(e=>e.index!==num),item].sort((a,b)=>a.index-b.index); });
        } else if (osc.address === "/-stat/tape/state") setTapeState(Number(value));
        else if (osc.address === "/-stat/tape/file") setTapeFile(String(value ?? ""));
        else if (osc.address === "/-stat/tape/etime") setElapsed(Number(value));
      } catch { /* ignore OSC packets not relevant to USB */ }
    };
    socket.onclose = () => { if (socketRef.current === socket) { setConnected(false); setConnecting(false); if (timerRef.current !== null) window.clearInterval(timerRef.current); timerRef.current = null; } };
  }, [ip, bridgeUrl, disconnect, refresh, loadEntries]);

  useEffect(() => () => disconnect(), [disconnect]);

  const playEntry = (entry: UsbEntry) => {
    try {
      if (entry.folder) {
        const nextPath = path.endsWith("/") ? path + entry.name : path + "/" + entry.name;
        send("/-stat/usb/path", [nextPath]);
        setPath(nextPath);
        setEntries([]);
        query("/-stat/usb/count");
      } else {
        send("/-action/recselect", [entry.index]);
        send("/-stat/tape/state", [2]);
        setSelected(entry.index);
        setTapeFile(entry.name);
        setTapeState(2);
      }
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo enviar el comando."); }
  };

  const parent = () => {
    const p = path.replace(/\/$/, "");
    const parentPath = p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "";
    try { send("/-stat/usb/path", [parentPath]); setPath(parentPath); setEntries([]); query("/-stat/usb/count"); } catch (e) { setError(e instanceof Error ? e.message : "No se pudo navegar."); }
  };

  const control = (state: number) => { try { send("/-stat/tape/state", [state]); setTapeState(state); } catch (e) { setError(e instanceof Error ? e.message : "Control no disponible"); } };
  const skip = (direction: -1 | 1) => { try { send("/-action/playtrack", [direction]); } catch (e) { setError(e instanceof Error ? e.message : "Control no disponible"); } };

  return <div className="rounded-[22px] border border-[#d2d2d7] bg-white p-4 space-y-4">
    <div className="flex items-center gap-2"><Usb size={18} className="text-[#9b7837]"/><div className="font-medium">Reproductor USB XR12</div><span className={`ml-auto text-xs ${connected?"text-emerald-600":"text-[#86868b]"}`}>{connected?"Bridge conectado":"Sin conexión"}</span></div>
    {!connected && <div className="grid sm:grid-cols-[1fr_1.2fr_auto] gap-2">
      <input value={ip} onChange={e=>setIp(e.target.value)} placeholder="IP de la XR12" className="rounded-lg border border-[#d2d2d7] bg-[#f5f5f7] px-3 py-2 text-sm"/>
      <input value={bridgeUrl} onChange={e=>setBridgeUrl(e.target.value)} placeholder={BRIDGE_DEFAULT} className="rounded-lg border border-[#d2d2d7] bg-[#f5f5f7] px-3 py-2 text-sm"/>
      <button onClick={connect} disabled={connecting} className="rounded-lg bg-[#b99a55] text-white px-4 py-2 text-sm disabled:opacity-50">{connecting?"Conectando…":"Conectar"}</button>
    </div>}
    {connected && <div className="flex flex-wrap gap-2"><button onClick={refresh} className="rounded-lg border px-3 py-2 text-xs"><RefreshCw size={14} className="inline mr-1"/>Actualizar USB</button><button onClick={disconnect} className="rounded-lg border px-3 py-2 text-xs">Desconectar</button></div>}
    {error && <p className="text-xs text-red-600 flex gap-1"><AlertCircle size={14}/>{error}</p>}
    {connected && <div className="rounded-xl bg-[#f5f5f7] p-3 text-sm"><div className="flex justify-between"><span>Memoria USB</span><strong>{mounted===null?"Consultando…":mounted?"Detectada":"No detectada"}</strong></div><div className="text-xs text-[#6e6e73] mt-1">Ruta: {path || "/" } · {count ?? "—"} elementos</div></div>}
    {connected && mounted && <div className="space-y-2">
      <div className="flex items-center gap-2"><button onClick={parent} disabled={!path || path==="/"} className="rounded-lg border px-2 py-1.5 text-xs disabled:opacity-40"><ChevronLeft size={14} className="inline"/> Atrás</button><span className="text-xs text-[#6e6e73] flex-1 truncate">{path||"/"}</span></div>
      <div className="max-h-56 overflow-auto divide-y rounded-xl border">
        {entries.length===0?<p className="p-4 text-center text-xs text-[#86868b]">Consultando archivos… o carpeta vacía.</p>:entries.map(entry=><button key={entry.index} onClick={()=>playEntry(entry)} className={`w-full flex items-center gap-2 px-3 py-2.5 text-left hover:bg-[#f5f5f7] ${selected===entry.index?"bg-[#b99a55]/10":""}`}><span className="text-[#9b7837]">{entry.folder?<Folder size={17}/>:<Music2 size={17}/>}</span><span className="flex-1 text-sm truncate">{entry.name}</span><span className="text-xs text-[#86868b]">{entry.folder?"Abrir":"Reproducir"}</span></button>)}
      </div>
      <div className="flex items-center justify-center gap-3 border-t pt-3"><button onClick={()=>skip(-1)} className="p-2"><SkipBack size={18}/></button><button onClick={()=>control(tapeState===2?1:2)} className="rounded-full bg-[#b99a55] text-white p-3">{tapeState===2?<Pause size={20}/>:<Play size={20}/>}</button><button onClick={()=>skip(1)} className="p-2"><SkipForward size={18}/></button></div>
      <div className="text-xs text-[#6e6e73] text-center">Estado: {["Detenido","Pausa reproducción","Reproduciendo","Pausa grabación","Grabando","Avance","Rebobinar"][tapeState ?? 0] || "Desconocido"} · {tapeFile || "Sin pista"} · {Math.floor(elapsed/60)}:{String(elapsed%60).padStart(2,"0")}</div>
    </div>}
    {connected && mounted===false && <p className="text-xs text-[#6e6e73]">Inserta una memoria USB compatible (FAT32 con WAV de 16 bits y 44,1/48 kHz) y pulsa Actualizar.</p>}
    <p className="text-[10px] text-[#86868b]">Protocolo OSC experimental: las consultas de archivos y comandos de transporte necesitan validación en una XR12 física. No se marca como probado.</p>
  </div>;
}
