import type { ReactNode } from 'react';
import type { FindId } from '../content/finds';
import type { SceneryId } from '../content/routes';

/** Small pictures of each find, drawn in the same calm shapes as the train. */
const ART: Record<FindId, ReactNode> = {
  teapot: <><path d="M10 20c0-7 4-10 10-10s10 3 10 10-4 10-10 10-10-3-10-10z" fill="#e0aa58" /><path d="M30 17c5-1 6 1 7-3M10 17c-5-1-6 8 1 8" stroke="#b97f35" strokeWidth="3" fill="none" /><path d="M13 11h14" stroke="#b97f35" strokeWidth="2.500" /><circle cx="20" cy="7.500" r="2.300" fill="#b97f35" /><path d="M14 17c1-3 3-4 5-4" stroke="#fbe3b3" strokeWidth="2" fill="none" /></>,
  fern: <><path d="M20 36C19 24 21 14 27 5" stroke="#4f826b" strokeWidth="2" fill="none" /><path d="M20 30c-6 0-9-2-11-5 5-1 9 1 11 5zm0-7c-6 0-8-3-9-6 5 0 8 2 9 6zm1.500-7c-5-1-6-3-6-6 4 1 6 3 6 6zM20 28c5 0 9-3 10-6-5 0-9 2-10 6zm1-8c5 0 8-2 9-5-5-1-8 1-9 5z" fill="#7fae8c" /></>,
  slippers: <><path d="M6 24c0-5 3-7 7-6 5 1 6 5 9 7 2 2 1 5-2 5H10c-3 0-4-2-4-6z" fill="#8fa3d8" /><path d="M18 16c0-5 3-7 7-6 5 1 6 5 9 7 2 2 1 5-2 5h-6" fill="#a9baea" /><path d="M8 20c2-2 5-2 7 0M20 12c2-2 5-2 7 0" stroke="#fff" strokeWidth="2.500" fill="none" /></>,
  whistle: <><rect x="5" y="17" width="30" height="7" rx="3.500" fill="#b9c2d4" transform="rotate(-18 20 20)" /><g fill="#5b6480"><circle cx="17" cy="21.500" r="1.300" /><circle cx="22" cy="20" r="1.300" /><circle cx="27" cy="18.300" r="1.300" /></g><path d="M29 8c2-3 5 0 3 2M33 13c3-1 3 2 1 3" stroke="#cf7c97" strokeWidth="1.800" fill="none" /></>,
  boxes: <><path d="M7 24h26l-2 9H9z" fill="#bd8157" /><path d="M7 24h26" stroke="#95603c" strokeWidth="2.500" /><g fill="#6f9f78"><circle cx="12" cy="21" r="4" /><circle cx="20" cy="19" r="5" /><circle cx="28" cy="21" r="4" /></g><g fill="#f0a3a8"><circle cx="12" cy="17" r="2.600" /><circle cx="27" cy="16.500" r="2.600" /></g><circle cx="20" cy="13.500" r="2.800" fill="#fbe0a6" /></>,
  lanterns: <><path d="M4 8c10 5 22 5 32 0" stroke="#6b6f92" strokeWidth="1.600" fill="none" /><ellipse cx="12" cy="18" rx="5.500" ry="7" fill="#f4a67c" /><ellipse cx="28" cy="18" rx="5.500" ry="7" fill="#f6c97c" /><ellipse cx="20" cy="23" rx="6" ry="8" fill="#ec8f8f" /><path d="M20 17v12M12 13v10M28 13v10" stroke="#fff" strokeOpacity=".5" /></>,
  conductor: <><path d="M10 15h20l-2-6H12z" fill="#4b5580" /><path d="M9 15h22v3H9z" fill="#e0aa58" /><circle cx="20" cy="21" r="6" fill="#5d6288" /><path d="M8 36c0-7 5-9 12-9s12 2 12 9z" fill="#4b5580" /><path d="M20 28v7" stroke="#e0aa58" strokeWidth="2" strokeDasharray="1 3" strokeLinecap="round" /></>,
  fox: <><path d="M6 27c0-8 7-11 15-10 9 1 13 6 13 10s-5 6-14 6S6 32 6 27z" fill="#e2935f" /><path d="M34 27c0 5-7 7-12 5 4-1 5-5 12-5z" fill="#fff2e2" /><path d="M8 22l-1-8 6 4zm7-4l3-7 3 7z" fill="#c9743f" /><path d="M9 25c1 1 3 1 4 0M16 25c1 1 3 1 4 0" stroke="#5b3a2b" strokeWidth="1.600" fill="none" /></>,
  copper: <><path d="M5 20c5-10 10 10 15 0s10 10 15 0" stroke="#cf8456" strokeWidth="4" fill="none" /><path d="M5 20c5-10 10 10 15 0s10 10 15 0" stroke="#f6c7a0" strokeWidth="1.300" fill="none" /><path d="M5 10h30M5 30h30" stroke="#a9623a" strokeWidth="2.500" /></>,
  snowglobe: <><path d="M6 27a14 14 0 0 1 28 0z" fill="#cfe3f3" /><path d="M14 27l4-8 4 8z" fill="#7fa69a" /><path d="M21 27l3-6 3 6z" fill="#94bcae" /><rect x="5" y="27" width="30" height="5" rx="2" fill="#8b93b8" /><g fill="#fff"><circle cx="13" cy="20" r="1.200" /><circle cx="20" cy="16" r="1.200" /><circle cx="27" cy="18" r="1.200" /></g></>,
  chef: <><path d="M12 15c-5-1-4-8 1-7 1-4 7-5 9-2 4-2 8 1 6 5 2 3 0 5-3 5z" fill="#fff" stroke="#c9cbe0" /><rect x="13" y="14" width="14" height="4" fill="#e6e6f2" /><circle cx="20" cy="22" r="5.500" fill="#5d6288" /><path d="M8 36c0-7 5-8 12-8s12 1 12 8z" fill="#f6f4f8" stroke="#c9cbe0" /><path d="M17 29l3 3 3-3" stroke="#cf7c97" strokeWidth="2.200" fill="none" /></>,
  owl: <><path d="M9 12l4 3h14l4-3v14c0 6-5 9-11 9S9 32 9 26z" fill="#b98a4e" /><circle cx="15.500" cy="20" r="4.800" fill="#fbe9c4" /><circle cx="24.500" cy="20" r="4.800" fill="#fbe9c4" /><circle cx="15.500" cy="20" r="2" fill="#35395f" /><circle cx="24.500" cy="20" r="2" fill="#35395f" /><path d="M20 23l-1.500 3h3z" fill="#e0aa58" /><g stroke="#8d6534" strokeWidth="1.500"><path d="M14 30h12M17 33h6" /></g></>,
  aurora: <><rect x="10" y="14" width="20" height="20" rx="3" fill="#d6dae8" /><path d="M10 20c4 4 7-2 10 1s6 1 10-2v12a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3z" fill="#8fe0cb" /><path d="M10 27c5 3 8-3 20 0v4a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3z" fill="#9487e0" /><path d="M11 14c0-9 18-9 18 0" stroke="#8b93b8" strokeWidth="2" fill="none" /></>,
  drummer: <><ellipse cx="20" cy="29" rx="12" ry="4" fill="#6d5f9e" /><path d="M8 20h24v9H8z" fill="#8675bd" /><ellipse cx="20" cy="20" rx="12" ry="4" fill="#f6edf8" /><path d="M10 7l8 11M30 7l-8 11" stroke="#caa06a" strokeWidth="2.200" /><circle cx="18" cy="18" r="1.900" fill="#caa06a" /><circle cx="22" cy="18" r="1.900" fill="#caa06a" /></>,
  moonlight: <><path d="M4 27V18c0-2 1-3 3-3h14c7 0 12 5 14 12z" fill="#8fa2e8" /><path d="M4 27h31l-2 4H4z" fill="#3a3f72" /><path d="M21 17c5 1 8 3 10 7h-9z" fill="#e6ecff" /><path d="M30 5a5 5 0 1 0 5 6 4 4 0 0 1-5-6z" fill="#fbeec2" /></>,
};

export const FindArt = ({ id, size = 40 }: { id: FindId; size?: number }) => (
  <svg viewBox="0 0 40 40" width={size} height={size} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ART[id]}</svg>
);

const PLACE: Record<SceneryId, ReactNode> = {
  poppies: <g fill="#ea8a7a">{[18, 44, 62, 95, 118, 150, 171, 196].map((x, i) => <circle key={x} cx={x} cy={60 + (i % 3) * 5} r={2.800 + (i % 2)} />)}</g>,
  birches: <>{[24, 42, 70, 128, 150, 182].map((x, i) => <g key={x}><ellipse cx={x} cy={34 + (i % 3) * 3} rx="11" ry="16" fill={i % 2 ? '#a9c7a0' : '#c3d5a4'} /><path d={`M${x} 66V32`} stroke="#fbf8f4" strokeWidth="3" /><path d={`M${x - 1} 46h2M${x} 56h2`} stroke="#5b5d78" strokeWidth="1.400" /></g>)}</>,
  windmills: <>{[[46, 1], [138, 1.350], [184, 0.800]].map(([x = 0, s = 1]) => <g key={x} transform={`translate(${x} 62) scale(${s})`}><path d="M-4 0l2-26h4l2 26z" fill="#f7f0ea" /><path d="M0-26l13-9M0-26l9 13M0-26l-13 9M0-26l-9-13" stroke="#8b87b0" strokeWidth="2.400" /></g>)}</>,
  orchard: <>{[18, 46, 74, 126, 154, 182].map((x, i) => <g key={x}><path d={`M${x} 66v-14`} stroke="#8a6a58" strokeWidth="3" /><circle cx={x} cy={44} r="12" fill={i % 2 ? '#86ad86' : '#98bb8b'} /><circle cx={x - 4} cy={42} r="2" fill="#f0a083" /><circle cx={x + 5} cy={47} r="2" fill="#f0a083" /><circle cx={x + 2} cy={38} r="2" fill="#f0a083" /></g>)}</>,
};

export const PlaceArt = ({ id }: { id: SceneryId }) => (
  <svg viewBox="0 27 210 42" preserveAspectRatio="xMidYMax slice" className="place" aria-hidden="true">
    <defs><linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b7bfe0" /><stop offset="1" stopColor="#f9dfcb" /></linearGradient></defs>
    <path d="M0 0h210v76H0z" fill="url(#dusk)" /><circle cx="106" cy="38" r="9" fill="#fff8e6" />
    <path d="M0 50c40-22 70-4 105-12s70-10 105 6v32H0z" fill="#bcc0da" /><path d="M0 60c50-12 90 4 130-4s60-2 80 2v18H0z" fill="#93b596" />
    {PLACE[id]}
  </svg>
);
