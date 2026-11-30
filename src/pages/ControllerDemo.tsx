import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Settings2, Wifi, SlidersHorizontal, Headphones, AudioLines } from "lucide-react";

const initialChannels = ["Entrada 1","Entrada 2","Entrada 3","Entrada 4","Entrada 5","Entrada 6","Entrada 7","Entrada 8","Entrada 9","Entrada 10","Entrada 11","Entrada 12","Entrada 13","Entrada 14","Entrada 15","Entrada 16","Aux 17","Aux 18"];

const ControllerDemo = () => {
  const navigate = useNavigate();
  const [levels, setLevels] = useState(initialChannels.map(() => 72));
  const [muted, setMuted] = useState(initialChannels.map(() => false));
  const [selected, setSelected] = useState(0);
  const updateLevel = (index: number, value: number) => setLevels(prev => prev.map((v, i) => i === index ? value : v));
  const toggleMute = (index: number) => setMuted(prev => prev.map((v, i) => i === index ? !v : v));

  return (
    <div className="min-h-[100dvh] bg-[#151719] text-white flex flex-col">
      <header className="border-b border-white/10 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate("/")} className="p-2 rounded hover:bg-white/10" aria-label="Volver"><ArrowLeft className="w-4 h-4"/></button>
          <div><div className="font-semibold tracking-widest text-sm">AUDEANDO</div><div className="text-[10px] text-white/45">MR18 · DEMOSTRACIÓN</div></div>
        </div>
        <div className="flex items-center gap-2 text-xs text-amber-300 border border-amber-300/20 bg-amber-300/5 rounded-full px-3 py-1.5"><span className="w-1.5 h-1.5 rounded-full bg-amber-300"/> Simulación · No conectado</div>
        <button className="p-2 rounded hover:bg-white/10" aria-label="Configuración"><Settings2 className="w-4 h-4"/></button>
      </header>
      <div className="px-4 sm:px-6 py-3 border-b border-white/10 flex flex-wrap gap-3 items-center justify-between">
        <div className="flex items-center gap-2 text-sm"><Wifi className="w-4 h-4 text-white/50"/> <span className="text-white/70">Midas MR18</span><span className="text-white/30">/</span><span className="text-white/40">18 canales</span></div>
        <div className="flex gap-2 text-xs">
          <button className="px-3 py-2 rounded bg-white/10 text-white">Canales</button><button className="px-3 py-2 rounded hover:bg-white/10 text-white/60">Auxiliares</button><button className="px-3 py-2 rounded hover:bg-white/10 text-white/60">Efectos</button><button className="px-3 py-2 rounded hover:bg-white/10 text-white/60">Escenas</button>
        </div>
      </div>
      <main className="flex-1 min-h-0 flex flex-col">
        <div className="px-4 sm:px-6 py-3 flex items-center justify-between">
          <div><h1 className="text-lg font-medium">Mezcladora</h1><p className="text-xs text-white/40">Vista de control · Faders interactivos de prueba</p></div>
          <div className="flex gap-2"><button className="border border-white/10 rounded px-3 py-2 text-xs text-white/60"><Headphones className="inline w-3.5 h-3.5 mr-1"/> Monitores</button><button className="border border-white/10 rounded px-3 py-2 text-xs text-white/60"><AudioLines className="inline w-3.5 h-3.5 mr-1"/> Vista</button></div>
        </div>
        <div className="flex-1 overflow-x-auto overflow-y-hidden px-3 pb-4">
          <div className="flex h-full min-w-max gap-1.5">
            {initialChannels.map((name, i) => (
              <div key={name} onClick={() => setSelected(i)} className={`w-[76px] sm:w-[86px] flex flex-col items-center border rounded-t-lg px-2 pt-2 pb-2 transition-colors ${selected === i ? "border-amber-400/50 bg-white/[0.07]" : "border-white/10 bg-white/[0.025]"}`}>
                <div className="w-full text-center text-[10px] text-white/45 mb-1">{String(i+1).padStart(2,"0")}</div>
                <div className="text-[11px] font-medium truncate w-full text-center mb-2">{name}</div>
                <div className="flex-1 flex items-center justify-center min-h-[160px] relative">
                  <div className="absolute h-full w-1 rounded-full bg-white/10"/>
                  <div className="absolute bottom-0 w-1 rounded-full bg-emerald-500/70" style={{height:`${levels[i]}%`}}/>
                  <input aria-label={`Nivel ${name}`} type="range" min="0" max="100" value={levels[i]} onChange={e => updateLevel(i, Number(e.target.value))} className="h-full w-8 appearance-none bg-transparent relative z-10" style={{writingMode:"vertical-lr",direction:"rtl"}}/>
                  <div className="absolute left-1/2 -translate-x-1/2 w-9 h-3 rounded-sm bg-slate-200 border border-slate-400 shadow" style={{bottom:`calc(${levels[i]}% - 6px)`}}/>
                </div>
                <div className="font-mono text-[10px] text-white/55 mb-2">{(levels[i]/100*10-10).toFixed(1)} dB</div>
                <button onClick={e => {e.stopPropagation();toggleMute(i);}} className={`w-full rounded text-[10px] py-1.5 font-semibold ${muted[i] ? "bg-red-500 text-white" : "bg-white/10 text-white/60 hover:bg-white/15"}`}>{muted[i] ? "MUTE" : "SIL"}</button>
                <button className="w-full mt-1 rounded text-[10px] py-1.5 bg-white/5 text-white/35 hover:bg-white/10">SOLO</button>
                <div className="mt-2 w-full border-t border-white/10 pt-2 text-[9px] text-white/30 text-center">PAN ·  C</div>
              </div>
            ))}
            <div className="w-[96px] flex flex-col items-center border border-amber-400/20 bg-amber-400/[0.04] rounded-t-lg px-2 pt-2">
              <div className="text-[10px] text-amber-300/60 mb-1">MASTER</div><div className="text-xs font-medium mb-2">Main LR</div>
              <div className="flex-1 flex items-center justify-center relative w-full"><div className="absolute h-full w-1 bg-white/10 rounded-full"/><div className="absolute bottom-0 h-[76%] w-1 bg-amber-400/60 rounded-full"/><div className="absolute bottom-[76%] w-10 h-3 bg-slate-200 rounded-sm border border-slate-400"/></div>
              <div className="font-mono text-[10px] text-amber-300/70 mb-2">0.0 dB</div><button className="w-full rounded py-1.5 text-[10px] bg-white/10 text-white/60">SIL</button><div className="w-full mt-1 rounded py-1.5 text-[10px] bg-white/5 text-white/30">SOLO</div>
            </div>
          </div>
        </div>
        <div className="border-t border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-white/40"><span><SlidersHorizontal className="inline w-3.5 h-3.5 mr-1"/> Canal seleccionado: {selected+1} · {initialChannels[selected]}</span><span>Los controles son visuales; aún no envían OSC a la MR18.</span></div>
      </main>
    </div>
  );
};
export default ControllerDemo;
