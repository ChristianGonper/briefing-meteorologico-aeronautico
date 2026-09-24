import React from 'react';

interface LandmarkBadgeProps {
  icao: string;
  name: string;
  className?: string;
  aspect?: 'square' | 'wide';
}

export const LandmarkBadge: React.FC<LandmarkBadgeProps> = ({
  icao,
  name,
  className = '',
  aspect = 'square',
}) => {
  const code = icao.toUpperCase();

  // Vector graphics tailored for key European aerodromes
  const renderLandmarkSvg = () => {
    switch (code) {
      case 'LEBL': // Barcelona (Sagrada Família spires & Montjuïc/Mediterranean horizon)
        return (
          <svg viewBox="0 0 200 140" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="leblSky" x1="0" y1="0" x2="0" y2="140" gradientUnits="userSpaceOnUse">
                <stop stopColor="#E6F0FA" />
                <stop offset="0.6" stopColor="#D2E4F6" />
                <stop offset="1" stopColor="#F5F8FC" />
              </linearGradient>
              <linearGradient id="leblStone" x1="100" y1="30" x2="100" y2="140" gradientUnits="userSpaceOnUse">
                <stop stopColor="#31476E" />
                <stop offset="1" stopColor="#10284E" />
              </linearGradient>
            </defs>
            <rect width="200" height="140" fill="url(#leblSky)" />
            {/* Montjuic outline */}
            <path d="M0 120 Q50 95 120 115 Q170 125 200 110 L200 140 L0 140 Z" fill="#BCCEE3" opacity="0.4" />
            {/* Sagrada Familia silhouette */}
            <path
              d="M75 140 L75 75 L80 50 L84 25 L88 50 L92 75 L92 140 Z
                 M94 140 L94 65 L98 40 L102 15 L106 40 L110 65 L110 140 Z
                 M112 140 L112 70 L116 45 L120 20 L124 45 L128 70 L128 140 Z
                 M130 140 L130 80 L134 58 L138 35 L142 58 L146 80 L146 140 Z"
              fill="url(#leblStone)"
            />
            {/* Tower bridges & details */}
            <rect x="80" y="60" width="12" height="3" fill="#D2E4F6" />
            <rect x="98" y="50" width="12" height="3" fill="#D2E4F6" />
            <rect x="116" y="55" width="12" height="3" fill="#D2E4F6" />
            <rect x="134" y="68" width="12" height="3" fill="#D2E4F6" />
            {/* Torre Glories silhouette in background */}
            <path d="M45 140 C45 100 48 85 55 85 C62 85 65 100 65 140 Z" fill="#255EA8" opacity="0.5" />
          </svg>
        );

      case 'LFPG': // Paris (Eiffel Tower & Seine river mist)
        return (
          <svg viewBox="0 0 200 140" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="lfpgSky" x1="0" y1="0" x2="0" y2="140" gradientUnits="userSpaceOnUse">
                <stop stopColor="#EBF1F8" />
                <stop offset="0.7" stopColor="#D9E4F0" />
                <stop offset="1" stopColor="#C9D8E8" />
              </linearGradient>
              <linearGradient id="lfpgTower" x1="100" y1="10" x2="100" y2="140" gradientUnits="userSpaceOnUse">
                <stop stopColor="#2A4263" />
                <stop offset="1" stopColor="#10284E" />
              </linearGradient>
            </defs>
            <rect width="200" height="140" fill="url(#lfpgSky)" />
            {/* Distant Parisian rooftops */}
            <path d="M0 130 L20 126 L40 128 L60 122 L80 127 L130 125 L160 123 L200 128 L200 140 L0 140 Z" fill="#BCCEE3" opacity="0.5" />
            {/* Eiffel Tower silhouette */}
            <path
              d="M98 12 L102 12 L103 45 L108 80 L118 140 L108 140 L104 105 L96 105 L92 140 L82 140 L92 80 L97 45 Z"
              fill="url(#lfpgTower)"
            />
            {/* Arch opening at base */}
            <path d="M92 140 Q100 115 108 140 Z" fill="#C9D8E8" />
            {/* Observation decks */}
            <rect x="94" y="55" width="12" height="3" rx="1" fill="#FFFFFF" opacity="0.8" />
            <rect x="90" y="85" width="20" height="4" rx="1" fill="#FFFFFF" opacity="0.8" />
            {/* Arc de Triomphe in background */}
            <path d="M25 140 L25 110 L45 110 L45 140 L39 140 L39 122 Q35 118 31 122 L31 140 Z" fill="#255EA8" opacity="0.4" />
          </svg>
        );

      case 'LEMD': // Madrid (Puerta de Alcalá)
        return (
          <svg viewBox="0 0 200 140" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="lemdSky" x1="0" y1="0" x2="0" y2="140" gradientUnits="userSpaceOnUse">
                <stop stopColor="#F5F8FC" />
                <stop offset="0.5" stopColor="#E2ECF7" />
                <stop offset="1" stopColor="#CEDDF0" />
              </linearGradient>
            </defs>
            <rect width="200" height="140" fill="url(#lemdSky)" />
            {/* Sierra de Guadarrama profile */}
            <path d="M0 110 Q40 85 80 100 Q130 80 200 105 L200 140 L0 140 Z" fill="#CBDDF2" opacity="0.5" />
            {/* Puerta de Alcalá structure */}
            <path
              d="M40 140 L40 75 L160 75 L160 140 L148 140 L148 95 Q140 88 132 95 L132 140 L118 140 L118 95 Q110 88 102 95 L102 140 L88 140 L88 95 Q80 88 72 95 L72 140 L58 140 L58 95 Q50 88 42 95 L42 140 Z"
              fill="#10284E"
            />
            {/* Pediment & sculptures */}
            <polygon points="70,75 100,55 130,75" fill="#255EA8" />
          </svg>
        );

      case 'EGLL': // London (Big Ben / Elizabeth Tower & Westminster)
        return (
          <svg viewBox="0 0 200 140" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="egllSky" x1="0" y1="0" x2="0" y2="140" gradientUnits="userSpaceOnUse">
                <stop stopColor="#F0F4F8" />
                <stop offset="1" stopColor="#D4DFEB" />
              </linearGradient>
            </defs>
            <rect width="200" height="140" fill="url(#egllSky)" />
            {/* Westminster skyline */}
            <path d="M0 135 L60 135 L60 100 L75 100 L75 135 L120 135 L200 135 L200 140 L0 140 Z" fill="#B8CCE0" opacity="0.6" />
            {/* Elizabeth Tower */}
            <path d="M85 140 L85 50 L83 45 L90 20 L95 10 L100 20 L107 45 L105 50 L105 140 Z" fill="#10284E" />
            {/* Clock face */}
            <circle cx="95" cy="40" r="4.5" fill="#FFFFFF" />
            <circle cx="95" cy="40" r="1.5" fill="#10284E" />
            {/* London Eye wheel subtle wireframe */}
            <circle cx="150" cy="90" r="30" stroke="#255EA8" strokeWidth="2" strokeDasharray="3 3" opacity="0.4" />
          </svg>
        );

      case 'LELN': // León (Catedral de León spires)
        return (
          <svg viewBox="0 0 200 140" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="lelnSky" x1="0" y1="0" x2="0" y2="140" gradientUnits="userSpaceOnUse">
                <stop stopColor="#FAFBFD" />
                <stop offset="1" stopColor="#D8E5F5" />
              </linearGradient>
            </defs>
            <rect width="200" height="140" fill="url(#lelnSky)" />
            {/* Cathedral twin Gothic towers */}
            <path
              d="M60 140 L60 65 L65 40 L70 15 L75 40 L80 65 L80 140 Z
                 M120 140 L120 65 L125 40 L130 15 L135 40 L140 65 L140 140 Z
                 M80 140 L80 80 L120 80 L120 140 Z"
              fill="#10284E"
            />
            {/* Rose window circle */}
            <circle cx="100" cy="95" r="9" fill="#255EA8" opacity="0.7" />
          </svg>
        );

      case 'EPWA': // Warsaw (Palace of Culture & Science)
        return (
          <svg viewBox="0 0 200 140" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="epwaSky" x1="0" y1="0" x2="0" y2="140" gradientUnits="userSpaceOnUse">
                <stop stopColor="#F2F6FA" />
                <stop offset="1" stopColor="#DCE6F2" />
              </linearGradient>
            </defs>
            <rect width="200" height="140" fill="url(#epwaSky)" />
            {/* Tiered spire */}
            <path
              d="M75 140 L75 90 L82 90 L82 60 L88 60 L88 35 L96 35 L98 12 L102 12 L104 35 L112 35 L112 60 L118 60 L118 90 L125 90 L125 140 Z"
              fill="#10284E"
            />
          </svg>
        );

      default: // Generic European Airport Control Tower & Runway Silhouette
        return (
          <svg viewBox="0 0 200 140" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="genSky" x1="0" y1="0" x2="0" y2="140" gradientUnits="userSpaceOnUse">
                <stop stopColor="#F5F8FC" />
                <stop offset="1" stopColor="#D9E5F2" />
              </linearGradient>
            </defs>
            <rect width="200" height="140" fill="url(#genSky)" />
            {/* Horizon & hills */}
            <path d="M0 115 Q60 100 120 112 Q160 120 200 110 L200 140 L0 140 Z" fill="#CCDDF0" opacity="0.5" />
            {/* Runway perspective */}
            <polygon points="85,140 115,140 104,110 96,110" fill="#31476E" opacity="0.4" />
            <line x1="100" y1="112" x2="100" y2="138" stroke="#FFFFFF" strokeWidth="2" strokeDasharray="3 3" />
            {/* Tower */}
            <path d="M40 140 L45 80 L35 70 L35 60 L55 60 L55 70 L47 80 L50 140 Z" fill="#10284E" />
            {/* Radar dome */}
            <circle cx="45" cy="56" r="4" fill="#255EA8" />
          </svg>
        );
    }
  };

  if (aspect === 'wide') {
    return (
      <div className={`relative overflow-hidden rounded-lg border border-[#D9E3F0] bg-white shadow-xs ${className}`}>
        {renderLandmarkSvg()}
        <div className="absolute inset-0 bg-gradient-to-t from-[#10284E]/85 via-transparent to-transparent" />
        <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between text-white">
          <div>
            <div className="font-mono-aero font-bold text-base tracking-wider text-white flex items-center gap-1.5">
              <span>{code}</span>
              <span className="text-white/60 text-xs font-normal">/ {name.split(' ')[0]}</span>
            </div>
            <div className="text-xs text-white/80 font-medium truncate max-w-[200px]">{name}</div>
          </div>
        </div>
      </div>
    );
  }

  // Default square badge (like in resumen v2 left image)
  return (
    <div
      className={`relative w-28 h-28 sm:w-32 sm:h-32 shrink-0 overflow-hidden rounded-xl border border-[#D9E3F0] bg-white shadow-xs group ${className}`}
    >
      <div className="w-full h-full transform transition-transform duration-500 group-hover:scale-105">
        {renderLandmarkSvg()}
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-[#10284E]/90 via-[#10284E]/20 to-transparent" />
      <div className="absolute bottom-2 left-2.5 right-2 text-white">
        <div className="font-mono-aero font-bold text-sm sm:text-base tracking-wide drop-shadow-xs">{code}</div>
        <div className="text-[11px] text-white/90 font-medium truncate leading-tight drop-shadow-xs">
          {name.replace(' Airport', '').replace(' International', '')}
        </div>
      </div>
    </div>
  );
};
