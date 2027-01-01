import type { ComponentType } from "react";
import { BookIcon, C, Icon, Line, PeopleIcon } from "./icons";

/** One small picture per school subject, cut from the same shapes as the menu. */

const RulerIcon = () => (
  <Icon>
    <path
      d="M3 4.600a1.300 1.300 0 0 1 2.200-.900L20.300 18.800a1.300 1.300 0 0 1-.900 2.200H4.300A1.300 1.300 0 0 1 3 19.700z"
      fill={C.sun}
    />
    <path d="M6.800 12.200v5h5z" fill={C.paper} />
    <Line d="M16.500 4v5.500M13.750 6.750h5.500" color={C.rose} w={2.4} />
  </Icon>
);

const MagnetIcon = () => (
  <Icon>
    <path
      d="M3.500 7h5.300v6a3.200 3.200 0 0 0 6.400 0V7h5.300v6a8.500 8.500 0 0 1-17 0z"
      fill={C.rose}
    />
    <path
      d="M3.500 3.500a1 1 0 0 1 1-1h3.300a1 1 0 0 1 1 1V7H3.500z"
      fill={C.ink}
    />
    <path
      d="M15.200 3.500a1 1 0 0 1 1-1h3.300a1 1 0 0 1 1 1V7h-5.300z"
      fill={C.ink}
    />
  </Icon>
);

const FlaskIcon = () => (
  <Icon>
    <path
      d="M9 3h6v6l5.600 9.200a2.200 2.200 0 0 1-1.900 3.300H5.300a2.200 2.200 0 0 1-1.900-3.300L9 9z"
      fill={C.paper}
    />
    <path
      d="M6.600 13h10.800l3.200 5.200a2.200 2.200 0 0 1-1.900 3.300H5.300a2.200 2.200 0 0 1-1.900-3.300z"
      fill={C.green}
    />
    <rect x="7.500" y="2" width="9" height="2.800" rx="1.400" fill={C.batik} />
    <circle cx="10" cy="17.500" r="1.500" fill={C.paper} />
    <circle cx="14" cy="15.600" r="1" fill={C.paper} />
  </Icon>
);

const LeafIcon = () => (
  <Icon>
    <path
      d="M4.600 18.500C2.500 9 9.500 2.500 21.500 2.800c.6 11.700-6.200 19-16.900 15.700z"
      fill={C.green}
    />
    <Line d="M3 21.500C6 15 9.800 11.300 15.300 8.700" color={C.forest} w={2} />
  </Icon>
);

const ReaderIcon = () => (
  <Icon>
    <path
      d="M6.500 2H18a2 2 0 0 1 2 2v13H6.500A2.500 2.500 0 0 0 4 19.500v-15A2.500 2.500 0 0 1 6.500 2z"
      fill={C.rose}
    />
    <path d="M6.500 17H20v5H6.500a2.500 2.500 0 0 1 0-5z" fill={C.paper} />
    <Line
      d="M8.800 13.300 12 5.700l3.200 7.600M10 10.800h4"
      color="#fff"
      w={1.9}
    />
  </Icon>
);

const HelloIcon = () => (
  <Icon>
    <path
      d="M5 3h14a3 3 0 0 1 3 3v8.500a3 3 0 0 1-3 3h-7.500L6.500 22v-4.500H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z"
      fill={C.batik}
    />
    <Line
      d="M7.500 7v6.500M12 7v6.500M7.500 10.300H12M16.200 10v3.500M16.200 7h.01"
      color={C.paper}
      w={2}
    />
  </Icon>
);

const ComputerIcon = () => (
  <Icon>
    <path d="M9.500 16h5l.8 5h-6.600z" fill={C.sky} />
    <rect
      x="6.500"
      y="19.700"
      width="11"
      height="2.300"
      rx="1.150"
      fill={C.batik}
    />
    <rect x="2" y="3" width="20" height="14.500" rx="2.500" fill={C.batik} />
    <rect
      x="4.200"
      y="5.200"
      width="15.600"
      height="10.100"
      rx="1"
      fill={C.ink}
    />
    <Line d="m7 8 2.300 2.200L7 12.400" color={C.sun} />
    <Line d="M11.500 12.400H15" color={C.green} />
  </Icon>
);

const FlagIcon = () => (
  <Icon>
    <path d="M5.500 3.500h15l-2 9h-13z" fill="#fff" />
    <path d="M5.500 3.500h15L19.500 8h-14z" fill={C.rose} />
    <path d="M3.300 3a1.300 1.300 0 0 1 2.600 0v19H3.300z" fill={C.ink} />
  </Icon>
);

const CandiIcon = () => (
  <Icon>
    <path d="M12 1.500 14.300 6H9.700z" fill={C.ink} />
    <rect x="8" y="5.500" width="8" height="5" rx="1" fill={C.sun} />
    <rect
      x="5.300"
      y="9.800"
      width="13.400"
      height="7.200"
      rx="1"
      fill={C.amber}
    />
    <rect
      x="2.500"
      y="16.200"
      width="19"
      height="5.300"
      rx="1.200"
      fill={C.sun}
    />
    <path d="M9.800 21.500V15a2.200 2.200 0 0 1 4.400 0v6.500z" fill={C.ink} />
  </Icon>
);

const CoinIcon = () => (
  <Icon>
    <circle cx="15" cy="9" r="7" fill={C.amber} />
    <circle cx="9.500" cy="14" r="7.500" fill={C.sun} />
    <circle
      cx="9.500"
      cy="14"
      r="4.600"
      stroke={C.amber}
      strokeWidth="1.600"
      fill="none"
    />
    <Line d="M9.500 12.300v3.400" w={2} />
  </Icon>
);

const GlobeIcon = () => (
  <Icon>
    <path d="M10.700 17h2.600v5h-2.600z" fill={C.ink} />
    <rect x="6.500" y="20" width="11" height="2.300" rx="1.150" fill={C.ink} />
    <circle cx="12" cy="9.800" r="8.300" fill={C.sky} />
    <path
      d="M6 4c3-1.500 5.500-.8 6 .8.500 1.700-1.500 2.200-1 3.900.4 1.400-1.800 3-3.500 2.300C5 10 4 9 3.900 8.500 4 6.500 5 5 6 4zM14.500 10c2-.9 4.500-.4 5.700.6-.4 3-2.200 5.400-4.700 6.600-1.700-1-3.300-6-1-7.200z"
      fill={C.green}
    />
  </Icon>
);

const PaletteIcon = () => (
  <Icon>
    <path
      d="M12 2.500c5.500 0 10 3.600 10 8.300 0 3.200-2.400 4.700-5 4.700h-1.700c-1.500 0-2 1.200-1.300 2.300.9 1.500 0 3.700-2.500 3.700C6 21.500 2 17.300 2 12s4.500-9.500 10-9.500z"
      fill={C.amber}
    />
    <circle cx="7" cy="11" r="1.800" fill={C.rose} />
    <circle cx="11" cy="6.800" r="1.800" fill={C.paper} />
    <circle cx="16.500" cy="8.800" r="1.800" fill={C.batik} />
  </Icon>
);

const BallIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="10" fill={C.amber} />
    <Line
      d="M12 2v20M2 12h20M5 5c3.700 3.700 3.700 10.300 0 14M19 5c-3.700 3.700-3.700 10.300 0 14"
      w={1.6}
    />
  </Icon>
);

const ToolIcon = () => (
  <Icon>
    <path d="m13 11 8 8a2.100 2.100 0 0 1-3 3l-8-8z" fill={C.rose} />
    <path
      d="M15 6.200A6.500 6.500 0 0 0 7.300 2.500l3.400 3.400-.8 3.200-3.200.8-3.400-3.400A6.500 6.500 0 0 0 11 14.200 6.500 6.500 0 0 0 15 6.200z"
      fill={C.batik}
    />
  </Icon>
);

export type Hue = "pink" | "sun" | "green" | "sky";
type Look = { icon: ComponentType; hue: Hue };

/** Found by the words in the name, since schools write their own subjects. */
const LOOKS: [RegExp, Look][] = [
  [
    /inggris|arab|jepang|jerman|mandarin|prancis|korea/,
    { icon: HelloIcon, hue: "sky" },
  ],
  [/bahasa|sastra/, { icon: ReaderIcon, hue: "pink" }],
  [/matematika/, { icon: RulerIcon, hue: "sun" }],
  [/fisika/, { icon: MagnetIcon, hue: "sky" }],
  [/kimia|\bipas?\b|alam/, { icon: FlaskIcon, hue: "pink" }],
  [/biologi/, { icon: LeafIcon, hue: "green" }],
  [
    /informatika|komputer|jaringan|program|digital|\btik\b/,
    { icon: ComputerIcon, hue: "sky" },
  ],
  [/pancasila|kewarganegaraan|ppkn|\bpkn\b/, { icon: FlagIcon, hue: "sky" }],
  [/sejarah/, { icon: CandiIcon, hue: "sun" }],
  [
    /ekonomi|akuntansi|wirausaha|bisnis|pemasaran/,
    { icon: CoinIcon, hue: "green" },
  ],
  [/geografi|\bips\b|sosial/, { icon: GlobeIcon, hue: "green" }],
  [/sosiologi|antropologi|bimbingan/, { icon: PeopleIcon, hue: "pink" }],
  [/seni|desain|musik/, { icon: PaletteIcon, hue: "pink" }],
  [/olahraga|jasmani|pjok|penjas/, { icon: BallIcon, hue: "sky" }],
  [
    /keahlian|kejuruan|teknik|praktik|prakarya|mesin|otomotif|listrik/,
    { icon: ToolIcon, hue: "sun" },
  ],
];

export const lookOf = (subject: string): Look =>
  LOOKS.find(([words]) => words.test(subject.toLowerCase()))?.[1] ?? {
    icon: BookIcon,
    hue: "sun",
  };
