import type { ReactNode, SVGProps } from "react";

function icon(shape: ReactNode) {
  return function Icon({ size = 24, ...props }: SVGProps<SVGSVGElement> & { size?: number | string }) {
    return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{shape}</svg>;
  };
}

export const KeyRound = icon(<>
  <circle cx="9.6" cy="9.6" r="6.65" className="km-accent"/>
  <g strokeWidth={2.1}>
    <circle cx="9.6" cy="9.6" r="6.65"/>
    <path d="m14.3 14.3 6.5 6.5"/>
    <path d="m18.3 18.3-2.3 2.3" className="km-gold-s"/>
  </g>
</>);

export const Activity = icon(<>
  <rect x="3" y="4" width="18" height="16" rx="4" className="km-tint"/>
  <path d="M3.5 12h3.4l2.1-5.5 3.6 11 2.4-6.8 1.5 1.3h4"/>
  <circle cx="9" cy="6.5" r="1.15" className="km-gold"/>
</>);

export const ArrowDownLeft = icon(<>
  <circle cx="12" cy="12" r="9" className="km-tint"/>
  <path d="M16.2 7.8 7.8 16.2"/>
  <path d="M15.2 16.2H7.8V8.8"/>
</>);

export const ArrowDownRight = icon(<>
  <circle cx="12" cy="12" r="9" className="km-tint"/>
  <path d="M7.8 7.8l8.4 8.4"/>
  <path d="M16.2 8.8v7.4H8.8"/>
</>);

export const ArrowDownToLine = icon(<>
  <path d="M12 4v11.5"/>
  <path d="m7.5 11.5 4.5 4.5 4.5-4.5"/>
  <path d="M5 19.5h14" className="km-hi"/>
</>);

export const ArrowRight = icon(<>
  <path d="M4.5 12h14.5"/>
  <path d="m13.5 6.5 5.5 5.5-5.5 5.5"/>
</>);

export const ArrowUp = icon(<>
  <path d="M12 18.5V6"/>
  <path d="m6.8 11.2 5.2-5.2 5.2 5.2"/>
  <circle cx="12" cy="19.5" r="1.1" className="km-gold"/>
</>);

export const ArrowUpRight = icon(<>
  <circle cx="12" cy="12" r="9" className="km-tint"/>
  <path d="M7.8 16.2 16.2 7.8"/>
  <path d="M8.8 7.8h7.4v7.4"/>
</>);

export const Award = icon(<>
  <circle cx="12" cy="8.8" r="5.8" className="km-tint"/>
  <path d="M9.1 13.7 7.6 21l4.4-2.1 4.4 2.1-1.5-7.3"/>
  <circle cx="12" cy="8.8" r="5.8"/>
  <path d="M12 6.3l.85 1.8 1.9.7-1.9.7L12 11.3l-.85-1.8-1.9-.7 1.9-.7z" className="km-gold"/>
</>);

export const BookOpenCheck = icon(<>
  <path d="M3 5.2c3-.8 6.2-.2 9 1.9V19c-2.8-1.9-6-2.5-9-1.7z" className="km-tint"/>
  <path d="M3 5.2c3-.8 6.2-.2 9 1.9 2.8-2.1 6-2.7 9-1.9v7.4"/>
  <path d="M3 5.2v12.1c3-.8 6.2-.2 9 1.9V7.1"/>
  <path d="m14.5 17.3 2.1 2.1 4.4-4.4" className="km-gold-s" strokeWidth="2"/>
</>);

export const Bot = icon(<>
  <path d="M5 18.8V7.8A3.3 3.3 0 0 1 8.3 4.5h7.4A3.3 3.3 0 0 1 19 7.8v5.4a3.3 3.3 0 0 1-3.3 3.3H9.5l-3.6 2.8c-.45.35-.9.04-.9-.5Z" className="km-tint"/>
  <path d="M5 18.8V7.8A3.3 3.3 0 0 1 8.3 4.5h7.4A3.3 3.3 0 0 1 19 7.8v5.4a3.3 3.3 0 0 1-3.3 3.3H9.5l-3.6 2.8c-.45.35-.9.04-.9-.5Z"/>
  <path d="M8.8 9.2v2.8M15.2 9.2v2.8"/>
  <path d="M12 7.6v6" className="km-gold-s" strokeWidth="2"/>
</>);

export const Brain = icon(<>
  <path d="M12 5.2a3.3 3.3 0 0 0-5.8 1.5A3.2 3.2 0 0 0 4 9.8c0 1 .4 1.9 1.1 2.5A3.2 3.2 0 0 0 6.8 18a3.2 3.2 0 0 0 5.2 1.2z" className="km-tint"/>
  <path d="M12 5.2a3.3 3.3 0 0 1 5.8 1.5A3.2 3.2 0 0 1 20 9.8c0 1-.4 1.9-1.1 2.5A3.2 3.2 0 0 1 17.2 18a3.2 3.2 0 0 1-5.2 1.2z" className="km-tint"/>
  <path d="M12 5.2a3.3 3.3 0 0 0-5.8 1.5A3.2 3.2 0 0 0 4 9.8c0 1 .4 1.9 1.1 2.5A3.2 3.2 0 0 0 6.8 18a3.2 3.2 0 0 0 5.2 1.2V5.2Z"/>
  <path d="M12 5.2a3.3 3.3 0 0 1 5.8 1.5A3.2 3.2 0 0 1 20 9.8c0 1-.4 1.9-1.1 2.5A3.2 3.2 0 0 1 17.2 18a3.2 3.2 0 0 1-5.2 1.2"/>
  <path d="M7.5 10.6c1.2.1 2.1-.6 2.3-1.6M16.5 10.6c-1.2.1-2.1-.6-2.3-1.6"/>
  <circle cx="12" cy="8.2" r="1.2" className="km-gold"/>
</>);

export const BriefcaseBusiness = icon(<>
  <rect x="2.5" y="7" width="19" height="13.5" rx="3" className="km-tint"/>
  <path d="M8.5 7V5a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v2"/>
  <rect x="2.5" y="7" width="19" height="13.5" rx="3"/>
  <path d="M2.5 12.2a17 17 0 0 0 19 0"/>
  <rect x="10.4" y="10.8" width="3.2" height="2.4" rx="1" className="km-gold"/>
</>);

export const CalendarDays = icon(<>
  <rect x="3.5" y="4.5" width="17" height="16" rx="3" className="km-tint"/>
  <path d="M3.5 9.5h17V7.5a3 3 0 0 0-3-3h-11a3 3 0 0 0-3 3z" className="km-accent"/>
  <rect x="3.5" y="4.5" width="17" height="16" rx="3"/>
  <path d="M8 2.8v3.4M16 2.8v3.4M3.5 9.5h17"/>
  <rect x="7.4" y="12.5" width="3.2" height="2.4" rx=".8" className="km-gold"/>
  <path d="M13.6 13.7h2.8M7.6 17.2h2.8M13.6 17.2h2.8"/>
</>);

export const Check = icon(<>
  <path d="m5 12.5 4.4 4.5L19 7.2"/>
</>);

export const CheckCircle2 = icon(<>
  <circle cx="12" cy="12" r="9.2" className="km-tint"/>
  <circle cx="12" cy="12" r="9.2"/>
  <path d="m8.3 12.2 2.5 2.5 5-5.2"/>
</>);

export const ChevronLeft = icon(<>
  <path d="m14.2 6.8-5.2 5.2 5.2 5.2"/>
</>);

export const ChevronRight = icon(<>
  <path d="m9.8 6.8 5.2 5.2-5.2 5.2"/>
</>);

export const CircleAlert = icon(<>
  <circle cx="12" cy="12" r="9.2" className="km-tint"/>
  <circle cx="12" cy="12" r="9.2"/>
  <path d="M12 7.8v5"/>
  <circle cx="12" cy="15.8" r="1.05" className="km-gold"/>
</>);

export const CircleDashed = icon(<>
  <path d="M12 3a9 9 0 0 1 3.4.67M18.36 5.64a9 9 0 0 1 1.97 2.96M21 12a9 9 0 0 1-.67 3.4M18.36 18.36a9 9 0 0 1-2.96 1.97M12 21a9 9 0 0 1-3.4-.67M5.64 18.36a9 9 0 0 1-1.97-2.96M3 12a9 9 0 0 1 .67-3.4M5.64 5.64a9 9 0 0 1 2.96-1.97"/>
  <circle cx="12" cy="12" r="2.2" className="km-tint"/>
</>);

export const Clock3 = icon(<>
  <circle cx="12" cy="12" r="9.2" className="km-tint"/>
  <circle cx="12" cy="12" r="9.2"/>
  <path d="M12 7v5l3.5 2"/>
  <circle cx="12" cy="12" r="1.1" className="km-gold"/>
</>);

export const Code2 = icon(<>
  <rect x="3" y="4.5" width="18" height="15" rx="3.5" className="km-tint"/>
  <path d="m7.8 8.8-3.2 3.2 3.2 3.2"/>
  <path d="m16.2 8.8 3.2 3.2-3.2 3.2"/>
  <path d="m13.1 7.6-2.2 8.8" className="km-gold-s"/>
</>);

export const Compass = icon(<>
  <circle cx="12" cy="12" r="9.2" className="km-tint"/>
  <circle cx="12" cy="12" r="9.2"/>
  <polygon points="15.8,8.2 13.4,13.4 8.2,15.8 10.6,10.6"/>
  <polygon points="15.8,8.2 13.4,13.4 10.6,10.6" className="km-gold"/>
</>);

export const Copy = icon(<>
  <rect x="8.5" y="8.5" width="12" height="12" rx="2.8" className="km-tint"/>
  <rect x="8.5" y="8.5" width="12" height="12" rx="2.8"/>
  <path d="M5.5 15.5h-.8A1.7 1.7 0 0 1 3 13.8V5.2A1.7 1.7 0 0 1 4.7 3.5h8.6A1.7 1.7 0 0 1 15 5.2v.8"/>
</>);

export const Cpu = icon(<>
  <rect x="5.5" y="5.5" width="13" height="13" rx="3" className="km-tint"/>
  <rect x="5.5" y="5.5" width="13" height="13" rx="3"/>
  <rect x="9" y="9" width="6" height="6" rx="1.4" className="km-accent"/>
  <rect x="9" y="9" width="6" height="6" rx="1.4"/>
  <path d="M9.2 3v2.5M14.8 3v2.5M9.2 18.5V21M14.8 18.5V21M3 9.2h2.5M3 14.8h2.5M18.5 9.2H21M18.5 14.8H21"/>
</>);

export const Database = icon(<>
  <path d="M4.5 6.2v11.6c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8V6.2z" className="km-tint"/>
  <ellipse cx="12" cy="6.2" rx="7.5" ry="2.8" className="km-accent"/>
  <ellipse cx="12" cy="6.2" rx="7.5" ry="2.8"/>
  <path d="M4.5 6.2v11.6c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8V6.2"/>
  <path d="M4.5 12c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8"/>
  <circle cx="15.8" cy="16.4" r="1.15" className="km-gold"/>
</>);

export const Download = icon(<>
  <path d="M4.5 16v2.2A2.3 2.3 0 0 0 6.8 20.5h10.4a2.3 2.3 0 0 0 2.3-2.3V16"/>
  <path d="M12 4v10.5"/>
  <path d="m7.8 10.5 4.2 4.2 4.2-4.2"/>
</>);

export const ExternalLink = icon(<>
  <path d="M10.5 5.5H6a2.5 2.5 0 0 0-2.5 2.5v10A2.5 2.5 0 0 0 6 20.5h10a2.5 2.5 0 0 0 2.5-2.5v-4.5"/>
  <path d="M14.5 4.5h5v5"/>
  <path d="M11.5 12.5 19.5 4.5"/>
</>);

export const Eye = icon(<>
  <path d="M2.8 12s3.5-5.8 9.2-5.8S21.2 12 21.2 12s-3.5 5.8-9.2 5.8S2.8 12 2.8 12Z" className="km-tint"/>
  <path d="M2.8 12s3.5-5.8 9.2-5.8S21.2 12 21.2 12s-3.5 5.8-9.2 5.8S2.8 12 2.8 12Z"/>
  <circle cx="12" cy="12" r="2.7"/>
</>);

export const EyeOff = icon(<>
  <path d="M4.2 6.8C3 8.2 2.8 12 2.8 12s3.5 5.8 9.2 5.8c1.6 0 3.1-.4 4.3-1"/>
  <path d="M10 6.4A9.2 9.2 0 0 1 12 6.2c5.7 0 9.2 5.8 9.2 5.8a13.2 13.2 0 0 1-2.5 3.2"/>
  <path d="M14.1 14.1a3 3 0 0 1-4.2-4.2"/>
  <path d="m3.5 3.5 17 17"/>
</>);

export const FileCheck2 = icon(<>
  <path d="M6 3h7.8L18.5 7.7V19a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" className="km-tint"/>
  <path d="M10.5 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.8L18.5 7.7v5.5"/>
  <path d="M13.5 3v3.5A1.5 1.5 0 0 0 15 8h3.5"/>
  <circle cx="17" cy="17.5" r="3.6" className="km-accent"/>
  <path d="m15.3 17.6 1.2 1.2 2.4-2.5"/>
</>);

export const FileClock = icon(<>
  <path d="M6 3h7.8L18.5 7.7V19a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" className="km-tint"/>
  <path d="M14.5 21H17a2 2 0 0 0 2-2V7.8L14.2 3H6a2 2 0 0 0-2 2v3.5"/>
  <path d="M14 3v3.5A1.5 1.5 0 0 0 15.5 8H19"/>
  <circle cx="8" cy="16" r="5" className="km-accent"/>
  <circle cx="8" cy="16" r="5"/>
  <path d="M8 13.8V16l1.5 1"/>
</>);

export const FilePenLine = icon(<>
  <path d="M6 3h7.5L18 7.5V19a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" className="km-tint"/>
  <path d="M13 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.5L18 7.5v3"/>
  <path d="M13.2 3v3.2A1.3 1.3 0 0 0 14.5 7.5H18"/>
  <path d="M8 13h3M8 16.5h2"/>
  <path d="m14.8 19.6 4.9-4.9a1.4 1.4 0 0 0-2-2l-4.9 4.9-.5 2.5z" className="km-gold-s"/>
</>);

export const FileSearch = icon(<>
  <path d="M6 3h7.8L18.5 7.7V19a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" className="km-tint"/>
  <path d="M6 21a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.8L18.5 7.7V19a2 2 0 0 1-2 2z"/>
  <path d="M13.5 3v3.5A1.5 1.5 0 0 0 15 8h3.5"/>
  <circle cx="11" cy="14" r="2.7" className="km-accent"/>
  <circle cx="11" cy="14" r="2.7"/>
  <path d="m13 16 2.2 2.2"/>
</>);

export const FileText = icon(<>
  <path d="M6 3h7.8L18.5 7.7V19a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" className="km-tint"/>
  <path d="M6 21a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.8L18.5 7.7V19a2 2 0 0 1-2 2z"/>
  <path d="M13.5 3v3.5A1.5 1.5 0 0 0 15 8h3.5"/>
  <rect x="7.5" y="10" width="3.5" height="3" rx=".8" className="km-gold"/>
  <path d="M13 11.5h2.5M7.5 15.5h8M7.5 18h5.5"/>
</>);

export const FileWarning = icon(<>
  <path d="M6 3h7.8L18.5 7.7V19a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" className="km-tint"/>
  <path d="M6 21a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.8L18.5 7.7V19a2 2 0 0 1-2 2z"/>
  <path d="M13.5 3v3.5A1.5 1.5 0 0 0 15 8h3.5"/>
  <path d="M12 10.2v4.3" className="km-gold-s" strokeWidth="2"/>
  <circle cx="12" cy="17.2" r="1.2" className="km-gold"/>
</>);

export const Fingerprint = icon(<>
  <path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4" className="km-gold-s"/>
  <path d="M14 13.12c0 2.38 0 6.38-1 8.88" className="km-gold-s"/>
  <path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/>
  <path d="M2 12a10 10 0 0 1 18-6"/>
  <path d="M2 16h.01"/>
  <path d="M21.8 16c.2-2 .131-5.354 0-6" className="km-hi"/>
  <path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2"/>
  <path d="M8.65 22c.21-.66.45-1.32.57-2"/>
  <path d="M9 6.8a6 6 0 0 1 9 5.2v2" className="km-hi"/>
</>);

export const Flag = icon(<>
  <path d="M5 4.2s2.8-1.4 7 .3c4.2 1.7 7 .3 7 .3v9.2s-2.8 1.4-7-.3c-4.2-1.7-7-.3-7-.3z" className="km-tint"/>
  <path d="M5 21V4.2s2.8-1.4 7 .3c4.2 1.7 7 .3 7 .3v9.2s-2.8 1.4-7-.3c-4.2-1.7-7-.3-7-.3"/>
  <circle cx="5" cy="3.8" r="1" className="km-gold"/>
</>);

export const FolderGit2 = icon(<>
  <path d="M4 3h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v5H13a4 4 0 0 0-4 4v4H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" className="km-tint"/>
  <path d="M9 20H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v5"/>
  <path d="M18 19a5 5 0 0 1-5-5v8" className="km-hi"/>
  <circle cx="13" cy="12" r="2" className="km-accent"/>
  <circle cx="13" cy="12" r="2" className="km-hi"/>
  <circle cx="20" cy="19" r="2" className="km-gold-s"/>
  <circle cx="20" cy="19" r=".9" className="km-gold"/>
</>);

export const GraduationCap = icon(<>
  <polygon points="12,5 21,9.5 12,14 3,9.5" className="km-tint"/>
  <path d="M21 9.5 12 5 3 9.5l9 4.5 9-4.5Z"/>
  <path d="M6.8 11.8v4.4c0 1.8 2.3 3.3 5.2 3.3s5.2-1.5 5.2-3.3v-4.4"/>
  <path d="M20.5 10v5.5" className="km-gold-s"/>
  <circle cx="20.5" cy="16.2" r=".9" className="km-gold"/>
</>);

export const History = icon(<>
  <circle cx="12" cy="12" r="8.6" className="km-tint"/>
  <path d="M3.6 12a8.4 8.4 0 1 0 2.5-6L3.6 8.3"/>
  <path d="M3.6 4.2v4.1h4.1"/>
  <path d="M12 7.8v4.4l3 1.8"/>
  <circle cx="12" cy="12" r="1" className="km-gold"/>
</>);

export const LayoutDashboard = icon(<>
  <rect x="3.5" y="3.5" width="7.2" height="9" rx="2" className="km-tint"/>
  <rect x="13.3" y="11.5" width="7.2" height="9" rx="2" className="km-accent"/>
  <rect x="3.5" y="3.5" width="7.2" height="9" rx="2"/>
  <rect x="13.3" y="3.5" width="7.2" height="5.5" rx="2"/>
  <rect x="13.3" y="11.5" width="7.2" height="9" rx="2"/>
  <rect x="3.5" y="15" width="7.2" height="5.5" rx="2"/>
</>);

export const Lightbulb = icon(<>
  <path d="M12 3.2a5.8 5.8 0 0 0-3.2 10.6c.7.5 1.1 1.4 1.2 2.2h4c.1-.8.5-1.7 1.2-2.2A5.8 5.8 0 0 0 12 3.2Z" className="km-tint"/>
  <path d="M12 3.2a5.8 5.8 0 0 0-3.2 10.6c.7.5 1.1 1.4 1.2 2.2h4c.1-.8.5-1.7 1.2-2.2A5.8 5.8 0 0 0 12 3.2Z"/>
  <path d="M9.8 19h4.4M10.5 21.3h3"/>
  <path d="M10.2 9.5a2 2 0 0 1 3.6 0" className="km-gold-s"/>
</>);

export const LockKeyhole = icon(<>
  <rect x="4" y="10.2" width="16" height="10.8" rx="3" className="km-tint"/>
  <rect x="4" y="10.2" width="16" height="10.8" rx="3"/>
  <path d="M7.5 10.2V7.8a4.5 4.5 0 0 1 9 0v2.4"/>
  <circle cx="12" cy="15.5" r="1.4" className="km-gold"/>
</>);

export const LogIn = icon(<>
  <path d="M14 4h4.5A2 2 0 0 1 20.5 6v12a2 2 0 0 1-2 2H14"/>
  <path d="m9.5 16.2 4.2-4.2-4.2-4.2"/>
  <path d="M3.5 12h10.2"/>
</>);

export const LogOut = icon(<>
  <path d="M10 4H5.5A2 2 0 0 0 3.5 6v12a2 2 0 0 0 2 2H10"/>
  <path d="m16.2 16.2 4.3-4.2-4.3-4.2"/>
  <path d="M9.5 12h11"/>
</>);

export const Mic = icon(<>
  <rect x="9" y="2.8" width="6" height="11.4" rx="3" className="km-tint"/>
  <rect x="9" y="2.8" width="6" height="11.4" rx="3"/>
  <path d="M5.5 10.5v.8a6.5 6.5 0 0 0 13 0v-.8"/>
  <path d="M12 17.8v3.4M9 21.2h6"/>
</>);

export const MicOff = icon(<>
  <path d="M9 9.5v1.7a3 3 0 0 0 4.6 2.5"/>
  <path d="M15 9.8V5.8a3 3 0 0 0-5.4-1.8"/>
  <path d="M5.5 10.5v.8a6.5 6.5 0 0 0 10.6 5M18.5 10.5v.8c0 .9-.2 1.8-.5 2.5"/>
  <path d="M12 17.8v3.4"/>
  <path d="m3.8 3.8 16.4 16.4"/>
</>);

export const Minus = icon(<>
  <circle cx="12" cy="12" r="8.8" className="km-tint"/>
  <path d="M7.5 12h9" strokeWidth="2.1"/>
</>);

export const Play = icon(<>
  <path d="M6.5 4.8a1.6 1.6 0 0 1 2.4-1.36l11 6.7a1.6 1.6 0 0 1 0 2.72l-11 6.7A1.6 1.6 0 0 1 6.5 18.2z" className="km-tint"/>
  <path d="M6.5 4.8a1.6 1.6 0 0 1 2.4-1.36l11 6.7a1.6 1.6 0 0 1 0 2.72l-11 6.7A1.6 1.6 0 0 1 6.5 18.2z"/>
</>);

export const PlayCircle = icon(<>
  <circle cx="12" cy="12" r="9.2" className="km-tint"/>
  <circle cx="12" cy="12" r="9.2"/>
  <polygon points="10.2,8.5 16.2,12 10.2,15.5" className="km-accent"/>
  <path d="M10.2 8.5 16.2 12l-6 3.5z"/>
</>);

export const Plus = icon(<>
  <path d="M12 5.5v13M5.5 12h13"/>
</>);

export const Radar = icon(<>
  <path d="M19.07 4.93A10 10 0 0 0 6.99 3.34"/>
  <path d="M4 6h.01" className="km-gold-s" strokeWidth="2.4"/>
  <path d="M2.29 9.62A10 10 0 1 0 21.31 8.35"/>
  <path d="M16.24 7.76A6 6 0 1 0 8.23 16.67" className="km-hi"/>
  <path d="M12 18h.01" className="km-hi" strokeWidth="2.4"/>
  <path d="M17.99 11.66A6 6 0 0 1 15.77 16.67" className="km-hi"/>
  <circle cx="12" cy="12" r="2" className="km-gold-s"/>
  <path d="m13.41 10.59 5.66-5.66" className="km-gold-s"/>
</>);

export const RefreshCw = icon(<>
  <path d="M20 7.5a8.5 8.5 0 0 0-14.6-2L4 7.2"/>
  <path d="M4 3.5v3.7h3.7"/>
  <path d="M4 16.5a8.5 8.5 0 0 0 14.6 2l1.4-1.7"/>
  <path d="M20 20.5v-3.7h-3.7"/>
</>);

export const RotateCcw = icon(<>
  <path d="M4 9.5a8.3 8.3 0 1 1 2.2 8.2"/>
  <path d="M4 4.5v5h5"/>
</>);

export const ScanText = icon(<>
  <rect x="6" y="6" width="12" height="12" rx="2" className="km-tint"/>
  <path d="M7.5 3.5H5.5a2 2 0 0 0-2 2v2M16.5 3.5h2a2 2 0 0 1 2 2v2M20.5 16.5v2a2 2 0 0 1-2 2h-2M3.5 16.5v2a2 2 0 0 0 2 2h2"/>
  <path d="M6 12h12" className="km-hi"/>
  <path d="M8.5 8.5h5M8.5 15.5h3.5"/>
</>);

export const Search = icon(<>
  <circle cx="10.8" cy="10.8" r="6.8" className="km-tint"/>
  <circle cx="10.8" cy="10.8" r="6.8"/>
  <path d="m16 16 4.2 4.2"/>
</>);

export const Server = icon(<>
  <rect x="3" y="3.5" width="18" height="7" rx="2.4" className="km-tint"/>
  <rect x="3" y="13.5" width="18" height="7" rx="2.4" className="km-tint"/>
  <rect x="3" y="3.5" width="18" height="7" rx="2.4"/>
  <rect x="3" y="13.5" width="18" height="7" rx="2.4"/>
  <circle cx="7" cy="7" r="1.1" className="km-gold"/>
  <circle cx="7" cy="17" r="1.1" className="km-accent"/>
  <path d="M12.5 7h4.5M12.5 17h4.5"/>
</>);

export const ShieldAlert = icon(<>
  <path d="M12 2.8 4.5 5.8v5.8c0 4.6 3.2 8.4 7.5 9.6 4.3-1.2 7.5-5 7.5-9.6V5.8z" className="km-tint"/>
  <path d="M12 2.8 4.5 5.8v5.8c0 4.6 3.2 8.4 7.5 9.6 4.3-1.2 7.5-5 7.5-9.6V5.8z"/>
  <path d="M12 8v4.6" className="km-gold-s" strokeWidth="2"/>
  <circle cx="12" cy="15.8" r="1.25" className="km-gold"/>
</>);

export const ShieldCheck = icon(<>
  <path d="M12 2.8 4.5 5.8v5.8c0 4.6 3.2 8.4 7.5 9.6 4.3-1.2 7.5-5 7.5-9.6V5.8z" className="km-tint"/>
  <path d="M12 2.8 4.5 5.8v5.8c0 4.6 3.2 8.4 7.5 9.6 4.3-1.2 7.5-5 7.5-9.6V5.8z"/>
  <path d="m9 12 2.1 2.1 4.2-4.3"/>
</>);

export const SkipForward = icon(<>
  <path d="M5 6.4a1.3 1.3 0 0 1 2-1.1l8 5.4a1.3 1.3 0 0 1 0 2.2L7 18.3a1.3 1.3 0 0 1-2-1.1z" className="km-tint"/>
  <path d="M5 6.4a1.3 1.3 0 0 1 2-1.1l8 5.4a1.3 1.3 0 0 1 0 2.2L7 18.3a1.3 1.3 0 0 1-2-1.1z"/>
  <path d="M18.5 6.5v11"/>
</>);

export const Sparkles = icon(<>
  <path d="M5.5 16.8 12 10.5l6.5 6.3z" className="km-tint"/>
  <path d="M5.5 16.8 12 10.5l6.5 6.3"/>
  <path d="M7 10.8 12 5.8l5 5" className="km-gold-s" strokeWidth="2"/>
  <path d="M7.5 19.2h9" className="km-hi"/>
</>);

export const Sprout = icon(<>
  <path d="M12 10.5c0-3.2 2.4-5.8 5.6-5.8H19v1.4c0 3.2-2.6 5.6-5.8 5.6H12z" className="km-accent"/>
  <path d="M12 12.2c0-2.8-2.2-5-5-5H5.5v1.4c0 2.8 2.2 5 5 5H12z" className="km-tint"/>
  <path d="M12 20V9.5c0-2.6 2.1-4.8 4.8-4.8H19v1.5c0 2.6-2.1 4.8-4.8 4.8H12"/>
  <path d="M12 13.8c0-2.4-1.9-4.4-4.4-4.4H5.5v1.3c0 2.4 1.9 4.4 4.4 4.4H12"/>
  <path d="M5 20.2h14"/>
</>);

export const Square = icon(<>
  <rect x="4" y="4" width="16" height="16" rx="4" className="km-tint"/>
  <rect x="4" y="4" width="16" height="16" rx="4"/>
  <rect x="8.8" y="8.8" width="6.4" height="6.4" rx="1.6" fill="currentColor" opacity="0.72" stroke="none"/>
</>);

export const Target = icon(<>
  <circle cx="12" cy="12" r="9.2" className="km-tint"/>
  <circle cx="12" cy="12" r="9.2"/>
  <circle cx="12" cy="12" r="5"/>
  <circle cx="12" cy="12" r="2" className="km-gold"/>
</>);

export const ThumbsDown = icon(<>
  <path d="M10.5 14v3.4a2 2 0 0 0 2 2l2.5-5.6V4.5H6.8a2 2 0 0 0-2 1.7l-.9 5.5A2 2 0 0 0 5.9 14z" className="km-tint"/>
  <path d="M15 4.5H6.8a2 2 0 0 0-2 1.7l-.9 5.5A2 2 0 0 0 5.9 14h4.6v3.4a2 2 0 0 0 2 2L15 13.8V4.5Zm0 0h3.2a1.6 1.6 0 0 1 1.6 1.6v6.2a1.6 1.6 0 0 1-1.6 1.6H15"/>
</>);

export const ThumbsUp = icon(<>
  <path d="M13.5 10V6.6a2 2 0 0 0-2-2L9 10.2v9.3h8.2a2 2 0 0 0 2-1.7l.9-5.5a2 2 0 0 0-2-2.3z" className="km-tint"/>
  <path d="M9 19.5h8.2a2 2 0 0 0 2-1.7l.9-5.5a2 2 0 0 0-2-2.3H13.5V6.6a2 2 0 0 0-2-2L9 10.2v9.3Zm0 0H5.8a1.6 1.6 0 0 1-1.6-1.6v-6.2a1.6 1.6 0 0 1 1.6-1.6H9"/>
</>);

export const Trash2 = icon(<>
  <path d="M6.5 7h11l-.8 11.8a2 2 0 0 1-2 1.8H9.3a2 2 0 0 1-2-1.8z" className="km-tint"/>
  <path d="M4.5 7h15M9.5 7V4.8A1.3 1.3 0 0 1 10.8 3.5h2.4a1.3 1.3 0 0 1 1.3 1.3V7"/>
  <path d="M6.5 7l.8 11.8a2 2 0 0 0 2 1.8h5.4a2 2 0 0 0 2-1.8L17.5 7"/>
  <path d="M10.5 11v5.5M13.5 11v5.5"/>
</>);

export const TrendingUp = icon(<>
  <path d="M3 17 8.5 11.5l3.8 3.6L20.5 6.8V17.5H3z" className="km-tint"/>
  <path d="m3 17 5.5-5.5 3.8 3.6L20.5 6.8"/>
  <path d="M15.8 6.8h4.7v4.7"/>
  <circle cx="20.5" cy="6.8" r="1.2" className="km-gold"/>
</>);

export const Upload = icon(<>
  <path d="M4.5 16v2.2A2.3 2.3 0 0 0 6.8 20.5h10.4a2.3 2.3 0 0 0 2.3-2.3V16"/>
  <path d="M12 15V4.5"/>
  <path d="m7.8 8.7 4.2-4.2 4.2 4.2"/>
</>);

export const UserPlus = icon(<>
  <circle cx="9" cy="7.5" r="3.6" className="km-tint"/>
  <circle cx="9" cy="7.5" r="3.6"/>
  <path d="M3.2 19.5a5.8 5.8 0 0 1 11.6 0"/>
  <path d="M19 8v5.6M16.2 10.8h5.6" className="km-gold-s" strokeWidth="2"/>
</>);

export const UserRound = icon(<>
  <circle cx="12" cy="8.2" r="4.2" className="km-tint"/>
  <path d="M4.5 20.2a7.5 7.5 0 0 1 15 0z" className="km-tint"/>
  <circle cx="12" cy="8.2" r="4.2"/>
  <path d="M4.5 20.2a7.5 7.5 0 0 1 15 0"/>
</>);

export const Users = icon(<>
  <circle cx="9.5" cy="8.2" r="3.8" className="km-tint"/>
  <circle cx="9.5" cy="8.2" r="3.8"/>
  <path d="M3 20a6.6 6.6 0 0 1 13 0"/>
  <circle cx="16.8" cy="9" r="2.6"/>
  <path d="M17.2 14.2a5.4 5.4 0 0 1 3.8 5.8"/>
</>);

export const UsersRound = icon(<>
  <circle cx="9.5" cy="8.2" r="3.8" className="km-tint"/>
  <path d="M3 20a6.6 6.6 0 0 1 13 0z" className="km-tint"/>
  <circle cx="9.5" cy="8.2" r="3.8"/>
  <path d="M3 20a6.6 6.6 0 0 1 13 0"/>
  <path d="M15.8 5.2a3.3 3.3 0 0 1 0 6.2" className="km-hi"/>
  <path d="M16.8 14a5.6 5.6 0 0 1 4.2 6"/>
</>);

export const Video = icon(<>
  <rect x="2.8" y="6.2" width="13.2" height="11.6" rx="3" className="km-tint"/>
  <rect x="2.8" y="6.2" width="13.2" height="11.6" rx="3"/>
  <path d="m16 10.2 4.3-2.5a.8.8 0 0 1 1.2.7v7.2a.8.8 0 0 1-1.2.7L16 13.8z"/>
  <circle cx="6.8" cy="10" r="1.1" className="km-gold"/>
</>);

export const X = icon(<>
  <path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>
</>);

export const Zap = icon(<>
  <path d="M6.2 17.3a8.2 8.2 0 1 1 11.6 0L12 11.8z" className="km-tint"/>
  <path d="M6.2 17.3a8.2 8.2 0 1 1 11.6 0"/>
  <path d="M7.5 8.9a5.2 5.2 0 0 1 7.3-1.78" className="km-hi"/>
  <path d="m12 11.8 3.9-3.9" className="km-gold-s" strokeWidth="2"/>
  <circle cx="12" cy="11.8" r="1.7" className="km-gold"/>
  <path d="M9.2 19.2h5.6"/>
</>);

export const AiInsight = icon(<>
  <path d="m15.5 3 1.2 3.8 3.8 1.2-3.8 1.2-1.2 3.8-1.2-3.8-3.8-1.2 3.8-1.2Z" className="km-accent"/>
  <path d="m15.5 3 1.2 3.8 3.8 1.2-3.8 1.2-1.2 3.8-1.2-3.8-3.8-1.2 3.8-1.2Z"/>
  <path d="m4.5 19.5 7.4-7.4"/>
  <path d="m9.8 14.2 2.1-2.1" className="km-gold-s" strokeWidth="2"/>
  <circle cx="7" cy="6.8" r="1.4" className="km-gold"/>
  <circle cx="18.2" cy="17.2" r="1.35" className="km-gold"/>
</>);

export const NavChevron = icon(<>
  <circle cx="6.8" cy="12" r="1.45" className="km-gold"/>
  <path d="m10.8 6.8 5.2 5.2-5.2 5.2"/>
</>);
