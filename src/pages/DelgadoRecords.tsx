import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Disc3, FolderOpen, Globe2, Radio, Usb, Play, Pause, SkipBack, SkipForward, Volume2, ListMusic, Music2, Wifi, RadioTower, Plus, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";

type Track = { id: string; name: string; file: File; url: string };

const sourceCards = [
  { id: "pc", label: "MI PC", detail: "Biblioteca local", icon: FolderOpen },
  { id: "internet", label: "INTERNET", detail: "Streams & radios", icon: Globe2 },
  { id: "radio", label: "RADIO", detail: "Emisoras online", icon: RadioTower },
  { id: "usb", label: "USB XR12", detail: "Memoria en consola", icon: Usb },
] as const;

export default function DelgadoRecords() {
  const navigate = useNavigate();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [source, setSource] = useState<string>("pc");
  const [tracks, setTracks] = useState<Track[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(72);
  const [streamUrl, setStreamUrl] = useState("");
  const [streamName, setStreamName] = useState("Stream online");
  const [activeStream, setActiveStream] = useState<{url:string; name:string} | null>(null);
  const [notice, setNotice] = useState("Selecciona una fuente para comenzar");
  const [elapsed, setElapsed] = useState(0);
  const current = tracks[index];

  useEffect(() => { if (audioRef.current) audioRef.current.volume = volume / 100; }, [volume]);
  useEffect(() => { setPlaying(false); setElapsed(0); }, [source, index, activeStream]);
  const play = async () => {
    if (source === "usb") { setNotice("USB XR12: control real disponible cuando conectemos la consola."); return; }
    const audio = audioRef.current;
    if (!audio) return;
    try { await audio.play(); setPlaying(true); setNotice("Reproduciendo"); } catch { setNotice("No se pudo reproducir esta fuente. Comprueba el formato o la URL."); }
  };
  const pause = () => { audioRef.current?.pause(); setPlaying(false); };
  const addFiles = (files: FileList | null) => {
    if (!files) return;
    const added = Array.from(files).filter(file => file.type.startsWith("audio/")).map(file => ({ id: crypto.randomUUID(), name: file.name, file, url: URL.createObjectURL(file) }));
    setTracks(prev => [...prev, ...added]); setSource("pc"); setNotice(added.length ? added.length + " archivo(s) añadidos a la biblioteca local" : "No se detectaron archivos de audio compatibles");
    if (!tracks.length && added.length) setIndex(0);
  };
  const removeTrack = (id: string) => {
    setTracks(prev => { const track = prev.find(item => item.id === id); if (track) URL.revokeObjectURL(track.url); return prev.filter(item => item.id !== id); });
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
  const mediaName = source === "pc" ? current?.name : activeStream?.name || (source === "usb" ? "USB XR12" : "Sin fuente online");
  const format = (n: number) => { const m = Math.floor(n / 60); return m + ":" + String(Math.floor(n % 60)).padStart(2,"0"); };

  return <main className="min-h-[100dvh] bg-[#080a0c] text-white overflow-x-hidden">
    <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_50%_0%,rgba(201,157,75,0.13),transparent_55%)]"/>
    <header className="relative flex items-center justify-between px-5 md:px-10 py-5 border-b border-white/[0.07]">
      <button onClick={() => navigate("/browse")} className="flex items-center gap-2 text-white/50 hover:text-white text-sm"><ArrowLeft size={17}/> Volver a AUDEANDO</button>
      <div className="text-center"><div className="text-[11px] tracking-[0.36em] font-semibold text-[#d4b16b]">DELGADO RECORDS</div><div className="text-[9px] tracking-[0.25em] text-white/30 mt-1">AUDIO CONTROL STATION</div></div>
      <div className="flex items-center gap-2 text-[10px] tracking-wider text-white/40"><span className="w-2 h-2 rounded-full bg-emerald-400"/> PC READY</div>
    </header>
    <div className="relative max-w-7xl mx-auto px-4 md:px-8 py-7">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-7">
        <div><p className="text-[#c7a15b] text-xs tracking-[0.25em] mb-2">MULTI-SOURCE PLAYER</p><h1 className="text-3xl md:text-5xl font-light tracking-tight">Tu música. <span className="text-white/35">Un solo control.</span></h1><p className="text-white/45 mt-3 max-w-xl text-sm">Biblioteca local, streaming y reproducción USB de consola, reunidos en una estación de audio.</p></div>
        <div className="flex gap-2"><button onClick={() => document.getElementById("music-files")?.click()} className="rounded-xl border border-[#c7a15b]/30 bg-[#c7a15b]/10 text-[#e2c17d] px-4 py-3 text-sm hover:bg-[#c7a15b]/15"><Plus size={16} className="inline mr-2"/>Añadir música</button><input id="music-files" type="file" accept="audio/*" multiple className="hidden" onChange={e=>addFiles(e.target.files)}/></div>
      </div>
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-7">
        {sourceCards.map(card => { const Icon=card.icon; const selected=source===card.id; return <button key={card.id} onClick={()=>{setSource(card.id);setNotice(card.id==="usb"?"XR12 desconectada · Modo preparación":"Fuente seleccionada: "+card.label);}} className={`rounded-2xl p-4 md:p-5 text-left border transition-all ${selected?"border-[#c7a15b]/55 bg-[#c7a15b]/[0.09] shadow-[0_0_28px_rgba(199,161,91,0.07)]":"border-white/[0.07] bg-white/[0.025] hover:bg-white/[0.05]"}`}>
          <div className="flex justify-between items-start"><Icon className={selected?"text-[#d8b66e]":"text-white/45"} size={21}/>{card.id==="usb"&&<span className="text-[9px] rounded-full px-2 py-1 bg-amber-500/10 text-amber-300/70 border border-amber-500/15">EN ESPERA</span>}</div><div className="font-medium tracking-widest text-sm mt-4">{card.label}</div><div className="text-xs text-white/35 mt-1">{card.detail}</div>
        </button>})}
      </section>
      <div className="grid lg:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)] gap-5">
        <section className="rounded-3xl border border-white/[0.07] bg-[#111417]/80 p-5 md:p-7">
          <div className="flex items-center justify-between text-[10px] tracking-[0.2em] text-white/35"><span>NOW PLAYING</span><span className="flex items-center gap-2"><Wifi size={13}/> SOURCE · {source.toUpperCase()}</span></div>
          <div className="flex flex-col md:flex-row items-center gap-7 py-7">
            <div className="relative w-56 h-56 md:w-64 md:h-64 shrink-0 rounded-full bg-gradient-to-br from-[#282b2d] via-[#08090a] to-[#24282a] border border-white/10 shadow-[0_18px_65px_rgba(0,0,0,.65)] flex items-center justify-center">
              <div className={`absolute inset-3 rounded-full border border-white/[0.06] ${playing?"animate-[spin_5s_linear_infinite]":""}`}><div className="absolute inset-4 rounded-full border border-white/[0.04]"/><div className="absolute inset-8 rounded-full border border-white/[0.04]"/><div className="absolute inset-12 rounded-full border border-white/[0.04]"/></div>
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-[#d6b36d] via-[#a27a37] to-[#65471e] border border-[#f3d48b]/40 shadow-[0_0_35px_rgba(194,149,66,.25)] flex items-center justify-center z-10"><Disc3 size={42} className="text-[#16130d]"/></div>
              <div className="absolute bottom-5 text-[8px] tracking-[0.35em] text-white/25">DELGADO · RECORDS</div>
            </div>
            <div className="min-w-0 flex-1 text-center md:text-left"><div className="text-xs tracking-[0.2em] text-[#c7a15b] mb-3">{source==="usb"?"XR12 USB PLAYER":source==="pc"?"LOCAL LIBRARY":source==="radio"?"ONLINE RADIO":"INTERNET AUDIO"}</div><h2 className="text-2xl md:text-3xl font-light truncate">{mediaName || "Selecciona música"}</h2><p className="text-sm text-white/40 mt-2">{source==="pc"&&current?current.file.name:"DELGADO RECORDS · Audio source"}</p><div className="mt-6 flex items-center justify-center md:justify-start gap-3"><button onClick={previous} disabled={!tracks.length||source!=="pc"} className="p-3 text-white/45 hover:text-white disabled:opacity-20"><SkipBack/></button><button onClick={playing?pause:play} className="w-14 h-14 rounded-full bg-[#d2ae66] text-[#17130b] shadow-[0_0_28px_rgba(210,174,102,.22)] flex items-center justify-center hover:scale-105 transition"><span>{playing?<Pause size={23}/>:<Play size={23} fill="currentColor"/>}</span></button><button onClick={next} disabled={!tracks.length||source!=="pc"} className="p-3 text-white/45 hover:text-white disabled:opacity-20"><SkipForward/></button></div>
            <div className="mt-6 flex items-center gap-3"><Volume2 size={16} className="text-white/40"/><input type="range" min="0" max="100" value={volume} onChange={e=>setVolume(Number(e.target.value))} className="w-full accent-[#d2ae66]"/><span className="text-xs text-white/40 w-8">{volume}%</span></div>
          </div>
          </div>
          <div className="flex items-center gap-3 mt-2"><span className="text-xs text-white/35 tabular-nums">{format(elapsed)}</span><div className="h-1 flex-1 bg-white/10 rounded-full overflow-hidden"><div className="h-full bg-[#c7a15b] transition-all" style={{width: "0%"}}/></div><span className="text-xs text-white/35">--:--</span></div>
          <audio ref={audioRef} src={mediaUrl} onTimeUpdate={e=>setElapsed(e.currentTarget.currentTime)} onEnded={()=>{if(source==="pc")next();else setPlaying(false);}} onPause={()=>setPlaying(false)} onPlay={()=>setPlaying(true)} />
        <p className="text-xs text-white/35 mt-4">{notice}</p>
      </section>
      <section className="rounded-3xl border border-white/[0.07] bg-[#111417]/80 p-5 md:p-6">
        <div className="flex items-center justify-between mb-5"><div><p className="text-[10px] tracking-[0.2em] text-white/35">SOURCE SETUP</p><h3 className="text-lg font-light mt-1">Biblioteca & streaming</h3></div><ListMusic className="text-[#c7a15b]" size={19}/></div>
        {(source==="internet"||source==="radio")&&<div className="space-y-3 mb-5"><label className="block text-xs text-white/40">Nombre de la fuente<input value={streamName} onChange={e=>setStreamName(e.target.value)} placeholder="Radio / stream" className="mt-1 w-full rounded-lg bg-black/30 border border-white/10 px-3 py-2.5 text-sm text-white outline-none focus:border-[#c7a15b]/50"/></label><label className="block text-xs text-white/40">URL directa de audio<input value={streamUrl} onChange={e=>setStreamUrl(e.target.value)} placeholder="https://.../stream.mp3" className="mt-1 w-full rounded-lg bg-black/30 border border-white/10 px-3 py-2.5 text-sm text-white outline-none focus:border-[#c7a15b]/50"/></label><button onClick={loadStream} className="w-full rounded-lg bg-white/5 border border-white/10 py-2.5 text-sm hover:bg-white/10">Cargar stream</button><p className="text-[10px] text-white/30">Se requiere una URL de audio directa compatible con el navegador; algunos streams pueden bloquear reproducción por CORS.</p></div>}
        {source==="usb"&&<div className="rounded-xl p-4 border border-amber-500/15 bg-amber-500/[0.05] mb-5"><div className="flex gap-2 items-center text-amber-200/80 text-sm"><Usb size={17}/>USB de la XR12</div><p className="text-xs text-white/40 mt-2">La consola no está conectada ahora. Esta vista queda preparada; los comandos y el listado se integrarán después de validar el protocolo de control.</p></div>}
        <div className="flex items-center justify-between mb-3"><span className="text-xs text-white/45">{tracks.length} pistas locales</span><button onClick={()=>document.getElementById("music-files")?.click()} className="text-xs text-[#d2ae66] hover:text-white"><FolderOpen size={14} className="inline mr-1"/>Agregar</button></div>
        <div className="max-h-[300px] overflow-auto space-y-1">
          {tracks.length===0?<div className="rounded-xl border border-dashed border-white/10 p-7 text-center"><Music2 className="mx-auto text-white/25 mb-2" size={25}/><p className="text-sm text-white/40">Tu biblioteca está vacía</p><p className="text-xs text-white/25 mt-1">Agrega audio desde tu PC para probar el reproductor.</p></div>:tracks.map((track,i)=><div key={track.id} className={`flex items-center gap-2 rounded-lg px-3 py-2.5 ${index===i&&source==="pc"?"bg-[#c7a15b]/10 border border-[#c7a15b]/20":"hover:bg-white/[0.04]"}`}><button onClick={()=>{setIndex(i);setSource("pc");}} className="flex-1 min-w-0 text-left"><span className="block text-sm truncate">{track.name}</span><span className="text-[10px] text-white/30">Local file</span></button><button onClick={()=>removeTrack(track.id)} aria-label="Eliminar pista" className="text-white/25 hover:text-red-300 p-1"><Trash2 size={14}/></button></div>)}
        </div>
      </section>
      </div>
      <footer className="text-center text-[10px] text-white/20 tracking-[0.22em] mt-8">DELGADO RECORDS · AUDEANDO AUDIO SYSTEM</footer>
    </div>
  </main>;
}
