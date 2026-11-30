import { Component, ErrorInfo, ReactNode } from "react";

type Props = { children: ReactNode };
type State = { hasError: boolean; error: Error | null };

class ControllerErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[AUDEANDO Controller runtime error]", error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    const error = this.state.error;
    return (
      <main className="min-h-[100dvh] bg-[#101214] text-[#e7e9eb] flex items-center justify-center p-5">
        <section className="max-w-xl w-full rounded-xl border border-red-500/25 bg-[#181a1d] p-6">
          <div className="text-xs tracking-[0.18em] text-red-400 font-semibold mb-3">AUDEANDO · ERROR DE INTERFAZ</div>
          <h1 className="text-xl font-semibold mb-2">No se pudo cargar la consola</h1>
          <p className="text-sm text-white/55 mb-4">
            La interfaz encontró un error. Esta pantalla evita que el navegador quede en blanco y muestra el detalle para poder corregirlo.
          </p>
          <div className="rounded-md bg-black/30 border border-white/10 p-3 text-xs font-mono text-red-200/80 break-words mb-4">
            {error?.message || "Error desconocido"}
          </div>
          {error?.stack && (
            <details className="mb-5 text-xs text-white/45">
              <summary className="cursor-pointer hover:text-white/70">Ver stack técnico</summary>
              <pre className="mt-2 whitespace-pre-wrap break-words max-h-48 overflow-auto">{error.stack}</pre>
            </details>
          )}
          <button
            onClick={() => window.location.reload()}
            className="w-full rounded-md bg-[#d2a64f] text-[#171717] font-semibold text-sm py-2.5 hover:bg-[#e2bd71]"
          >
            Recargar AUDEANDO
          </button>
        </section>
      </main>
    );
  }
}

export default ControllerErrorBoundary;
