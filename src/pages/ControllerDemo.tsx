import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import ConnectionSetupPanel from "@/components/ConnectionSetupPanel";
import OscDiagnosticPanel from "@/components/OscDiagnosticPanel";
import { AudioDeviceSession, MR18Adapter, MR18SimulatorTransport, getNativeUdpBridge, getSharedMixerSession, disconnectSharedMixer } from "@/lib/audio-core";
import type { ConnectionSnapshot, MixerState } from "@/lib/audio-core/types";
import {
  ArrowLeft, AudioLines, ChevronDown, Circle, Headphones, Layers3,
  Mic2, MoreHorizontal, Radio, Save, Settings2, SlidersHorizontal,
  Wifi, X, Zap, Disc3
} from "lucide-react";

type Channel = {
  id: number; name: string; short: string; type: "input" | "aux" | "bus" | "master";
  color: string; level: number; pan: number; muted: boolean; solo: boolean;
};
const baseChannels: Channel[] = Array.from({ length: 18 }, (_, i) => ({
  id: i + 1, name: i < 12 ? `Entrada ${i + 1}` : i === 16 ? "USB Stereo 17/18" : `Bus ${i - 11}`,
  short: i < 12 ? `CH ${String(i + 1).padStart(2, "0")}` : i === 16 ? "USB L/R" : `BUS ${i - 11}`,
  type: i < 12 ? "input" : "aux", color: i < 12 ? "#4d9e91" : "#b28a53",
  level: i === 0 ? 76 : i === 1 ? 69 : 72, pan: 0, muted: false, solo: false,
}));

const db = (value: number) => value <= 0 ? "-∞" : (value / 100 * 10 - 10).toFixed(1);

const ControllerDemo = () => {
  const navigate = useNavigate();
  const [channels, setChannels] = useState(baseChannels);
  const [layer, setLayer] = useState("Todos");
  const [selected, setSelected] = useState(0);
  const [section, setSection] = useState("CANALES");
  const [detailTab, setDetailTab] = useState("EQ");
  const [showDetail, setShowDetail] = useState(false);
  const [master, setMaster] = useState(76);
  const [masterMute, setMasterMute] = useState(false);
  const [scene, setScene] = useState("Escena 01 · Prueba");
  const [connectionPanel, setConnectionPanel] = useState(false);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [bridgeUrl, setBridgeUrl] = useState(() => {
    const defaultUrl = "ws://127.0.0.1:8765";
    if (typeof window === "undefined") return defaultUrl;
    const saved = window.localStorage.getItem("audeando.windowsBridge.url");
    if (!saved) return defaultUrl;
    try {
      const parsed = new URL(saved);
      // The bridge is local to this PC. Never reuse a stale public-host URL
      // (ws://audeando.lovable.app:8765 is blocked by HTTPS mixed-content rules).
      if (parsed.protocol === "ws:" && ["127.0.0.1", "localhost"].includes(parsed.hostname) && parsed.port === "8765") {
        return saved;
      }
    } catch { /* Reset malformed/stale settings to the local bridge. */ }
    window.localStorage.setItem("audeando.windowsBridge.url", defaultUrl);
    return defaultUrl;
  });
  const [connectionMode, setConnectionMode] = useState<"simulator" | "real">(() => getSharedMixerSession(bridgeUrl).connection.state === "connected" ? "real" : "simulator");
  const [connection, setConnection] = useState<ConnectionSnapshot>(() => getSharedMixerSession(bridgeUrl).connection);
  const [mixerState, setMixerState] = useState<MixerState>({ updatedAt: 0, values: {} });
  const simulator = useMemo(() => new MR18SimulatorTransport(), []);
  const simulatorSession = useMemo(() => new AudioDeviceSession(new MR18Adapter(), simulator), [simulator]);
  const realSession = getSharedMixerSession(bridgeUrl);

  const session = connectionMode === "real" ? realSession : simulatorSession;
  const nativeAvailable = Boolean(getNativeUdpBridge());
  useEffect(() => {
    const offConnection = session.onConnection(setConnection);
    const offState = session.onState(setMixerState);
    return () => { offConnection(); offState(); if (session === simulatorSession) void session.disconnect(); };
  }, [session]);
  useEffect(() => {
    if (connection.state !== "connected") return;
    setChannels(prev => prev.map(channel => {
      const key = channel.id === 17 ? "usb:17" : `input:${channel.id}`;
      const fader = mixerState.values[`${key}:fader`];
      const mute = mixerState.values[`${key}:mute`];
      const pan = mixerState.values[`${key}:pan`];
      return { ...channel,
        ...(typeof fader === "number" ? { level: Math.round(fader * 100) } : {}),
        ...(typeof mute === "boolean" ? { muted: mute } : {}),
        ...(typeof pan === "number" ? { pan: Math.round((pan * 2 - 1) * 100) } : {}),
      };
    }));
  }, [connection.state, mixerState]);
  const connected = connection.state === "connected";
  const toggleSimulator = async () => {
    if (connected) { await session.disconnect(); return; }
    setConnectionMode("simulator");
    try { await simulatorSession.connect({ host: "127.0.0.1", timeoutMs: 1000 }); } catch { /* connection snapshot shows failure */ }
  };
  const connectRealMixer = async (host: string, port: number) => {
    setConnectionMode("real");
    window.localStorage.setItem("audeando.windowsBridge.url", bridgeUrl.trim());
    await simulatorSession.disconnect();
    const shared = getSharedMixerSession(bridgeUrl.trim());
    await shared.connect({ host, port, timeoutMs: 3500, reconnect: true });
  };
  const disconnectMixer = async () => { if (connectionMode === "real") await disconnectSharedMixer(); else await simulatorSession.disconnect(); };
  const visibleChannels = useMemo(() => {
    if (layer === "1–8") return channels.slice(0, 8);
    if (layer === "9–12") return channels.slice(8, 12);
    if (layer === "USB") return channels.filter(channel => channel.id === 17);
    return channels.filter(channel => channel.id <= 12 || channel.id === 17);
  }, [channels, layer]);
  const update = (id: number, key: "level" | "pan" | "muted" | "solo", value: number | boolean) => {
    setChannels(prev => prev.map(c => c.id === id ? { ...c, [key]: value } : c));
    if (!connected) return;
    const channel = id === 17 ? "usb:17" : `input:${id}`;
    if (key === "level" && typeof value === "number") void session.sendControl({ channel, control: "fader", value: value / 100 }).catch(() => undefined);
    if (key === "pan" && typeof value === "number") void session.sendControl({ channel, control: "pan", value: (value + 100) / 200 }).catch(() => undefined);
    if (key === "muted" && typeof value === "boolean") void session.sendControl({ channel, control: "mute", value }).catch(() => undefined);
    if (key === "solo" && typeof value === "boolean") void session.sendControl({ channel, control: "solo", value }).catch(() => undefined);
  };
  const current = channels[selected] ?? channels[0];

  const tabs = ["CANALES", "AUXILIARES", "EFECTOS", "ESCENAS"];
  const detailTabs = ["PREAMP", "GATE", "EQ", "COMP", "SENDS"];

  return (
    <div className="h-[100dvh] min-h-0 bg-[#090b0d] text-[#e9edf0] flex flex-col overflow-hidden selection:bg-[#d6b36a]/30">
      <header className="h-14 shrink-0 border-b border-white/[0.08] bg-[#111416] flex items-center justify-between px-3 md:px-5 gap-3 shadow-[0_4px_20px_#0003]">
        <div className="flex items-center gap-2 md:gap-4 min-w-0">
          <button onClick={() => navigate("/")} className="p-2 rounded-lg hover:bg-white/5 text-white/65" aria-label="Volver"><ArrowLeft size={17}/></button>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#d7b66f]/20 to-[#9e793a]/5 border border-[#d2a64f]/25 flex items-center justify-center text-[#d8b76c] shadow-[0_0_18px_#d2a64f08]"><AudioLines size={18}/></div>
            <div><div className="text-[12px] font-bold tracking-[0.18em]">AUDEANDO</div><div className="text-[9px] tracking-widest text-white/35">CONTROL DIGITAL</div></div>
          </div>
        </div>
        <div className="hidden sm:flex items-center rounded-full border border-white/10 bg-black/20 p-0.5"><button className="rounded-full px-3 py-1.5 text-[10px] font-medium bg-white/[0.08] text-white">AUDEANDO</button><button onClick={() => navigate("/records")} className="rounded-full px-3 py-1.5 text-[10px] text-white/45 hover:text-white hover:bg-white/[0.06] transition"><Disc3 size={12} className="inline mr-1.5"/>DELGADO RECORDS</button></div><button onClick={() => navigate("/records")} className="sm:hidden p-2 rounded-lg text-white/45 hover:bg-white/5" aria-label="Abrir Delgado Records"><Disc3 size={16}/></button><div className="flex items-center gap-1.5 shrink-0">
          <button onClick={() => void toggleSimulator()} className={`flex items-center gap-2 border rounded-full px-2.5 sm:px-3 py-1.5 text-[10px] transition-colors ${connected ? "border-emerald-500/30 text-emerald-300 bg-emerald-500/10" : "border-[#d2a64f]/25 text-[#d9b96f] bg-[#d2a64f]/[0.06] hover:bg-[#d2a64f]/[0.12]"}`} aria-label="Conectar o desconectar simulador"><span className={`w-1.5 h-1.5 rounded-full ${connected ? "bg-emerald-400" : "bg-amber-400"}`}/><span className="hidden sm:inline">{connected ? (connectionMode === "real" ? "MIXER REAL CONECTADO" : "SIMULADOR CONECTADO") : connection.state === "connecting" ? "CONECTANDO…" : connection.state === "error" ? (connectionMode === "real" ? "ERROR MIXER" : "ERROR SIMULADOR") : "SIMULACIÓN · NO CONECTADO"}</span><span className="sm:hidden">{connected ? (connectionMode === "real" ? "MIXER ON" : "SIM ON") : "SIM OFF"}</span><Wifi size={13}/></button><button onClick={() => setDiagnosticsOpen(true)} className="p-2 rounded hover:bg-white/5 text-[#d2a64f]/80" aria-label="Diagnóstico OSC" title="Diagnóstico OSC"><AudioLines size={17}/></button><button onClick={() => setConnectionPanel(true)} className="p-2 rounded hover:bg-white/5 text-white/45" aria-label="Información de conexión"><Settings2 size={17}/></button>
          <button className="hidden md:flex items-center gap-2 border border-white/10 rounded-md px-3 py-1.5 text-xs text-white/65"><Save size={13}/> {scene} <ChevronDown size={12}/></button>
          <button className="p-2 rounded hover:bg-white/5 text-white/55" aria-label="Ajustes"><Settings2 size={17}/></button>
          <button className="p-2 rounded hover:bg-white/5 text-white/55" aria-label="Más opciones"><MoreHorizontal size={18}/></button>
        </div>
      </header>

      <div className="h-11 shrink-0 border-b border-white/[0.07] flex items-center justify-between px-3 md:px-5 bg-[#101315] gap-2">
        <div className="flex items-center gap-2 min-w-0"><Radio size={15} className="text-[#d2a64f]"/><span className="text-xs font-medium">BEHRINGER XR12 · USB STEREO 17/18</span><span className="text-[10px] text-white/35 hidden sm:inline">Entradas · Buses · Main LR</span></div>
        <div className="flex gap-1 overflow-x-auto">
          {tabs.map(t => <button key={t} onClick={() => setSection(t)} className={`px-3 py-2 text-[10px] font-semibold tracking-wider rounded-sm whitespace-nowrap ${section===t ? "text-[#e2bd71] border-b-2 border-[#d2a64f] bg-white/[0.03]" : "text-white/40 hover:text-white/70"}`}>{t}</button>)}
        </div>
      </div>

      {section === "CANALES" || section === "AUXILIARES" ? (
        <>
          <div className="h-10 shrink-0 px-3 md:px-5 flex items-center justify-between border-b border-white/[0.06] bg-[#0e1113] gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {["1–8","9–12","USB","Todos"].map(l => <button key={l} onClick={() => setLayer(l)} className={`px-3 py-1.5 rounded text-[10px] font-medium whitespace-nowrap ${layer===l ? "bg-[#d2a64f]/15 text-[#d9b96f]" : "text-white/40 hover:bg-white/5"}`}><Layers3 size={12} className="inline mr-1.5"/>{l}</button>)}
            </div>
            <div className="flex items-center gap-2 text-[10px] text-white/35 shrink-0"><span className="hidden sm:inline">Vista</span><button className="p-1.5 hover:bg-white/5 rounded"><SlidersHorizontal size={14}/></button></div>
          </div>

          <main className="flex-1 min-h-0 overflow-x-auto xl:overflow-x-hidden overflow-y-hidden p-2 md:p-3 bg-[radial-gradient(ellipse_at_top,#1a2022_0%,#0b0d0f_60%)]">
            <div className="h-full min-h-0 flex min-w-max gap-2.5 pb-1 xl:grid xl:grid-cols-[repeat(14,minmax(0,1fr))] xl:min-w-0 xl:w-full xl:gap-1 xl:pb-0">
              {visibleChannels.map(channel => (
                <div key={channel.id} className={`w-[116px] sm:w-[128px] xl:w-auto xl:min-w-0 shrink-0 h-full min-h-0 flex flex-col rounded-xl border overflow-hidden transition-all shadow-[0_10px_24px_#0003] ${selected===channel.id-1 ? "border-[#d2a64f]/45 bg-gradient-to-b from-[#252a2b] via-[#1c2123] to-[#15191b] ring-1 ring-[#d2a64f]/10" : "border-white/[0.07] bg-gradient-to-b from-[#202526] via-[#191e20] to-[#141819] hover:border-white/[0.14]"}`}>
                  <button onClick={() => {setSelected(channel.id-1);setShowDetail(true);}} className="h-10 shrink-0 px-1 border-b border-white/[0.07] flex flex-col items-center justify-center gap-0.5 hover:bg-white/[0.025]">
                    <span className="text-[9px] tracking-wider text-white/35">{channel.short}</span>
                    <span className="text-[11px] font-semibold truncate max-w-full">{channel.name}</span>
                    <span className="w-5 h-[2px] rounded" style={{background:channel.color}}/>
                  </button>
                  <div className="h-6 shrink-0 flex justify-center gap-1 py-0.5 border-b border-white/[0.06]">
                    <button onClick={() => update(channel.id,"muted",!channel.muted)} aria-pressed={channel.muted} className={`w-7 h-5 rounded text-[8px] font-bold transition-all ${channel.muted ? "bg-red-500 text-white shadow-[0_0_8px_#ef444466] ring-1 ring-red-300/40" : "bg-[#282b2e] text-white/45 hover:bg-[#34383c]"}`}>MUTE</button>
                    <button onClick={() => update(channel.id,"solo",!channel.solo)} aria-pressed={channel.solo} className={`w-7 h-5 rounded text-[8px] font-bold transition-all ${channel.solo ? "bg-[#57b8ed] text-[#07131a] shadow-[0_0_8px_#38bdf866] ring-1 ring-sky-200/40" : "bg-[#282b2e] text-white/45 hover:bg-[#34383c]"}`}>SOLO</button>
                  </div>
                  <div className="h-4 shrink-0 px-1 flex justify-center">
                    <div className="flex gap-[2px] h-2 items-end">
                      {[0,1,2,3,4,5,6,7,8,9,10,11].map(n => { const meterLevel = channel.muted ? 0 : Math.round(channel.level / 100 * 24); const active = n < Math.round(meterLevel / 2); const color = n >= 10 ? "#ef6259" : n >= 8 ? "#e0b64e" : "#48b99b"; return <div key={n} className="w-[3px] h-full rounded-[1px]" style={{background:active?color:"#29302f",opacity:active?1:0.45,boxShadow:active&&n>=10?"0 0 4px #ef6259":"none"}}/>; })}
                    </div>
                  </div>
                  <div className="flex-1 min-h-0 relative flex gap-1 px-1.5 py-1 overflow-hidden">
                    <div className="w-[24px] shrink-0 flex flex-col justify-between py-2 text-[8px] leading-none font-mono text-white/50">
                      {["+10","+5","0","−5","−10","−20","−30","−50","−∞"].map(mark=><span key={mark} className="relative text-right">{mark}<i className="absolute right-[-5px] top-1/2 w-1 h-px bg-white/30"/></span>)}
                    </div>
                    <div className="flex-1 min-w-0 relative rounded-md bg-gradient-to-r from-[#101315] via-[#202629] to-[#101315] border border-white/[0.11] shadow-[inset_0_0_14px_#000b,0_0_0_1px_#0005]">
                      <div className="absolute inset-y-2 left-1/2 -translate-x-1/2 w-[9px] rounded-full bg-gradient-to-r from-[#080a0b] via-[#111719] to-[#080a0b] border border-[#465052]/70 shadow-[inset_0_0_5px_#000,0_0_2px_#71808044]"/>
                      <div className="absolute inset-y-3 left-1/2 -translate-x-1/2 w-[2px] rounded-full bg-[#303a3c]/70"/>
                      <div className="absolute inset-y-3 left-[calc(50%-14px)] w-1.5 flex flex-col justify-between pointer-events-none opacity-70"><i className="h-px bg-[#879194]"/><i className="h-px bg-[#596366]"/><i className="h-px bg-[#596366]"/><i className="h-px bg-[#879194]"/></div>
                      <div className="absolute inset-y-3 right-[calc(50%-14px)] w-1.5 flex flex-col justify-between pointer-events-none opacity-70"><i className="h-px bg-[#879194]"/><i className="h-px bg-[#596366]"/><i className="h-px bg-[#596366]"/><i className="h-px bg-[#879194]"/></div>\n                      {[0,1,2,3,4,5,6,7,8].map((tick,i)=><span key={tick} className="absolute left-1 right-1 h-px bg-white/[0.10]" style={{top:`${i*12.5}%`}}/>)}
                      <input aria-label={`Fader ${channel.name}`} type="range" min="0" max="100" value={channel.level} onChange={e=>update(channel.id,"level",Number(e.target.value))} className="vertical-fader relative z-10 w-8 h-full"/>
                    </div>
                    <div className="w-[14px] shrink-0 flex flex-col-reverse gap-[2px] rounded-[3px] bg-[#070809] border border-white/[0.07] p-[2px] overflow-hidden shadow-inner" aria-label="Medidor de señal de demostración; verde normal, amarillo alto, rojo pico" title="Medidor de demostración: verde normal · amarillo alto · rojo pico">
                      {Array.from({length:24},(_,n)=>{
                        const level=channel.muted || channel.level <= 0 ? 0 : Math.max(0,Math.min(24,Math.round(channel.level/100*24)));
                        const active=n<level; const color=n>=22?"#ef6259":n>=18?"#e0b64e":"#48b99b";
                        return <span key={n} className="flex-1 min-h-[1px] rounded-[1px]" style={{background:active?color:"#222729",opacity:active?1:0.48,boxShadow:active&&n>=22?"0 0 4px #ef6259":active&&n>=18?"0 0 3px #e0b64e":"none"}}/>;
                      })}
                    </div>
                  </div>
                  <div className="h-6 shrink-0 flex items-center justify-center border-t border-white/[0.08] bg-black/10 font-mono text-[10px] font-medium text-[#c6a45d] tracking-wide">{db(channel.level)} dB</div>
                  <div className="h-7 shrink-0 px-1.5 pt-1">
                    <div className="flex justify-between text-[7px] tracking-widest text-white/35 mb-0.5"><span>L</span><span> PAN </span><span>R</span></div>
                    <input aria-label={`Pan ${channel.name}`} type="range" min="-100" max="100" value={channel.pan} onChange={e=>update(channel.id,"pan",Number(e.target.value))} className="w-full accent-[#d2a64f] h-1"/>
                  </div>
                  <div className="h-7 shrink-0 grid grid-cols-2 border-t border-white/[0.07] bg-black/10">
                    <button onClick={()=>{setSelected(channel.id-1);setDetailTab("EQ");setShowDetail(true);}} className="py-1 text-[8px] text-white/40 hover:text-[#d2a64f] border-r border-white/[0.06]">EQ</button>
                    <button onClick={()=>{setSelected(channel.id-1);setDetailTab("SENDS");setShowDetail(true);}} className="py-1 text-[8px] text-white/40 hover:text-[#d2a64f]">SENDS</button>
                  </div>
                </div>
              ))}
              <div className="w-[88px] sm:w-[96px] xl:w-auto xl:min-w-0 h-full min-h-0 flex flex-col border border-[#d2a64f]/30 rounded-xl bg-gradient-to-b from-[#28231a] to-[#171512] overflow-hidden shadow-[0_12px_30px_#0005]">
                <div className="h-9 shrink-0 flex flex-col items-center justify-center border-b border-white/[0.07]"><span className="text-[9px] text-[#d2a64f]/60 tracking-wider">MASTER</span><span className="text-xs font-semibold">MAIN LR</span></div>
                <div className="h-6 shrink-0 flex justify-center py-0.5 border-b border-white/[0.06]"><button onClick={()=>setMasterMute(!masterMute)} aria-pressed={masterMute} className={`w-16 h-6 rounded text-[9px] font-bold transition-all ${masterMute?"bg-red-500 text-white shadow-[0_0_8px_#ef444466] ring-1 ring-red-300/40":"bg-[#282b2e] text-white/45 hover:bg-[#34383c]"}`}>MUTE</button></div>
                <div className="h-4 shrink-0 py-0.5 flex justify-center"><div className="flex gap-[2px] h-2 items-end">{Array.from({length:12},(_,n)=><div key={n} className="w-[3px] rounded-[1px]" style={{height:`${30+n*5}%`,background:n<8?"#4c9a8b":n<10?"#b5aa53":"#c95f4e"}}/>)}</div></div>
                <div className="flex-1 min-h-0 flex items-stretch justify-center gap-1 relative px-1">
                  <div className="w-4 shrink-0 relative flex flex-col justify-between py-2 text-[7px] font-mono text-white/35">{["10","5","0","-5","-10","-20","-30","-50","-∞"].map(mark=><span key={mark} className="text-right leading-none">{mark}</span>)}</div>
                  <div className="flex-1 relative flex justify-center py-2"><div className="absolute inset-y-2 w-[3px] bg-black rounded"/><input aria-label="Master" type="range" min="0" max="100" value={master} onChange={e=>setMaster(Number(e.target.value))} className="vertical-fader w-7 h-full relative z-10"/></div>
                  <div className="w-2.5 shrink-0 my-2 rounded-sm overflow-hidden bg-black relative border border-white/[0.04]"><div className="absolute inset-0 bg-gradient-to-t from-[#14834d] via-[#b4a629] to-[#c83c32] opacity-65"/><div className="absolute inset-x-0 bottom-0 bg-[#111315]" style={{height:`${100-Math.max(10,(master*2)%88)}%`}}/><div className="absolute inset-x-0 h-[2px] bg-white shadow-[0_0_4px_white]" style={{bottom:`${Math.max(10,(master*2)%88)}%`}}/></div>
                </div>
                <div className="h-4 shrink-0 text-center text-[9px] text-[#d2a64f] font-mono">{db(master)} dB</div><div className="h-6 shrink-0 px-1 pb-1"><div className="text-center text-[8px] text-white/25">STEREO</div></div><div className="h-6 shrink-0 border-t border-white/[0.07] py-1 text-center text-[8px] text-[#d2a64f]">LR</div>
              </div>
            </div>
          </main>
          <footer className="shrink-0 h-8 border-t border-white/[0.08] bg-[#111416] px-3 md:px-5 flex items-center justify-between text-[10px] text-white/40"><span><Mic2 size={12} className="inline mr-1.5"/>Canal seleccionado: {current.name}</span><span className="hidden sm:block">{connected ? (connectionMode === "real" ? "OSC · XR12 real · Control bidireccional" : "OSC · Simulador conectado · Estados sincronizados") : "Faders de demostración · Sin conexión"}</span><button onClick={()=>setShowDetail(true)} className="text-[#d2a64f] hover:text-white">Abrir canal <ChevronDown size={12} className="inline"/></button></footer>
        </>
      ) : (
        <section className="flex-1 flex items-center justify-center p-6"><div className="max-w-lg w-full border border-white/10 rounded-xl bg-[#191b1e] p-6 text-center"><div className="mx-auto w-12 h-12 rounded-xl bg-[#d2a64f]/10 text-[#d2a64f] flex items-center justify-center mb-4"><Zap size={20}/></div><h2 className="text-lg font-semibold mb-2">{section}</h2><p className="text-sm text-white/45">Esta sección está preparada en la navegación de AUDEANDO. La implementación funcional se realizará por etapas sobre el protocolo de la MR18.</p><button onClick={()=>setSection("CANALES")} className="mt-4 text-xs text-[#d2a64f]">Volver a la mezcladora</button></div></section>
      )}

      <OscDiagnosticPanel open={diagnosticsOpen} onClose={() => setDiagnosticsOpen(false)} onOpenConnection={() => { setDiagnosticsOpen(false); setConnectionPanel(true); }} session={realSession} connection={realSession.connection} />
      <ConnectionSetupPanel open={connectionPanel} onClose={() => setConnectionPanel(false)} snapshot={connection} nativeAvailable={nativeAvailable} bridgeUrl={bridgeUrl} onBridgeUrlChange={setBridgeUrl} onConnect={connectRealMixer} onDisconnect={disconnectMixer} />

      {showDetail && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={()=>setShowDetail(false)}>
          <div onClick={e=>e.stopPropagation()} className="w-full sm:max-w-4xl max-h-[92dvh] rounded-t-2xl sm:rounded-2xl border border-white/[0.09] bg-[#171b1d] shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10"><div><p className="text-[10px] tracking-widest text-white/35">{current.short} · DETALLE DEL CANAL</p><h2 className="text-base font-semibold">{current.name}</h2></div><button onClick={()=>setShowDetail(false)} className="p-2 rounded hover:bg-white/5 text-white/55"><X size={18}/></button></div>
            <div className="flex gap-1 overflow-x-auto px-3 pt-2 border-b border-white/10">{detailTabs.map(t=><button key={t} onClick={()=>setDetailTab(t)} className={`px-4 py-2.5 text-[10px] tracking-wider font-semibold whitespace-nowrap ${detailTab===t?"text-[#d2a64f] border-b-2 border-[#d2a64f]":"text-white/40"}`}>{t}</button>)}</div>
            <div className="p-4 sm:p-6 overflow-y-auto flex-1">
              {detailTab==="PREAMP" && <div className="grid sm:grid-cols-3 gap-4"><ControlCard title="Ganancia" value="0.0 dB" hint="Preamplificador"/><ControlCard title="Polaridad" value="Normal" hint="Invertir fase"/><ControlCard title="Filtro pasa-altos" value="OFF" hint="Low Cut"/></div>}
              {detailTab==="GATE" && <div className="grid sm:grid-cols-2 gap-4"><ControlCard title="Gate" value="OFF" hint="Puerta de ruido"/><ControlCard title="Threshold" value="-45 dB" hint="Umbral"/><ControlCard title="Attack" value="10 ms" hint="Ataque"/><ControlCard title="Release" value="250 ms" hint="Liberación"/></div>}
              {detailTab==="EQ" && <div><div className="h-52 rounded-lg border border-white/10 bg-[#111315] relative overflow-hidden mb-4"><svg viewBox="0 0 700 220" className="w-full h-full" preserveAspectRatio="none"><g stroke="rgba(255,255,255,.08)" strokeWidth="1">{Array.from({length:8},(_,i)=><line key={i} x1="0" y1={i*31} x2="700" y2={i*31}/>)}{Array.from({length:10},(_,i)=><line key={i} x1={i*77} y1="0" x2={i*77} y2="220"/>)}</g><path d="M0 110 C60 110 90 115 150 115 S220 75 280 70 S380 135 440 125 S560 100 700 110" fill="none" stroke="#d2a64f" strokeWidth="3"/><circle cx="280" cy="70" r="6" fill="#d2a64f"/></svg><div className="absolute top-3 left-3 text-[10px] text-white/35">EQ PARAMÉTRICO · 4 BANDAS</div></div><div className="grid grid-cols-2 md:grid-cols-4 gap-3">{["LOW","LOW MID","HIGH MID","HIGH"].map((band,i)=><ControlCard key={band} title={band} value={["80 Hz","250 Hz","2.5 kHz","12 kHz"][i]} hint="Frecuencia · Q · Gain"/>)} </div></div>}
              {detailTab==="COMP" && <div className="grid sm:grid-cols-2 gap-4"><ControlCard title="Compressor" value="OFF" hint="Dinámica"/><ControlCard title="Threshold" value="-18 dB" hint="Umbral"/><ControlCard title="Ratio" value="3:1" hint="Relación"/><ControlCard title="Attack / Release" value="10 / 100 ms" hint="Tiempo"/></div>}
              {detailTab==="SENDS" && <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">{Array.from({length:6},(_,i)=><ControlCard key={i} title={`BUS ${i+1}`} value="-∞ dB" hint="Enviar a auxiliar"/>)}</div>}
            </div>
            <div className="px-4 py-3 border-t border-white/10 flex justify-between text-[10px] text-white/30"><span>Modo de prueba · Parámetros simulados</span><button className="text-[#d2a64f]" onClick={()=>setShowDetail(false)}>Cerrar</button></div>
          </div>
        </div>
      )}
    </div>
  );
};

const ControlCard = ({title,value,hint}:{title:string;value:string;hint:string}) => (
  <div className="rounded-lg border border-white/10 bg-[#222528] p-4 min-h-[100px]"><div className="text-[10px] tracking-wider text-white/35 mb-2">{title}</div><div className="text-xl font-semibold text-[#e2bd71]">{value}</div><div className="text-[10px] text-white/35 mt-2">{hint}</div></div>
);
export default ControllerDemo;
