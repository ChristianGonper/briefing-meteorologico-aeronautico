import React from 'react';
import { EuropeanAirportMap } from '../components/EuropeanAirportMap';
import { Info } from 'lucide-react';

interface AirportMapViewProps {
  onSelectAirport: (icao: string) => void;
  selectedIcao: string;
}

export const AirportMapView: React.FC<AirportMapViewProps> = ({
  onSelectAirport,
  selectedIcao,
}) => {
  return (
    <div className="w-full flex flex-col gap-4">
      {/* View Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-xl font-bold text-[#10284E] flex items-center gap-2">
            <span>Red Europea de Aeropuertos</span>
            <span className="text-xs font-normal text-[#5D6F8A]">• Explorador de aeródromos y pistas</span>
          </h1>
          <p className="text-xs text-[#5D6F8A] mt-0.5">
            Busca por código OACI, ciudad o nombre, o selecciona un punto del mapa para abrir su ficha.
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-[#007F7A] bg-[#007F7A]/10 border border-[#007F7A]/30 px-3 py-1 rounded-full font-medium">
          <Info className="w-3.5 h-3.5" />
          <span>Catálogo europeo</span>
        </div>
      </div>

      {/* Main European Map Component */}
      <EuropeanAirportMap
        onSelectAirport={onSelectAirport}
        selectedIcao={selectedIcao}
      />

    </div>
  );
};
