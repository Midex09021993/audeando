import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Network, Smartphone, Wifi, X, Loader2, Radio, Search } from "lucide-react";
import type { ConnectionSnapshot } from "@/lib/audio-core/types";

type Props = {
  open: boolean;
  onClose: () => void;
  snapshot?: ConnectionSnapshot;
  nativeAvailable?: boolean;
  bridgeUrl?: string;
  onBridgeUrlChange?: (url: string) => void;
  onConnect?: (host: string, port: number) => Promise<void>;
  onDisconnect?: () => Promise<void>;
};

const STORAGE_KEY = "audeando.mr18.ip";

export default function ConnectionSetupPanel({
  open, onClose, snapshot = { state: "disconnected" }, nativeAvailable = false, bridgeUrl = "", onBridgeUrlChange,
  onConnect, onDisconnect,
}: Props) {
  const [host, setHost] = useState("192.168.1.14");
  const [port, setPort] = useState("10024");
  const [connecting, setConnecting] = useState(false);
  const [localError, setLocalError] = useState("");
  const [discovering, setDiscovering] = useState(false);
  const [discovered, setDiscovered] = useState<Array<{ip:string; model:string; name:string; version:string}>>([]);
  const [discoveryError, setDiscoveryError] = useState("");

  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) setHost(saved);
  }, [open]);

  if (!open) return null;
  const connected = snapshot.state === "connected";
  const busy = connecting || snapshot.state === "connecting";
  const validHost = /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/.test(host.trim());
  const validPort = Number(port) > 0 && Number(port) <= 65535 && Number.isInteger(Number(port));

  const discover = async () => {
    setDiscovering(true); setDiscoveryError(""); setDiscovered([]);
    try {
      const url = bridgeUrl.trim() || "ws://127.0.0.1:8765";
      const socket = new WebSocket(url);
      const results = await new Promise<Array<{ip:string; model:string; name:string; version:string}>>((resolve, reject) => {
        const timeout = window.setTimeout(() => { socket.close(); reject(new Error("La búsqueda agotó el tiempo. Verifica que AUDEANDO Windows Link esté abierto.")); }, 6000);
        socket.onopen = () => socket.send(JSON.stringify({ type: "discover" }));
        socket.onerror = () => { window.clearTimeout(timeout); reject(new Error("No se pudo conectar al puente Windows.")); };
        socket.onmessage = (event) => {
          if (typeof event.data !== "string") return;
          try {
            const msg = JSON.parse(event.data);
            if (msg.type === "discovered") { window.clearTimeout(timeout); socket.close(); resolve(msg.mixers || []); }
            else if (msg.type === "error") { window.clearTimeout(timeout); socket.close(); reject(new Error(msg.error || "Error de búsqueda.")); }
          } catch { /* ignore malformed messages */ }
        };
      });
      setDiscovered(results);
      if (!results.length) setDiscoveryError("No se encontraron consolas. Comprueba que estén encendidas y en la misma red.");
    } catch (error) { setDiscoveryError(error instanceof Error ? error.message : "No se pudo buscar consolas."); }
    finally { setDiscovering(false); }
  };

  const submit = async () => {
    setLocalError("");
    if (!validHost) { setLocalError("Introduce una dirección IPv4 válida."); return; }
    if (!validPort) { setLocalError("El puerto debe estar entre 1 y 65535."); return; }
    if (!onConnect) { setLocalError("No está disponible el transporte de conexión."); return; }
    setConnecting(true);
    try {
      window.localStorage.setItem(STORAGE_KEY, host.trim());
      await onConnect(host.trim(), Number(port));
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : "No se pudo conectar.");
    } finally {
      setConnecting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-md flex items-center justify-center p-3 sm:p-5" onClick={onClose}>
      <section onClick={(event) => event.stopPropagation()} className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#1b1e21] shadow-2xl overflow-hidden">
        <header className="flex items-center justify-between p-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#d2a64f]/10 border border-[#d2a64f]/20 flex items-center justify-center text-[#d2a64f]"><Network size={19}/></div>
            <div><p className="text-[10px] tracking-widest text-white/40">DELGADO RECORDS · AUDEANDO LINK</p><h2 className="font-semibold">Conexión real con consola</h2></div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-white/5 text-white/50" aria-label="Cerrar"><X size={18}/></button>
        </header>
        <div className="p-4 sm:p-5 space-y-4">
          <div className="rounded-xl border border-[#d2a64f]/20 bg-[#d2a64f]/[0.05] p-3 flex gap-3">
            <Smartphone className="text-[#d2a64f] shrink-0" size={18}/>
            <div><p className="text-sm font-medium">Windows / navegador · Red local</p><p className="text-xs text-white/50 mt-1">Usa el puente de Windows en el mismo PC que abre AUDEANDO. Desde la web pública, conecta al puente local ws://127.0.0.1:8765. Chrome puede pedir permiso para acceder a la red local. El puerto OSC es 10024.</p></div>
          </div>
          <label className="space-y-1.5 block"><span className="text-[10px] uppercase tracking-wider text-white/45">Puente local Windows (WebSocket)</span><input value={bridgeUrl} onChange={e=>onBridgeUrlChange?.(e.target.value)} placeholder="ws://127.0.0.1:8765" className="w-full rounded-lg border border-white/10 bg-[#111315] px-3 py-3 text-sm text-white outline-none focus:border-[#d2a64f]/50"/></label>
          <button type="button" onClick={()=>void discover()} disabled={discovering || connected} className="w-full h-10 rounded-lg border border-[#d2a64f]/30 bg-[#d2a64f]/[0.06] text-[#d2a64f] text-xs font-medium disabled:opacity-50">{discovering ? <><Loader2 size={14} className="inline mr-2 animate-spin"/>Buscando en la red…</> : <><Search size={14} className="inline mr-2"/>Buscar consolas en la red</>}</button>
          {discovered.length > 0 && <div className="rounded-lg border border-white/10 bg-[#121416] p-2 space-y-1"><p className="text-[10px] uppercase tracking-wider text-white/40 px-1">Consolas encontradas</p>{discovered.map((mixer)=> <button key={mixer.ip} type="button" onClick={()=>{setHost(mixer.ip);setDiscoveryError("");}} className="w-full flex items-center gap-2 text-left rounded-md px-2 py-2 hover:bg-white/5 border border-transparent hover:border-[#d2a64f]/20"><Radio size={15} className="text-[#d2a64f] shrink-0"/><span className="flex-1 min-w-0"><span className="block text-xs text-white/85">{mixer.name || mixer.model || "X-Air / M-Air"}</span><span className="block text-[10px] text-white/45">{mixer.ip}{mixer.version ? " · "+mixer.version : ""}</span></span><span className="text-[10px] text-[#d2a64f]">{mixer.model}</span></button>)}</div>}
          {discoveryError && <p className="text-xs text-amber-200/70">{discoveryError}</p>}
          <div className="grid grid-cols-[1fr_112px] gap-3">
            <label className="space-y-1.5"><span className="text-[10px] uppercase tracking-wider text-white/45">IP de la consola</span><input value={host} onChange={e=>setHost(e.target.value)} placeholder="192.168.1.100" inputMode="decimal" className="w-full rounded-lg border border-white/10 bg-[#111315] px-3 py-3 text-sm text-white outline-none focus:border-[#d2a64f]/50"/></label>
            <label className="space-y-1.5"><span className="text-[10px] uppercase tracking-wider text-white/45">Puerto OSC</span><input value={port} onChange={e=>setPort(e.target.value)} inputMode="numeric" className="w-full rounded-lg border border-white/10 bg-[#111315] px-3 py-3 text-sm text-white outline-none focus:border-[#d2a64f]/50"/></label>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#121416] p-3">
            <div className="flex items-center gap-2">
              {connected ? <CheckCircle2 className="text-emerald-400" size={16}/> : snapshot.state === "error" ? <AlertTriangle className="text-red-400" size={16}/> : <Radio className="text-amber-300" size={16}/>}
              <span className="text-sm font-medium">{connected ? "Consola conectada" : busy ? "Verificando enlace…" : snapshot.state === "error" ? "Error de conexión" : "Listo para conectar"}</span>
              <span className="ml-auto text-[10px] text-white/35"></span>
            </div>
            {snapshot.lastError && <p className="mt-2 text-xs text-red-300/80">{snapshot.lastError}</p>}
            <p className="mt-2 text-xs text-white/40">El enlace se confirma mediante respuesta OSC /info. No se marca como conectado solo por abrir el socket.</p>
          </div>
          {!nativeAvailable && <div className="rounded-lg border border-amber-400/20 bg-amber-400/[0.06] p-3 text-xs text-amber-100/70 leading-relaxed"><Wifi size={14} className="inline mr-1.5"/>El puente Windows retransmite OSC/UDP entre esta interfaz y la MR18. Mantén el PC encendido y en la misma red.</div>}
          {localError && <p role="alert" className="text-xs text-red-300">{localError}</p>}
          <div className="space-y-2 text-xs text-white/45">
            <p className="font-medium text-white/70">Antes de conectar</p>
            <p><span className="text-[#d2a64f] mr-2">01</span> Revisa la IP de tu consola (XR12 / MR18).</p>
            <p><span className="text-[#d2a64f] mr-2">02</span> Asegúrate de que PC Windows y consola estén en la misma red.</p>
            <p><span className="text-[#d2a64f] mr-2">03</span> Permite Python en el Firewall de Windows para redes privadas si se solicita.</p>
          </div>
          {connected ? <button onClick={()=>void onDisconnect?.()} className="w-full h-12 rounded-xl border border-red-400/20 bg-red-500/10 text-red-200 font-semibold text-sm">Desconectar consola</button> : <button disabled={busy} onClick={()=>void submit()} className="w-full h-12 rounded-xl bg-gradient-to-b from-[#d9b96f] to-[#b88b3c] text-[#171717] font-semibold text-sm disabled:opacity-60">{busy ? <><Loader2 size={16} className="inline mr-2 animate-spin"/>Conectando…</> : "Conectar consola"}</button>}
          <button onClick={onClose} className="w-full text-xs text-white/40 hover:text-white/70 py-1">Cerrar</button>
          <p className="text-[10px] text-center text-white/25">OSC · UDP · WebSocket · Puente local Windows</p>
        </div>
      </section>
    </div>
  );
}
