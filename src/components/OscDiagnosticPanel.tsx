import { useEffect, useRef, useState } from "react";
import { Activity, ArrowDownLeft, ArrowUpRight, Clock3, Copy, Trash2, Wifi, X } from "lucide-react";
import type { AudioDeviceSession } from "@/lib/audio-core/session";
import type { ConnectionSnapshot, OscDiagnosticEntry } from "@/lib/audio-core/types";

type Props = { open: boolean; onClose: () => void; onOpenConnection: () => void; session: AudioDeviceSession; connection?: ConnectionSnapshot };

const time = (value: number) => { const date = new Date(value); return `${date.toLocaleTimeString([], { hour12: false, minute: "2-digit", second: "2-digit" })}.${String(date.getMilliseconds()).padStart(3, "0")}`; };
const formatEndpoint = (connection: ConnectionSnapshot, savedHost = "") => `${connection.host?.trim() || savedHost || "Destino sin configurar"}:${connection.port ?? 10024}`;
const stateLabel: Record<ConnectionSnapshot["state"], string> = { connected: "Conectada", connecting: "Conectando", reconnecting: "Reconectando", disconnected: "Desconectada", error: "Error de conexión" };

export default function OscDiagnosticPanel({ open, onClose, onOpenConnection, session, connection: fallbackConnection }: Props) {
  const [liveConnection, setLiveConnection] = useState<ConnectionSnapshot>(() => session.connection);
  const [savedHost, setSavedHost] = useState(() => typeof window === "undefined" ? "" : window.localStorage.getItem("audeando.mr18.ip") || "");
  useEffect(() => session.onConnection(setLiveConnection), [session]);
  useEffect(() => { if (open && typeof window !== "undefined") setSavedHost(window.localStorage.getItem("audeando.mr18.ip") || ""); }, [open]);
  const connection = liveConnection.state !== "disconnected" || !fallbackConnection ? liveConnection : fallbackConnection;
  const [entries, setEntries] = useState<OscDiagnosticEntry[]>([]);
  const [windowPosition, setWindowPosition] = useState<{ left: number; top: number } | null>(null);
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; left: number; top: number } | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const onHeaderPointerDown = (event: React.PointerEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest("button")) return;
    if (event.button !== 0) return;
    const rect = panelRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, left: rect.left, top: rect.top };
    setWindowPosition({ left: rect.left, top: rect.top });
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  };
  const onHeaderPointerMove = (event: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const panel = panelRef.current;
    if (!panel) return;
    const rect = panel.getBoundingClientRect();
    const left = Math.min(Math.max(0, drag.left + event.clientX - drag.startX), window.innerWidth - rect.width);
    const top = Math.min(Math.max(0, drag.top + event.clientY - drag.startY), window.innerHeight - rect.height);
    setWindowPosition({ left, top });
  };
  const onHeaderPointerUp = (event: React.PointerEvent<HTMLElement>) => {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  };
  const [latency, setLatency] = useState<number | null>(null);
  const [pinging, setPinging] = useState(false);
  const [probeError, setProbeError] = useState<string | null>(null);
  const pingStarted = useRef<number | null>(null);
  useEffect(() => {
    const unsubscribe = session.onDiagnostic((entry) => {
      setEntries((previous) => [...previous, entry].slice(-150));
      if (entry.direction === "rx" && pingStarted.current !== null && ["/info", "/xinfo", "/status"].includes(entry.address)) {
        setLatency(Date.now() - pingStarted.current);
        pingStarted.current = null;
        setPinging(false);
      }
    });
    return unsubscribe;
  }, [session]);
  useEffect(() => {
    if (!pinging) return;
    const timer = window.setTimeout(() => { pingStarted.current = null; setPinging(false); }, 3500);
    return () => window.clearTimeout(timer);
  }, [pinging]);
  if (!open) return null;
  const probe = async () => {
    if (connection.state !== "connected") { setProbeError("La sesión compartida no está conectada. Vuelve a conectar la XR12 desde Control Digital."); return; }
    setProbeError(null);
    pingStarted.current = Date.now();
    setPinging(true);
    try { await session.sendOsc({ address: "/info", args: [] }); }
    catch (error) { pingStarted.current = null; setPinging(false); setProbeError(error instanceof Error ? error.message : "No se pudo enviar /info."); }
  };
  const usbCommand = async (address: string, args: (string | number)[] = [], label: string) => {
    if (connection.state !== "connected") {
      setProbeError("XR12 desconectada. Conecta primero desde Control Digital.");
      return;
    }
    setProbeError(null);
    try {
      await session.sendOsc({ address, args });
    } catch (error) {
      setProbeError(`Falló ${label}: ${error instanceof Error ? error.message : String(error)}`);
    }
  };
  const copyLog = async () => {
    const text = entries.map(e => `${time(e.timestamp)} ${e.direction.toUpperCase()} ${e.address} ${JSON.stringify(e.args)}${e.note ? " · "+e.note : ""}`).join("\n");
    try { await navigator.clipboard.writeText(text); } catch { /* clipboard permission may be unavailable */ }
  };
  return <div className="fixed inset-0 z-[75] bg-black/70 backdrop-blur-md flex items-center justify-center p-2 sm:p-5" onClick={onClose}>
    <section ref={panelRef} onClick={e=>e.stopPropagation()} style={windowPosition ? { position: "fixed", left: windowPosition.left, top: windowPosition.top, margin: 0 } : undefined} className="w-full max-w-5xl max-h-[94dvh] rounded-2xl border border-white/10 bg-[#171a1d] shadow-2xl flex flex-col overflow-hidden">
      <header onPointerDown={onHeaderPointerDown} onPointerMove={onHeaderPointerMove} onPointerUp={onHeaderPointerUp} onPointerCancel={onHeaderPointerUp} className="flex items-center justify-between px-4 py-3 border-b border-white/10 cursor-grab active:cursor-grabbing select-none touch-none">
        <div className="flex items-center gap-3"><div className="w-9 h-9 rounded-lg bg-[#d2a64f]/10 border border-[#d2a64f]/20 flex items-center justify-center text-[#d2a64f]"><Activity size={17}/></div><div><div className="text-[10px] tracking-widest text-white/40">AUDEANDO · XR12</div><h2 className="font-semibold">Diagnóstico OSC</h2></div></div>
        <button onClick={onClose} className="p-2 rounded-lg hover:bg-white/5 text-white/50" aria-label="Cerrar"><X size={18}/></button>
      </header>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 border-b border-white/10">
        <div className="rounded-lg bg-[#222629] p-3"><div className="text-[10px] text-white/40 mb-1">Estado</div><div className={connection.state==="connected"?"text-emerald-300":connection.state==="connecting"||connection.state==="reconnecting"?"text-amber-300":"text-red-300"}><Wifi size={13} className="inline mr-1.5"/>{stateLabel[connection.state]}</div></div>
        <div className="rounded-lg bg-[#222629] p-3"><div className="text-[10px] text-white/40 mb-1">Destino</div><div className="text-xs font-mono text-white/80 truncate" title={formatEndpoint(connection, savedHost)}>{formatEndpoint(connection, savedHost)}</div></div>
        <div className="rounded-lg bg-[#222629] p-3"><div className="text-[10px] text-white/40 mb-1">Latencia de respuesta</div><div className="text-sm text-[#d2a64f]">{latency === null && connection.latencyMs === undefined ? "—" : `${latency ?? connection.latencyMs} ms`}</div></div>
        <div className="rounded-lg bg-[#222629] p-3"><div className="text-[10px] text-white/40 mb-1">Mensajes registrados</div><div className="text-sm text-white/80">{entries.length} <span className="text-white/35">(máx. 150)</span></div></div>
      </div>
      {(connection.lastError || probeError) && <div className="mx-3 mt-3 rounded-lg border border-red-500/20 bg-red-500/10 p-2 text-xs text-red-200">{probeError || connection.lastError}</div>}
      <div className="flex flex-wrap gap-2 px-3 py-3 border-b border-white/10">
        <button onClick={()=>connection.state==="connected" ? void probe() : onOpenConnection()} disabled={pinging} className="rounded-lg bg-[#d2a64f] px-3 py-2 text-xs font-semibold text-[#171717] disabled:opacity-40"><Clock3 size={13} className="inline mr-1.5"/>{pinging?"Esperando respuesta…":connection.state==="connected"?"Probar respuesta OSC (/info)":"Conectar XR12"}</button>
        <button onClick={()=>void usbCommand("/-stat/tape/state", [], "consulta estado USB")} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white/55 hover:bg-white/5">Consultar estado USB</button>
        <button onClick={()=>void usbCommand("/-action/playtrack", [-1], "pista anterior")} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white/65 hover:bg-white/5">Pista anterior</button>
        <button onClick={()=>void usbCommand("/-action/playtrack", [1], "pista siguiente")} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white/65 hover:bg-white/5">Pista siguiente</button>
        <button onClick={()=>setEntries([])} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white/55 hover:bg-white/5"><Trash2 size={13} className="inline mr-1.5"/>Limpiar registro</button>
        <button onClick={()=>void copyLog()} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white/55 hover:bg-white/5"><Copy size={13} className="inline mr-1.5"/>Copiar log</button>
        <span className="ml-auto self-center text-[10px] text-white/30">TX = enviado · RX = recibido</span>
      </div>
      <div className="flex-1 min-h-0 overflow-auto bg-[#101214] p-2">
        {entries.length===0 ? <div className="h-full min-h-36 flex flex-col items-center justify-center gap-2 text-xs text-white/30"><span>Sin tráfico OSC registrado.</span><span className="text-[10px] text-white/20">{connection.state==="connected" ? "Pulsa «Probar respuesta OSC» para registrar TX/RX." : "Conecta la XR12 desde Control Digital y vuelve a abrir este diagnóstico."}</span></div> : <div className="space-y-1 font-mono text-[10px] sm:text-xs">
          {entries.slice().reverse().map(entry=><div key={entry.id} className="grid grid-cols-[74px_34px_minmax(0,1fr)] sm:grid-cols-[92px_42px_minmax(0,1fr)] gap-2 rounded-md px-2 py-1.5 bg-white/[0.025] hover:bg-white/[0.05]">
            <span className="text-white/35">{time(entry.timestamp)}</span>
            <span className={entry.direction==="tx"?"text-sky-300":"text-emerald-300"}>{entry.direction==="tx"?<ArrowUpRight size={13} className="inline mr-1"/>:<ArrowDownLeft size={13} className="inline mr-1"/>}{entry.direction.toUpperCase()}</span>
            <span className="min-w-0 break-all text-white/80">{entry.address}<span className="text-[#d2a64f] ml-2">{JSON.stringify(entry.args)}</span>{entry.note&&<span className="block text-[9px] text-white/30 mt-0.5">{entry.note}</span>}</span>
          </div>)}
        </div>}
      </div>
      <footer className="px-4 py-2 border-t border-white/10 text-[10px] text-white/30">Diagnóstico local · Consulta estado USB y navegación de pistas; no modifica niveles ni mezcla</footer>
    </section>
  </div>;
}
