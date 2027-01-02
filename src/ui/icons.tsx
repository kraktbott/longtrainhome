import type { ReactNode } from 'react';
import { TYPE_NAME, type CarType } from '../content/cars';

const Svg = ({ children, size = 16 }: { children: ReactNode; size?: number }) => (
  <svg viewBox="0 0 16 16" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

export const CoinIcon = ({ size = 16 }: { size?: number }) => (
  <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" className="coin">
    <circle cx="8" cy="8" r="7.2" fill="#b97a2a" />
    <circle cx="8" cy="8" r="5.8" fill="#f1bd55" />
    <path d="M8 4.6v6.8M5.8 6.4h4.4M5.8 9.6h4.4" stroke="#9a5f1b" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

const TYPE_ART: Record<CarType, ReactNode> = {
  food: <><path d="M3 6h8v3.5a3.5 3.5 0 0 1-3.5 3.5h-1A3.5 3.5 0 0 1 3 9.500z" /><path d="M11 7h1a1.500 1.500 0 0 1 0 3h-1M5.500 3v1M8.500 3v1" /></>,
  quiet: <path d="M13 9.500A5.500 5.500 0 1 1 6.500 3a4.500 4.500 0 0 0 6.500 6.500z" />,
  nature: <path d="M3 13c0-6 3-10 10-10 0 7-4 10-10 10zM3 13l5-5" />,
  lively: <><path d="M6 12V4l7-1.500v8" /><circle cx="4.500" cy="12" r="1.600" /><circle cx="11.500" cy="10.500" r="1.600" /></>,
  neutral: <path d="M8 2l5 2v4c0 3-2 5-5 6-3-1-5-3-5-6V4z" />,
};

export const TypeIcon = ({ type }: { type: CarType }) => <Svg size={14}>{TYPE_ART[type]}</Svg>;

export const TypeTag = ({ type }: { type: CarType }) => (
  <span className={`tag tag-${type}`}><TypeIcon type={type} />{TYPE_NAME[type]}</span>
);

export const GearIcon = () => <Svg size={18}><circle cx="8" cy="8" r="2.200" /><path d="M8 1.800v2M8 12.200v2M1.800 8h2M12.200 8h2M3.600 3.600l1.400 1.400M11 11l1.400 1.400M3.600 12.400L5 11M11 5l1.400-1.400" /></Svg>;
export const UndoIcon = () => <Svg><path d="M6 3L3 6l3 3M3 6h6a4 4 0 0 1 0 8H7" /></Svg>;
export const WholeIcon = () => <Svg><path d="M5 5L2 8l3 3M11 5l3 3-3 3M2 8h12" /></Svg>;
export const BuildIcon = () => <Svg><path d="M2 11V5.500h9L14 8v3zM8 2v3M6.500 3.500h3" /><circle cx="5" cy="12" r="1.500" /><circle cx="11" cy="12" r="1.500" /></Svg>;
export const StorageIcon = () => <Svg><path d="M2 5l6-3 6 3v8H2zM5 13V8h6v5M5 10.500h6" /></Svg>;
export const BookIcon = () => <Svg><path d="M8 4c-1.500-1-3.500-1.300-6-1v9c2.500-.3 4.500 0 6 1 1.500-1 3.500-1.300 6-1V3c-2.500-.3-4.500 0-6 1zM8 4v9" /></Svg>;
export const WaveIcon = () => <Svg size={18}><path d="M3 3h10a1.500 1.500 0 0 1 1.500 1.500v5A1.500 1.500 0 0 1 13 11H8l-3.500 3v-3H3a1.500 1.500 0 0 1-1.500-1.500v-5A1.500 1.500 0 0 1 3 3z" /><path d="M5 7h.01M8 7h.01M11 7h.01" /></Svg>;
export const StarIcon = () => <Svg size={16}><path d="M8.500 2.500l1.900 3.900 4.300.6-3.100 3 .7 4.300-3.800-2-3.800 2 .7-4.300-3.100-3 4.300-.6z" /></Svg>;
export const CloseIcon = () => <Svg><path d="M4 4l8 8M12 4l-8 8" /></Svg>;
export const LockIcon = () => <Svg size={14}><rect x="3" y="7" width="10" height="7" rx="1.500" /><path d="M5 7V5a3 3 0 0 1 6 0v2" /></Svg>;

export const CharmIcon = () => <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" className="inline"><path d="M8 1.500c.8 3.700 2.300 5.200 6.500 6.500-4.200 1.300-5.700 2.800-6.500 6.500C7.200 10.800 5.700 9.300 1.500 8 5.700 6.700 7.200 5.200 8 1.500z" fill="#b07ad0" /></svg>;
export const DustIcon = () => <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" className="inline"><path d="M8 1l1.700 4.700L14.500 7l-4.400 2L9 14l-2.500-4.300L1.500 9l4-3z" fill="#e9b75a" /></svg>;
export const RouteIcon = () => <Svg><path d="M4 13c6 0 1-6 5-7 2-.5 3-1.500 3-3M10 4.500L12 2.500l2 2" /><circle cx="3.500" cy="13" r="1.200" /></Svg>;
export const BrushIcon = () => <Svg><path d="M13.500 2.500L7 9M7 9c-2-1-4 0-4 2 0 1.500-1 2-1.500 2C3.500 14.500 8 14 8 11c0-1-.5-1.500-1-2z" /></Svg>;
export const GiftIcon = () => <Svg><path d="M2.500 7h11v6.500h-11zM2 4.500h12V7H2zM8 4.500v9M8 4.500C6 1 3.500 2.500 5 4.500M8 4.500c2-3.500 4.500-2 3 0" /></Svg>;
