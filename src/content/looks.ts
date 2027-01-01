export type PaintId =
  | 'clay' | 'apricot' | 'honey' | 'sage' | 'fern' | 'lagoon' | 'sky' | 'slate' | 'lavender' | 'plum' | 'rose' | 'cream'
  | 'aurora';
export type AccentId = 'ivory' | 'gold' | 'copper' | 'coral' | 'mint' | 'ink';

export interface PaintSpec {
  readonly id: PaintId;
  readonly name: string;
  readonly light: number;
  readonly dark: number;
  readonly deep: number;
}

/** Twelve paints everyone has, chosen to sit well beside each other and every accent. */
export const PAINTS: readonly PaintSpec[] = [
  { id: 'clay', name: 'Clay', light: 0xe3a283, dark: 0xbd6f55, deep: 0x8d4b3b },
  { id: 'apricot', name: 'Apricot', light: 0xf6c49a, dark: 0xdc9262, deep: 0xa8643d },
  { id: 'honey', name: 'Honey', light: 0xf1d08c, dark: 0xd3a04f, deep: 0x997031 },
  { id: 'sage', name: 'Sage', light: 0xb9cfa6, dark: 0x84a577, deep: 0x587652 },
  { id: 'fern', name: 'Fern', light: 0x8fc4a4, dark: 0x539273, deep: 0x356a53 },
  { id: 'lagoon', name: 'Lagoon', light: 0x8fd0cf, dark: 0x4f9ca5, deep: 0x317079 },
  { id: 'sky', name: 'Sky', light: 0xaacdec, dark: 0x6f9dcb, deep: 0x476f9d },
  { id: 'slate', name: 'Slate', light: 0x9babd9, dark: 0x6172ad, deep: 0x414f80 },
  { id: 'lavender', name: 'Lavender', light: 0xc9b8ea, dark: 0x9580c6, deep: 0x685596 },
  { id: 'plum', name: 'Plum', light: 0xb98cb8, dark: 0x85578a, deep: 0x5c3a62 },
  { id: 'rose', name: 'Rose', light: 0xf0b0c2, dark: 0xcf7c97, deep: 0x984f6b },
  { id: 'cream', name: 'Cream', light: 0xfcf3e4, dark: 0xdccfc0, deep: 0xa4937f },
];

/** Comes from a find, and slowly shifts color. */
export const AURORA: PaintSpec = { id: 'aurora', name: 'Aurora', light: 0xa6f0dc, dark: 0x7f78d6, deep: 0x3f4590 };

export const PAINT: Readonly<Record<PaintId, PaintSpec>> = Object.fromEntries([...PAINTS, AURORA].map((p) => [p.id, p])) as Record<PaintId, PaintSpec>;

export const ACCENTS: readonly { readonly id: AccentId; readonly name: string; readonly color: number }[] = [
  { id: 'ivory', name: 'Ivory', color: 0xfff6e6 },
  { id: 'gold', name: 'Gold', color: 0xf0c064 },
  { id: 'copper', name: 'Copper', color: 0xcf8456 },
  { id: 'coral', name: 'Coral', color: 0xf08d7c },
  { id: 'mint', name: 'Mint', color: 0xa8e3c6 },
  { id: 'ink', name: 'Ink', color: 0x35395f },
];

export const NAME_LIMIT = 24;
