const PARADAS: Record<string, [number, number, number][]> = {
  velocidad_viento: [[232, 240, 248], [37, 94, 168], [154, 90, 0]],
  viento_10m: [[232, 240, 248], [37, 94, 168], [154, 90, 0]],
  temperatura: [[37, 94, 168], [245, 248, 252], [180, 35, 24]],
  temperatura_2m: [[37, 94, 168], [245, 248, 252], [180, 35, 24]],
  humedad: [[245, 248, 252], [0, 127, 122]],
  geopotencial: [[245, 248, 252], [16, 40, 78]],
  nubosidad: [[255, 255, 255], [93, 111, 138]],
  precipitacion: [[245, 248, 252], [37, 94, 168], [16, 40, 78]],
  msl: [[245, 248, 252], [220, 230, 242]],
  agua_liquida: [[245, 248, 252], [0, 127, 122]],
};

export function colorDe(variable: string, fraccion: number): [number, number, number, number] {
  const paradas = PARADAS[variable] ?? PARADAS.velocidad_viento;
  const t = Math.min(1, Math.max(0, fraccion));
  const tramo = (paradas.length - 1) * t;
  const indice = Math.min(paradas.length - 2, Math.floor(tramo));
  const local = tramo - indice;
  const a = paradas[indice];
  const b = paradas[indice + 1];
  return [
    Math.round(a[0] + (b[0] - a[0]) * local),
    Math.round(a[1] + (b[1] - a[1]) * local),
    Math.round(a[2] + (b[2] - a[2]) * local),
    255,
  ];
}
