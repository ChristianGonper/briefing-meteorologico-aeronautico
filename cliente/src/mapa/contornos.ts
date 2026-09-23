/** Segmentos de una isolínea en coordenadas de columna y fila de la malla. */
export function isolineas(valores: Float32Array, filas: number, columnas: number, nivel: number): number[][] {
  const segmentos: number[][] = [];
  const valor = (fila: number, columna: number) => valores[fila * columnas + columna];
  const cruce = (v0: number, v1: number, p0: number, p1: number) => p0 + ((nivel - v0) / (v1 - v0)) * (p1 - p0);
  for (let fila = 0; fila < filas - 1; fila += 1) {
    for (let columna = 0; columna < columnas - 1; columna += 1) {
      const v00 = valor(fila, columna);
      const v10 = valor(fila, columna + 1);
      const v01 = valor(fila + 1, columna);
      const v11 = valor(fila + 1, columna + 1);
      if (![v00, v10, v01, v11].every(Number.isFinite)) continue;
      let mascara = 0;
      if (v00 >= nivel) mascara |= 1;
      if (v10 >= nivel) mascara |= 2;
      if (v11 >= nivel) mascara |= 4;
      if (v01 >= nivel) mascara |= 8;
      if (mascara === 0 || mascara === 15) continue;
      const norte: [number, number] = [cruce(v00, v10, columna, columna + 1), fila];
      const este: [number, number] = [columna + 1, cruce(v10, v11, fila, fila + 1)];
      const sur: [number, number] = [cruce(v01, v11, columna, columna + 1), fila + 1];
      const oeste: [number, number] = [columna, cruce(v00, v01, fila, fila + 1)];
      const puntos = [norte, este, sur, oeste];
      const tabla: Record<number, number[]> = {
        1: [3, 0], 2: [0, 1], 3: [3, 1], 4: [1, 2], 5: [3, 0, 1, 2],
        6: [0, 2], 7: [3, 2], 8: [2, 3], 9: [0, 2], 10: [0, 1, 2, 3],
        11: [1, 2], 12: [1, 3], 13: [0, 1], 14: [3, 0],
      };
      const pares = tabla[mascara] ?? [];
      for (let i = 0; i < pares.length; i += 2) {
        const a = puntos[pares[i]];
        const b = puntos[pares[i + 1]];
        segmentos.push([a[0], a[1], b[0], b[1]]);
      }
    }
  }
  return segmentos;
}
