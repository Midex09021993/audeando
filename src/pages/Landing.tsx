import { useNavigate } from "react-router-dom";
import { AudioLines, ArrowRight, SlidersHorizontal, Radio, Waves } from "lucide-react";

const Landing = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-[100dvh] bg-background flex flex-col">
      <header className="px-5 sm:px-9 py-5 border-b border-border flex items-center justify-between">
        <div className="flex items-center gap-4">
          <span className="font-label text-foreground tracking-[0.18em]">AUDEANDO</span>
          <span className="hidden sm:block border-l border-border pl-4 text-xs text-muted-foreground">Control de audio profesional</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>Modo de prueba</span>
        </div>
      </header>

      <main className="flex-1 flex flex-col md:flex-row min-h-0">
        <section className="flex-1 min-h-[38vh] md:min-h-0 flex items-center justify-center p-8 sm:p-12 relative overflow-hidden">
          <div className="absolute inset-0 opacity-40" style={{ background: "radial-gradient(circle at center, hsl(var(--primary) / 0.12), transparent 58%)" }} />
          <div className="relative flex flex-col items-center gap-7">
            <div className="relative w-56 h-56 sm:w-72 sm:h-72 rounded-full border border-border flex items-center justify-center bg-background/60">
              {[0,1,2,3].map((ring) => <div key={ring} className="absolute rounded-full border border-border/70" style={{ inset: `${12 + ring * 11}%` }} />)}
              <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-full border border-primary/40 flex items-center justify-center bg-primary/5">
                <AudioLines className="w-12 h-12 sm:w-16 sm:h-16 text-primary" strokeWidth={1.2} />
              </div>
              <div className="absolute bottom-7 text-[10px] tracking-[0.25em] text-muted-foreground">AUDIO · CONTROL · LIVE</div>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground"><Waves className="w-4 h-4" /> Plataforma de control en desarrollo</div>
          </div>
        </section>

        <section className="w-full md:max-w-sm lg:max-w-md xl:max-w-lg border-t md:border-t-0 md:border-l border-border flex flex-col justify-center p-6 sm:p-8 lg:p-12">
          <div className="space-y-5 sm:space-y-6">
            <div>
              <p className="font-label mb-3">Bienvenido</p>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl tracking-tight mb-4">AUDEANDO</h1>
              <p className="text-muted-foreground leading-relaxed">Controla tu sonido. Gestiona tus consolas digitales desde una sola interfaz, intuitiva y diseñada para trabajar.</p>
            </div>
            <hr className="rule" />
            <div className="space-y-3">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">PRIMER EQUIPO</p>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 border border-border flex items-center justify-center"><SlidersHorizontal className="w-5 h-5" /></div>
                <div><p className="font-medium">Midas MR18</p><p className="text-xs text-muted-foreground">Mezcladora digital · 18 entradas</p></div>
              </div>
            </div>
            <div className="metadata-row"><span className="metadata-label">Sistema</span><span className="metadata-value">Audio profesional</span></div>
            <div className="metadata-row"><span className="metadata-label">Acceso</span><span className="metadata-value text-emerald-600">Prueba abierta</span></div>
            <div className="metadata-row"><span className="metadata-label">Conexión</span><span className="metadata-value">Interfaz de demostración</span></div>
            <button onClick={() => navigate("/browse")} className="btn-outline w-full justify-center py-4 mt-2">
              Entrar a AUDEANDO <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      </main>

      <footer className="px-5 sm:px-9 py-3 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-1 text-xs text-muted-foreground">
        <span>AUDEANDO · Control de audio profesional</span>
        <span className="flex items-center gap-2"><Radio className="w-3.5 h-3.5" /> Prototipo local · Sin conexión a consola</span>
      </footer>
    </div>
  );
};

export default Landing;
