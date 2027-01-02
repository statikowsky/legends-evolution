// Small flags for the line with the maker and the country. A country of today has its flag of today, and a country that is gone has its last flag.
import type { ReactNode } from 'react';

const bars = (colors: string[], across: boolean) => colors.map((fill, k) => <rect key={fill} {...(across ? { y: k * 10, width: 40, height: 10 } : { x: (k * 40) / 3, width: 40 / 3 + 0.1, height: 30 })} fill={fill} />);
const star = (x: number, y: number, r: number) => Array.from({ length: 10 }, (_, k) => { const a = (k * Math.PI) / 5, l = k % 2 ? r * 0.4 : r; return `${x + l * Math.sin(a)} ${y - l * Math.cos(a)}`; }).join();
const cross = 'M20 0v30M0 15h40', corners = 'M-10 0l60 30M50 0l-60 30';
export const flags = new Map<string, ReactNode>([
  ['France', bars(['#20458f', '#f2f3f4', '#cf2b37'], false)],
  ['Italy', bars(['#1a8a4c', '#f2f3f4', '#c8313e'], false)],
  ['Germany', bars(['#16171a', '#cc2a22', '#f2c230'], true)],
  ['East Germany', <>{bars(['#16171a', '#cc2a22', '#f2c230'], true)}<circle cx="20" cy="15" r="7" fill="#cc2a22" stroke="#16171a" strokeWidth="3.6" /><circle cx="20" cy="15" r="7" stroke="#f2c230" strokeWidth="2.2" /><path d="M20 10.6l-3.4 8.2M20 10.6l3.4 8.2M20 12.2v7M17.4 12.4h5.2" stroke="#f2c230" strokeWidth="1.3" /></>],
  ['Soviet Union', <><path d="M0 0h40v30H0z" fill="#c3202a" /><polygon points={star(11.6, 4.6, 2.6)} fill="#f5cd3a" /><path d="M12.4 8.2a5.6 5.6 0 1 1-5.6 9.2M7.6 16.6l-2.4 2.6" stroke="#f5cd3a" strokeWidth="1.9" strokeLinecap="round" /><path d="M8.4 10.6l8.6 8.6" stroke="#f5cd3a" strokeWidth="1.8" strokeLinecap="round" /><path d="M6 12.4l4.2-4.2" stroke="#f5cd3a" strokeWidth="3" /></>],
  ['Japan', <><path d="M0 0h40v30H0z" fill="#f2f3f4" /><circle cx="20" cy="15" r="8.6" fill="#bf1e3a" /></>],
  ['Sweden', <><path d="M0 0h40v30H0z" fill="#1f63a3" /><path d="M14 0v30M0 15h40" stroke="#f2c52e" strokeWidth="6" /></>],
  ['United Kingdom', <><path d="M0 0h40v30H0z" fill="#1c3273" /><path d={corners} stroke="#f2f3f4" strokeWidth="6.4" /><path d={corners} stroke="#c8293c" strokeWidth="2.4" /><path d={cross} stroke="#f2f3f4" strokeWidth="10" /><path d={cross} stroke="#c8293c" strokeWidth="5.6" /></>],
  ['United States', <><path d="M0 0h40v30H0z" fill="#f2f3f4" />{[0, 1, 2, 3].map((k) => <rect key={k} y={k * 8.57} width="40" height="4.29" fill="#b92a3c" />)}<path d="M0 0h19v17.1H0z" fill="#2b3a6b" />{[0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((k) => <circle key={`${r}${k}`} cx={2.9 + k * 4.4} cy={3.6 + r * 5} r="1.15" fill="#f2f3f4" />))}</>],
]);
export const Flag = ({ country }: { country: string }) => (flags.has(country) ? <svg className="flag" viewBox="0 0 40 30" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden="true">{flags.get(country)}</svg> : null);
