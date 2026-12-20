import type { ColorValue } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import type { Equipamento } from '@/content/exercises/types';

import { colors } from '@/theme';

// Ícones desenhados como no protótipo da tela inicial (traço de 2 px, 24×24).

type IconProps = { color?: ColorValue; size?: number };

export function HomeIcon({ color = colors.textSecondary, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M4 11l8-6.5 8 6.5V20h-5.5v-5h-5v5H4z"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function DumbbellIcon({ color = colors.textSecondary, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M6.5 8v8M17.5 8v8M3.5 10v4M20.5 10v4M6.5 12h11"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function ChartIcon({ color = colors.textSecondary, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M4 18l5-6 4 3 7-8"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function PersonIcon({ color = colors.textSecondary, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={8.5} r={3.8} fill="none" stroke={color} strokeWidth={2} />
      <Path
        d="M4.5 20c1.2-3.8 4-5.5 7.5-5.5s6.3 1.7 7.5 5.5"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function MoreIcon({ color = colors.text, size = 20 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={5} r={1.8} fill={color} />
      <Circle cx={12} cy={12} r={1.8} fill={color} />
      <Circle cx={12} cy={19} r={1.8} fill={color} />
    </Svg>
  );
}

export function PlusIcon({ color = colors.primary, size = 22 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 5v14M5 12h14" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
    </Svg>
  );
}

export function ChevronRightIcon({ color = colors.textSecondary, size = 18 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M9 6l6 6-6 6"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function PlayIcon({ color = colors.onPrimary, size = 18 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M8 5.5v13l11-6.5z" fill={color} />
    </Svg>
  );
}

export function ChevronLeftIcon({ color = colors.text, size = 22 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M15 6l-6 6 6 6"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function CheckIcon({ color = colors.onPrimary, size = 16 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M5 12.5l4.5 4.5L19 7.5"
        fill="none"
        stroke={color}
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function InfoIcon({ color = colors.primary, size = 20 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={9} fill="none" stroke={color} strokeWidth={2} />
      <Path d="M12 11v6" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Circle cx={12} cy={7.5} r={1.3} fill={color} />
    </Svg>
  );
}

export function SwapIcon({ color = colors.primary, size = 20 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M4 9h13l-3.5-3.5M20 15H7l3.5 3.5"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Olho para mostrar a senha; `off` = riscado (senha visível, toque para ocultar). */
export function EyeIcon({ color = colors.text, size = 22, off = false }: IconProps & { off?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Circle cx={12} cy={12} r={3} fill="none" stroke={color} strokeWidth={1.8} />
      {off && <Path d="M4 4l16 16" stroke={color} strokeWidth={1.8} strokeLinecap="round" />}
    </Svg>
  );
}

export function ChevronDownIcon({ color = colors.text, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M6 9l6 6 6-6" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function PauseIcon({ color = colors.onPrimary, size = 18 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill={color} />
    </Svg>
  );
}

/** Pular para o próximo (triângulo + barra). */
export function NextIcon({ color = colors.onPrimary, size = 18 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M6 5.5v13l9.5-6.5zM16.5 5.5H19v13h-2.5z" fill={color} />
    </Svg>
  );
}

/** Raio: treino avulso (rápido, só para hoje). */
export function BoltIcon({ color = colors.textSecondary, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M13 3L5 13.5h6L10 21l8-10.5h-6z" fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
    </Svg>
  );
}

// Equipamentos (traço de 2 px, como os outros ícones).
const EQUIPMENT_PATHS: Record<Exclude<Equipamento, 'cadeira' | 'parede'>, string> = {
  halteres: 'M6.5 8v8M17.5 8v8M3.5 10v4M20.5 10v4M6.5 12h11',
  barra_anilhas: 'M2 12h20M5.5 7v10M8.5 9v6M18.5 7v10M15.5 9v6',
  kettlebell: 'M9 10V7.5a3 3 0 0 1 6 0V10M12 9.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11z',
  caneleira: 'M6 9h12a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2zM9.5 9v6M14.5 9v6',
  barra_fixa: 'M2.5 6h19M5 6v15M19 6v15M9 6v4M15 6v4',
  step: 'M3 15h18l-1.5 3.5h-15zM6 15l1-4h10l1 4',
  elastico_alca: 'M6.5 8.5c1.5 8 9.5 2 11 7M4.5 4.5l3 3M16.5 16.5l3 3',
  miniband: 'M12 6c4.4 0 8 2.7 8 6s-3.6 6-8 6-8-2.7-8-6 3.6-6 8-6zM12 9c2.8 0 5 1.3 5 3s-2.2 3-5 3-5-1.3-5-3 2.2-3 5-3z',
  corda: 'M6 20v-6M18 20v-6M6 14C6 3 18 3 18 14',
};

export function EquipmentIcon({
  item,
  color = colors.text,
  size = 32,
}: IconProps & { item: Exclude<Equipamento, 'cadeira' | 'parede'> }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={EQUIPMENT_PATHS[item]}
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Chama (sequência de semanas treinando). */
export function FlameIcon({ color = colors.text, size = 22 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M12 3c.5 3.2 4.5 5.4 4.5 10a4.5 4.5 0 0 1-9 0c0-2.2 1-3.6 2.2-4.8.3 1.6 1 2.5 2 2.8-.6-2.6-.2-5.4.3-8z"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
      />
    </Svg>
  );
}
