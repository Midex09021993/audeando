import { Network, Smartphone, Wifi, X } from "lucide-react";

type Props = { open: boolean; onClose: () => void };

export default function ConnectionSetupPanel({ open, onClose }: Props) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-md flex items-center justify-center p-3 sm:p-5" onClick={onClose}>
      <section onClick={(event) => event.stopPropagation()} className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#1b1e21] shadow-2xl overflow-hidden">
        <header className="flex items-center justify-between p-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#d2a64f]/10 border border-[#d2a64f]/20 flex items-center justify-center text-[#d2a64f]"><Network size={19}/></div>
            <div><p className="text-[10px] tracking-widest text-white/40">AUDEANDO LINK</p><h2 className="font-semibold">Conexión con consola</h2></div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-white/5 text-white/50" aria-label="Cerrar"><X size={18}/></button>
        </header>
        <div className="p-4 sm:p-5 space-y-4">
          <div className="rounded-xl border border-[#d2a64f]/20 bg-[#d2a64f]/[0.05] p-3 flex gap-3">
            <Smartphone className="text-[#d2a64f] shrink-0" size={18}/>
            <div><p className="text-sm font-medium">Diseñado para iPad</p><p className="text-xs text-white/50 mt-1">Safari o acceso directo en pantalla de inicio. iPad y MR18 deben estar en la misma red local.</p></div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#121416] p-4">
            <div className="flex items-center gap-2 text-amber-300"><span className="w-2 h-2 rounded-full bg-amber-400"/><span className="text-sm font-medium">Bridge local pendiente</span></div>
            <p className="text-xs text-white/45 mt-2 leading-relaxed">La conexión real necesita AUDEANDO Bridge en un PC de la red. Esta primera etapa no conecta ni envía órdenes a la consola.</p>
          </div>
          <div className="space-y-2 text-xs text-white/50">
            <p className="font-medium text-white/70">Conexión prevista</p>
            <p><span className="text-[#d2a64f] mr-2">01</span> MR18 y PC Bridge en la red.</p>
            <p><span className="text-[#d2a64f] mr-2">02</span> iPad conectado al mismo Wi-Fi.</p>
            <p><span className="text-[#d2a64f] mr-2">03</span> AUDEANDO enlaza y verifica la MR18.</p>
          </div>
          <button onClick={onClose} className="w-full h-12 rounded-xl bg-gradient-to-b from-[#d9b96f] to-[#b88b3c] text-[#171717] font-semibold text-sm">Entendido</button>
          <p className="text-[10px] text-center text-white/25">Primera etapa · Comprobación segura · Sin control activo</p>
        </div>
      </section>
    </div>
  );
}
