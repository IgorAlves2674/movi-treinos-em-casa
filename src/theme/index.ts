// Tema do Movi: escuro, preto e branco (identidade inspirada no Freya). O branco é
// o destaque: botões principais brancos com texto preto, seleção em branco.
export const colors = {
  primary: '#FFFFFF', // botões, seleção e textos de destaque
  primaryDark: '#E5E5EA',
  primarySoft: '#2C2C2E', // fundo de ícones e botões secundários
  primaryOnDark: '#FFFFFF',
  onPrimary: '#000000', // texto e ícones sobre o destaque branco
  muscle: '#1D9E75', // músculo em destaque no boneco (reserva, sem uso hoje)
  figure: '#6B6866', // corpo do boneco (reserva)

  background: '#000000',
  surface: '#1C1C1E',
  surfaceMuted: '#2C2C2E',
  border: '#2C2C2E',
  borderStrong: '#48484A',

  text: '#FFFFFF',
  textSecondary: '#8E8E93',
  textOnDark: '#FFFFFF',
  textOnDarkSecondary: '#C9CDD1',

  dark: '#1C1C1E',
  darkChip: '#2C2C2E',

  danger: '#FF6B5E',
} as const;

/** Os mesmos tons, com nomes curtos (login, onboarding e Início). */
export const ink = {
  bg: '#000000',
  text: '#FFFFFF',
  muted: '#8E8E93',
  faint: '#636366',
  ghost: '#161618', // número grande apagado atrás do título
  card: '#1C1C1E',
  cardActive: '#2C2C2E',
  border: '#2C2C2E',
  line: '#48484A',
  danger: '#FF6B5E',
} as const;

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
  black: 'Inter_900Black',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 } as const;

export const radius = { sm: 12, md: 14, lg: 18, xl: 22, pill: 999 } as const;

export const type = {
  logo: { fontFamily: fonts.black, fontSize: 28, letterSpacing: -1 },
  h1: { fontFamily: fonts.black, fontSize: 30, letterSpacing: -1.1 },
  h2: { fontFamily: fonts.extrabold, fontSize: 22, letterSpacing: -0.6 },
  title: { fontFamily: fonts.semibold, fontSize: 15 },
  body: { fontFamily: fonts.regular, fontSize: 14 },
  label: { fontFamily: fonts.semibold, fontSize: 14 },
  caption: { fontFamily: fonts.regular, fontSize: 12 },
  overline: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase' },
  button: { fontFamily: fonts.bold, fontSize: 16 },
} as const;

export const theme = { colors, fonts, spacing, radius, type };
