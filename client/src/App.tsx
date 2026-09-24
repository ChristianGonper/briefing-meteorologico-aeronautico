import { useState, useEffect, useRef } from 'react';
import { SummaryView } from './views/SummaryView';
import { AirportMapView } from './views/AirportMapView';
import { AirportDetailView } from './views/AirportDetailView';
import { SynopticMapView } from './views/SynopticMapView';
import { AirportSelector } from './components/AirportSelector';
import { getTechnicalDetails, type TechnicalDetail } from './api/client';
import {
  Cloud,
  LayoutDashboard,
  Plane,
  Map as MapIcon,
  HelpCircle,
  X,
} from 'lucide-react';

export function App() {
  const [activeTab, setActiveTab] = useState<'resumen' | 'aeropuertos' | 'mapas'>('resumen');
  const [originIcao, setOriginIcao] = useState('LEBL');
  const [destinationIcao, setDestinationIcao] = useState('LFPG');
  const [selectedDetailIcao, setSelectedDetailIcao] = useState<string | null>(null);

  // UTC clock state
  const [utcTime, setUtcTime] = useState('');
  const [utcDate, setUtcDate] = useState('');

  // Info modal state
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [techDetails, setTechDetails] = useState<TechnicalDetail | null>(null);
  const infoButtonRef = useRef<HTMLButtonElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  // Update clock
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const hours = String(now.getUTCHours()).padStart(2, '0');
      const minutes = String(now.getUTCMinutes()).padStart(2, '0');
      setUtcTime(`UTC ${hours}:${minutes}`);

      const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
      const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
      const dName = days[now.getUTCDay()];
      const dNum = now.getUTCDate();
      const mName = months[now.getUTCMonth()];
      const year = now.getUTCFullYear();
      setUtcDate(`${dName}, ${dNum} ${mName} ${year}`);
    };
    updateTime();
    const interval = setInterval(updateTime, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleOpenDetail = (icao: string) => {
    setSelectedDetailIcao(icao);
    setActiveTab('aeropuertos');
  };

  const handleSwapAirports = () => {
    const temp = originIcao;
    setOriginIcao(destinationIcao);
    setDestinationIcao(temp);
  };

  const handleOpenInfo = async () => {
    setShowInfoModal(true);
    if (!techDetails) {
      try {
        const details = await getTechnicalDetails();
        setTechDetails(details);
      } catch (err) {
        console.error('Failed loading tech details:', err);
      }
    }
  };

  // Contención de foco (focus trap) y restitución de foco al botón disparador
  useEffect(() => {
    if (!showInfoModal) return;

    const focusableSelector = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
    const focusableElements = modalRef.current?.querySelectorAll<HTMLElement>(focusableSelector);
    if (focusableElements && focusableElements.length > 0) {
      focusableElements[0].focus();
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowInfoModal(false);
        return;
      }

      if (e.key === 'Tab') {
        const focusables = modalRef.current?.querySelectorAll<HTMLElement>(focusableSelector);
        if (!focusables || focusables.length === 0) return;

        const firstElement = focusables[0];
        const lastElement = focusables[focusables.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === firstElement) {
            e.preventDefault();
            lastElement.focus();
          }
        } else {
          if (document.activeElement === lastElement) {
            e.preventDefault();
            firstElement.focus();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      infoButtonRef.current?.focus();
    };
  }, [showInfoModal]);

  return (
    <div className="min-h-screen bg-[#F5F8FC] flex flex-col text-[#10284E] antialiased">
      {/* Top Application Header */}
      <header className="w-full bg-white border-b border-[#D9E3F0] sticky top-0 z-50 shadow-[0_1px_2px_0_rgba(16,40,78,0.03)]">
        <div className="max-w-[1520px] mx-auto px-4 sm:px-6 min-h-14 flex flex-wrap items-center justify-between gap-y-1 py-1 lg:flex-nowrap lg:py-0">
          {/* Brand Logo & Tagline */}
          <div className="order-1 flex items-center gap-3">
            <button
              type="button"
              className="flex items-center gap-2 cursor-pointer bg-transparent border-none p-0 text-left focus:outline-none focus:ring-2 focus:ring-[#255EA8] rounded-lg"
              onClick={() => { setActiveTab('resumen'); setSelectedDetailIcao(null); }}
              aria-label="Ir a inicio (AeroLab SkyBrief)"
            >
              <div className="w-8 h-8 rounded-lg bg-[#10284E] text-white flex items-center justify-center shadow-xs">
                <Cloud className="w-4 h-4 text-cyan-300" />
              </div>
              <div className="flex items-baseline gap-1">
                <span className="font-bold text-lg text-[#10284E] tracking-tight">AeroLab</span>
                <span className="font-semibold text-lg text-[#255EA8] tracking-tight">SkyBrief</span>
              </div>
            </button>

            <span className="hidden 2xl:inline-block text-[#D9E3F0] text-sm">|</span>
            <span className="hidden 2xl:inline-block text-xs text-[#5D6F8A] font-medium">
              Información meteorológica para la aviación europea
            </span>
          </div>

          {/* Center Navigation Bar */}
          <nav className="order-3 flex h-11 w-full items-center justify-center gap-1 sm:gap-2 lg:order-2 lg:h-14 lg:w-auto" aria-label="Vistas principales">
            <button
              onClick={() => {
                setActiveTab('resumen');
                setSelectedDetailIcao(null);
              }}
              className={`h-full px-3 sm:px-4 flex items-center gap-2 border-b-2 text-xs sm:text-sm font-semibold transition-all ${
                activeTab === 'resumen'
                  ? 'border-[#255EA8] text-[#255EA8]'
                  : 'border-transparent text-[#5D6F8A] hover:text-[#10284E]'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>Resumen</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('aeropuertos');
              }}
              className={`h-full px-3 sm:px-4 flex items-center gap-2 border-b-2 text-xs sm:text-sm font-semibold transition-all ${
                activeTab === 'aeropuertos'
                  ? 'border-[#255EA8] text-[#255EA8]'
                  : 'border-transparent text-[#5D6F8A] hover:text-[#10284E]'
              }`}
            >
              <Plane className="w-4 h-4" />
              <span>Aeropuertos</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('mapas');
                setSelectedDetailIcao(null);
              }}
              className={`h-full px-3 sm:px-4 flex items-center gap-2 border-b-2 text-xs sm:text-sm font-semibold transition-all ${
                activeTab === 'mapas'
                  ? 'border-[#255EA8] text-[#255EA8]'
                  : 'border-transparent text-[#5D6F8A] hover:text-[#10284E]'
              }`}
            >
              <MapIcon className="w-4 h-4" />
              <span>Mapas</span>
            </button>
          </nav>

          {/* Right Clock and Actions */}
          <div className="order-2 flex items-center gap-2 lg:order-3">
            {/* UTC Clock pill */}
            <div className="flex items-center gap-2 bg-[#F5F8FC] border border-[#D9E3F0] px-2.5 py-1 rounded-lg">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#007F7A]" />
              </span>
              <span className="font-mono-aero font-bold text-xs text-[#10284E]">
                {utcTime || '--:-- UTC'}
              </span>
              {utcDate && (
                <span className="hidden 2xl:inline-block text-[11px] text-[#5D6F8A]">
                  {utcDate}
                </span>
              )}
            </div>

            {/* Help / Methodology */}
            <button
              ref={infoButtonRef}
              type="button"
              onClick={handleOpenInfo}
              className="p-1.5 rounded-lg text-[#5D6F8A] hover:text-[#255EA8] hover:bg-[#F5F8FC] transition-colors focus:ring-2 focus:ring-[#255EA8]"
              title="Metodología y fuentes contrastadas"
              aria-label="Metodología y fuentes contrastadas"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-[1520px] w-full mx-auto p-4 sm:p-6">
        <section aria-label="Seleccionar ruta" className="mb-5 flex flex-wrap items-end gap-3 rounded-xl border border-[#D9E3F0] bg-white p-4 shadow-sm">
          <AirportSelector label="Origen" icao={originIcao} excludedIcao={destinationIcao} onSelect={setOriginIcao} />
          <button type="button" onClick={handleSwapAirports} aria-label="Intercambiar origen y destino" className="min-h-11 rounded-lg border border-[#B9C9DD] px-4 text-sm font-semibold text-[#255EA8] hover:bg-[#E8F1FC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#255EA8]">⇄</button>
          <AirportSelector label="Destino" icao={destinationIcao} excludedIcao={originIcao} onSelect={setDestinationIcao} />
        </section>
        {activeTab === 'resumen' && (
          <SummaryView
            originIcao={originIcao}
            destinationIcao={destinationIcao}
            onSwapAirports={handleSwapAirports}
            onSelectAirportDetail={handleOpenDetail}
            onNavigateToSynoptic={() => {
              setActiveTab('mapas');
              setSelectedDetailIcao(null);
            }}
          />
        )}

        {activeTab === 'aeropuertos' && (
          selectedDetailIcao ? (
            <AirportDetailView
              icao={selectedDetailIcao}
              onBackToAirports={() => setSelectedDetailIcao(null)}
              onOpenInMap={() => setSelectedDetailIcao(null)}
            />
          ) : (
            <AirportMapView
              onSelectAirport={(icao) => setSelectedDetailIcao(icao)}
              selectedIcao={selectedDetailIcao || originIcao}
            />
          )
        )}

        {activeTab === 'mapas' && (
          <SynopticMapView
            originIcao={originIcao}
            destinationIcao={destinationIcao}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="w-full bg-white border-t border-[#D9E3F0] py-4 text-xs text-[#5D6F8A]">
        <div className="max-w-[1520px] mx-auto px-4 sm:px-6 flex items-center justify-between flex-wrap gap-2">
          <span className="font-semibold text-[#10284E]">AeroLab SkyBrief</span>
          <button type="button" onClick={handleOpenInfo} className="rounded px-2 py-1 font-medium text-[#255EA8] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#255EA8]">Fuentes y método</button>
        </div>
      </footer>

      {/* Methodology & Attribution Modal */}
      {showInfoModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
          className="fixed inset-0 z-50 bg-[#10284E]/40 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            ref={modalRef}
            className="bg-white rounded-2xl border border-[#D9E3F0] max-w-2xl w-full p-6 shadow-xl flex flex-col gap-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[#D9E3F0] pb-3">
              <div className="flex items-center gap-2">
                <Cloud className="w-5 h-5 text-[#255EA8]" />
                <h3 id="modal-title" className="font-bold text-base text-[#10284E]">
                  AeroLab SkyBrief • Metodología y Fuentes
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowInfoModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-[#5D6F8A] transition-colors focus:ring-2 focus:ring-[#255EA8]"
                aria-label="Cerrar ventana modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-[#10284E] leading-relaxed flex flex-col gap-3">
              <p>
                <strong>Datos y tiempos:</strong> METAR y TAF son partes actuales de Aviation Weather Center. Los mapas y perfiles proceden de episodios ERA5 fechados y preparados localmente; sus horas no son las de los partes actuales.
              </p>
              {techDetails?.texto && <p><strong>Cálculo y alcance:</strong> {techDetails.texto}</p>}

              {techDetails?.metodo && Object.entries(techDetails.metodo).map(([id, metodo]) => (
                <details key={id} className="rounded-xl border border-[#D9E3F0] bg-[#F5F8FC] p-3">
                  <summary className="cursor-pointer font-semibold text-[#10284E]">{metodo.nombre || id}</summary>
                  <div className="mt-2 flex flex-col gap-1 text-[#5D6F8A]">
                    <p><strong>Expresión:</strong> {metodo.expresion} ({metodo.unidad})</p>
                    <p><strong>Ámbito:</strong> {metodo.ambito}</p>
                    <p><strong>Categorías:</strong> {metodo.cortes}</p>
                    <p><strong>Límite:</strong> {metodo.limite}</p>
                  </div>
                </details>
              ))}

              {techDetails?.atribucion && (
                <div className="bg-[#F5F8FC] p-3 rounded-xl border border-[#D9E3F0] flex flex-col gap-1 mt-2">
                  <div className="font-bold text-[11px] text-[#5D6F8A] uppercase">Fuentes contrastadas:</div>
                  {techDetails.atribucion.map((a, i) => (
                    <div key={i} className="text-[11px] text-[#5D6F8A]">• {a}</div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-[#D9E3F0]">
              <button
                type="button"
                autoFocus
                onClick={() => setShowInfoModal(false)}
                className="px-4 py-2 bg-[#255EA8] hover:bg-[#10284E] text-white text-xs font-semibold rounded-lg transition-colors focus:ring-2 focus:ring-[#255EA8]"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
