import { useEffect, useId, useRef, useState } from 'react';
import { searchAirports, type AirportHeader } from '../api/client';

type CatalogResponse = { aeropuertos: AirportHeader[]; total: number; estado: string };

interface AirportSelectorProps {
  label: string;
  icao: string;
  excludedIcao: string;
  onSelect: (icao: string) => void;
}

export function AirportSelector({ label, icao, excludedIcao, onSelect }: AirportSelectorProps) {
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<AirportHeader[]>([]);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!open) return;
    let current = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError(false);
      searchAirports(query.trim(), 50)
        .then((response: CatalogResponse) => {
          if (!current) return;
          setResults(response.aeropuertos.filter((airport) => airport.oaci !== excludedIcao));
          setActive(0);
        })
        .catch(() => { if (current) setError(true); })
        .finally(() => { if (current) setLoading(false); });
    }, query ? 180 : 0);
    return () => { current = false; window.clearTimeout(timer); };
  }, [open, query, excludedIcao]);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  const choose = (airport: AirportHeader) => {
    onSelect(airport.oaci);
    setQuery('');
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative min-w-0 flex-1">
      <label htmlFor={id} className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-[#5D6F8A]">{label}</label>
      <input
        id={id}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={`${id}-results`}
        aria-activedescendant={open && results[active] ? `${id}-option-${active}` : undefined}
        aria-describedby={`${id}-hint`}
        autoComplete="off"
        value={open ? query : icao}
        placeholder="OACI, nombre o ciudad"
        className="w-full min-h-11 rounded-lg border border-[#B9C9DD] bg-white px-3 text-sm font-semibold text-[#10284E] shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#255EA8]"
        onFocus={() => { setOpen(true); setQuery(''); }}
        onChange={(event) => { setQuery(event.target.value); setResults([]); setOpen(true); }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') { setOpen(false); event.currentTarget.blur(); }
          if (!open || !results.length) return;
          if (event.key === 'ArrowDown') { event.preventDefault(); setActive((value) => (value + 1) % results.length); }
          if (event.key === 'ArrowUp') { event.preventDefault(); setActive((value) => (value - 1 + results.length) % results.length); }
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) { event.preventDefault(); choose(results[active]); }
        }}
      />
      <span id={`${id}-hint`} className="sr-only">Escribe para buscar en el catálogo. Usa las flechas y Intro para elegir; Escape cierra la lista.</span>
      {open && (
        <div className="absolute z-40 mt-1 w-full min-w-64 overflow-hidden rounded-xl border border-[#D9E3F0] bg-white shadow-xl">
          <ul id={`${id}-results`} role="listbox" aria-label={`Resultados para ${label.toLowerCase()}`} className="max-h-72 overflow-y-auto py-1">
            {results.map((airport, index) => (
              <li key={airport.oaci} id={`${id}-option-${index}`} role="option" aria-selected={index === active}>
                <button
                  type="button"
                  tabIndex={-1}
                  className={`flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left text-sm ${index === active ? 'bg-[#E8F1FC]' : 'hover:bg-[#F5F8FC]'}`}
                  onPointerEnter={() => setActive(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(airport)}
                >
                  <span className="font-mono font-bold text-[#255EA8]">{airport.oaci}</span>
                  <span className="min-w-0"><span className="block truncate font-medium text-[#10284E]">{airport.nombre}</span><span className="block truncate text-xs text-[#5D6F8A]">{[airport.ciudad, airport.pais].filter(Boolean).join(' · ')}</span></span>
                </button>
              </li>
            ))}
            {!loading && !error && results.length === 0 && <li className="px-3 py-3 text-sm text-[#5D6F8A]">No hay aeropuertos para esta búsqueda.</li>}
            {loading && <li className="px-3 py-3 text-sm text-[#5D6F8A]">Buscando aeropuertos…</li>}
            {error && <li className="px-3 py-3 text-sm text-red-700">No se pudo consultar el catálogo.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
