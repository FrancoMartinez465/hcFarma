import type { FranjaHoraria } from '../types/database';

const DIAS_ES = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];

function aMinutos(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function estadoSucursalAhora(
  horariosJson: FranjaHoraria[] | null | undefined,
  ahora: Date = new Date()
): { abierta: boolean; etiqueta: string; detalle: string } {
  if (!horariosJson || horariosJson.length === 0) {
    return {
      abierta: false,
      etiqueta: 'Consultar horario',
      detalle: 'Horario sujeto a confirmación',
    };
  }

  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Argentina/Cordoba',
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(ahora);

  const weekdayEn = partes.find((p) => p.type === 'weekday')?.value ?? '';
  const hourStr = partes.find((p) => p.type === 'hour')?.value ?? '00';
  const minuteStr = partes.find((p) => p.type === 'minute')?.value ?? '00';

  const mapaDias: Record<string, string> = {
    Sunday: 'Domingo',
    Monday: 'Lunes',
    Tuesday: 'Martes',
    Wednesday: 'Miércoles',
    Thursday: 'Jueves',
    Friday: 'Viernes',
    Saturday: 'Sábado',
  };

  const diaHoy = mapaDias[weekdayEn] || DIAS_ES[ahora.getDay()];
  const minutosActuales = aMinutos(`${hourStr === '24' ? '00' : hourStr}:${minuteStr}`);

  const configHoy = horariosJson.find(
    (d) => d.day.toLowerCase() === diaHoy.toLowerCase()
  );

  if (!configHoy || !configHoy.ranges || configHoy.ranges.length === 0) {
    return {
      abierta: false,
      etiqueta: 'Cerrado hoy',
      detalle: `${diaHoy} cerrado`,
    };
  }

  for (const [inicio, fin] of configHoy.ranges) {
    const minInicio = aMinutos(inicio);
    const minFin = aMinutos(fin);
    if (minutosActuales >= minInicio && minutosActuales <= minFin) {
      return {
        abierta: true,
        etiqueta: 'Abierto ahora',
        detalle: `Cierra a las ${fin} hs`,
      };
    }
  }

  const proximaFranja = configHoy.ranges.find(
    ([inicio]) => aMinutos(inicio) > minutosActuales
  );

  if (proximaFranja) {
    return {
      abierta: false,
      etiqueta: 'Cerrado ahora',
      detalle: `Abre hoy a las ${proximaFranja[0]} hs`,
    };
  }

  return {
    abierta: false,
    etiqueta: 'Cerrado ahora',
    detalle: 'Sin más turnos hoy',
  };
}