import Svg, { Circle, Path } from 'react-native-svg';

/** Símbolo do Movi (bonequinho em movimento), igual a assets/marca/movi-simbolo.svg. */
export function MoviSymbol({ size = 96, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Path
        d="M74 41L45 38L28 61L53 63L48 85L59 85"
        fill="none"
        stroke={color}
        strokeWidth={11}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={50} cy={21} r={8.5} fill={color} />
    </Svg>
  );
}
