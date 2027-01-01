import type { ReactNode } from "react";

/*
 * The dashboard's own icons: small shapes cut from the colours of the
 * characters, two or three each. They have no outline and keep their colours
 * whether the item is selected or not.
 */
export const C = {
  ink: "#35191d",
  pink: "#f8bcb3",
  sun: "#f9bd5b",
  amber: "#e39a2d",
  green: "#72b08e",
  forest: "#2f6b50",
  sky: "#abcdea",
  batik: "#456489",
  rose: "#e8626d",
  paper: "#fdeeda",
};

export const Icon = ({ children }: { children: ReactNode }) => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    aria-hidden="true"
    focusable="false"
  >
    {children}
  </svg>
);
/** A line drawn as part of a shape, such as text on paper or a clock's hand. */
export const Line = ({
  d,
  color = C.ink,
  w = 1.8,
}: {
  d: string;
  color?: string;
  w?: number;
}) => (
  <path
    d={d}
    stroke={color}
    strokeWidth={w}
    strokeLinecap="round"
    strokeLinejoin="round"
    fill="none"
  />
);

export const HomeIcon = () => (
  <Icon>
    <path d="M4.5 10h15v9a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2z" fill={C.sun} />
    <path
      d="M11 2.9 1.9 10.4c-.8.7-.4 2 .7 2h18.8c1.1 0 1.5-1.3.7-2L13 2.9a1.6 1.6 0 0 0-2 0z"
      fill={C.rose}
    />
    <path d="M9.5 21v-4.5a2.5 2.5 0 0 1 5 0V21z" fill={C.ink} />
  </Icon>
);

export const PeopleIcon = () => (
  <Icon>
    <circle cx="16.4" cy="7.6" r="3.4" fill={C.batik} />
    <path
      d="M10.6 20c0-4.600 2.300-7.500 5.800-7.500s5.800 2.900 5.800 7.500z"
      fill={C.sky}
    />
    <circle cx="8.600" cy="8.400" r="3.900" fill={C.ink} />
    <path
      d="M1.800 21c0-5 2.700-7.900 6.800-7.900s6.800 2.900 6.800 7.900z"
      fill={C.rose}
    />
  </Icon>
);

export const ClassIcon = () => (
  <Icon>
    <path d="M2 11.500h20V19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z" fill={C.sun} />
    <path d="M7 8.800 12 5l5 3.800V21H7z" fill={C.amber} />
    <path d="M12 1.500h4.600l-1.200 1.700 1.200 1.700H12z" fill={C.rose} />
    <path d="M11.300 1.500h1.400v5h-1.400z" fill={C.ink} />
    <path d="M10 21v-4a2 2 0 0 1 4 0v4z" fill={C.ink} />
    <circle cx="12" cy="11" r="1.700" fill={C.paper} />
  </Icon>
);

export const SignpostIcon = () => (
  <Icon>
    <path d="M10.700 2.500a1.300 1.300 0 0 1 2.600 0V22h-2.600z" fill={C.ink} />
    <path
      d="M5 4.500h12.300L21 7.700l-3.700 3.200H5a1 1 0 0 1-1-1V5.500a1 1 0 0 1 1-1z"
      fill={C.sun}
    />
    <path
      d="M19 12.300H6.700L3 15.500l3.700 3.200H19a1 1 0 0 0 1-1v-4.400a1 1 0 0 0-1-1z"
      fill={C.green}
    />
  </Icon>
);

export const CapIcon = () => (
  <Icon>
    <path
      d="M6 11h12v5.500c0 1.900-2.700 3.300-6 3.300s-6-1.400-6-3.300z"
      fill={C.ink}
    />
    <path
      d="M11.200 4.300 1.900 8.600a1 1 0 0 0 0 1.800l9.300 4.300a2 2 0 0 0 1.600 0l9.300-4.300a1 1 0 0 0 0-1.800l-9.300-4.300a2 2 0 0 0-1.600 0z"
      fill={C.batik}
    />
    <Line d="M12 9.500l7.500 1.800v5" color={C.sun} w={1.7} />
    <circle cx="19.500" cy="17.300" r="1.700" fill={C.sun} />
  </Icon>
);

export const ClockIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="10" fill={C.batik} />
    <circle cx="12" cy="12" r="7.300" fill={C.paper} />
    <Line d="M12 7.800V12l2.900 1.900" color={C.rose} w={2} />
  </Icon>
);

export const PresentIcon = () => (
  <Icon>
    <rect x="3.500" y="3.500" width="17" height="18.500" rx="3" fill={C.sun} />
    <rect x="6" y="6.500" width="12" height="13" rx="1.500" fill={C.paper} />
    <path
      d="M8.500 3.500a1.500 1.500 0 0 1 1.500-1.500h4a1.500 1.500 0 0 1 1.500 1.500v2.700h-7z"
      fill={C.ink}
    />
    <Line d="m9 13.200 2.200 2.300 4-4.500" color={C.forest} w={2.3} />
  </Icon>
);

export const CalendarIcon = () => (
  <Icon>
    <path
      d="M2.500 8h19v10.500a3 3 0 0 1-3 3h-13a3 3 0 0 1-3-3z"
      fill={C.pink}
    />
    <path
      d="M2.500 9.500V6.700a3 3 0 0 1 3-3h13a3 3 0 0 1 3 3v2.800z"
      fill={C.rose}
    />
    <Line d="M7.500 2.500v3M16.500 2.500v3" w={2} />
    <rect
      x="12.700"
      y="13"
      width="5.300"
      height="5.300"
      rx="1.300"
      fill={C.ink}
    />
  </Icon>
);

export const ReportIcon = () => (
  <Icon>
    <rect
      x="2.500"
      y="12"
      width="5.400"
      height="9.500"
      rx="1.600"
      fill={C.sun}
    />
    <rect
      x="9.300"
      y="7"
      width="5.400"
      height="14.500"
      rx="1.600"
      fill={C.green}
    />
    <rect
      x="16.100"
      y="2.500"
      width="5.400"
      height="19"
      rx="1.600"
      fill={C.batik}
    />
  </Icon>
);

/** A report card: a folder with a ribbon and lines of marks. */
export const RaporIcon = () => (
  <Icon>
    <rect x="3.500" y="2" width="17" height="20" rx="2.600" fill={C.batik} />
    <rect
      x="6.300"
      y="4.800"
      width="11.400"
      height="14.400"
      rx="1.400"
      fill={C.paper}
    />
    <Line d="M8.800 9h4.200M8.800 12.500h2.500" />
    <path
      d="m13.600 16-.500 5.500 2.400-1.500 2.400 1.500-.500-5.500z"
      fill={C.rose}
    />
    <circle cx="15.500" cy="14.300" r="3.300" fill={C.sun} />
  </Icon>
);

export const StarIcon = () => (
  <Icon>
    <path d="m7.200 13-2 9 6.800-3.300L18.800 22l-2-9z" fill={C.rose} />
    <path
      d="m12 1.500 2.500 2 3.200-.2.900 3.100 2.700 1.700-1.100 3 1.100 3-2.700 1.700-.900 3.100-3.200-.200-2.500 2-2.500-2-3.200.200-.900-3.100-2.700-1.700 1.100-3-1.100-3 2.700-1.700.900-3.100 3.200.200z"
      fill={C.sun}
    />
    <circle cx="12" cy="11.100" r="4" fill={C.paper} />
  </Icon>
);

export const SettingsIcon = () => (
  <Icon>
    <rect x="2" y="5.300" width="20" height="4" rx="2" fill={C.sky} />
    <rect x="2" y="14.700" width="20" height="4" rx="2" fill={C.sky} />
    <circle cx="15.800" cy="7.300" r="4" fill={C.batik} />
    <circle cx="8.200" cy="16.700" r="4" fill={C.rose} />
  </Icon>
);

export const TaskIcon = () => (
  <Icon>
    <path
      d="M3.500 4.500A2.500 2.500 0 0 1 6 2h7.500L18 6.500V19a2.500 2.500 0 0 1-2.500 2.500H6A2.500 2.500 0 0 1 3.500 19z"
      fill={C.sky}
    />
    <path
      d="M13.500 2 18 6.500h-3a1.500 1.500 0 0 1-1.500-1.500z"
      fill={C.batik}
    />
    <Line d="M7 10.500h5.500M7 14.300h3.500" color={C.batik} />
    <path d="m18.600 9.300 3 3-7.400 7.400-3.900.900.900-3.900z" fill={C.sun} />
    <path d="m11.200 16.700 3 3-3.900.900z" fill={C.ink} />
  </Icon>
);

export const BookIcon = () => (
  <Icon>
    <path
      d="M1.500 5.500C5 4 9 4.300 12 6.300V21c-3-2-7-2.300-10.500-.8z"
      fill={C.green}
    />
    <path
      d="M22.500 5.500C19 4 15 4.300 12 6.300V21c3-2 7-2.300 10.500-.8z"
      fill={C.forest}
    />
    <path
      d="M15.500 4.500h3.700v7.300l-1.850-1.500-1.850 1.500z"
      fill={C.sun}
    />
  </Icon>
);

export const QuestionsIcon = () => (
  <Icon>
    <rect x="2" y="6" width="14" height="16" rx="3" fill={C.pink} />
    <rect x="7" y="2" width="15" height="17" rx="3" fill={C.rose} />
    <Line
      d="M12.200 8.200a2.300 2.300 0 1 1 3.500 2c-.8.500-1.200.9-1.200 1.900"
      color="#fff"
      w={2}
    />
    <circle cx="14.500" cy="15.300" r="1.250" fill="#fff" />
  </Icon>
);

export const TalkIcon = () => (
  <Icon>
    <path
      d="M4.500 2.500h10A3 3 0 0 1 17.500 5.500v5a3 3 0 0 1-3 3H8L4 17v-3.550a3 3 0 0 1-2.500-2.950v-5a3 3 0 0 1 3-3z"
      fill={C.green}
    />
    <path
      d="M10.500 9h9a3 3 0 0 1 3 3v4.500a3 3 0 0 1-2.500 2.950V22.500l-3.500-3h-6a3 3 0 0 1-3-3V12a3 3 0 0 1 3-3z"
      fill={C.sun}
    />
    <Line d="M11.700 14.300h.01M15 14.300h.01M18.300 14.300h.01" w={2.2} />
  </Icon>
);

export const NoteIcon = () => (
  <Icon>
    <path
      d="M2.500 5a2.500 2.500 0 0 1 2.500-2.500h14A2.500 2.500 0 0 1 21.500 5v10L15 21.500H5A2.500 2.500 0 0 1 2.500 19z"
      fill={C.sun}
    />
    <path d="M21.500 15H17a2 2 0 0 0-2 2v4.500z" fill={C.amber} />
    <Line d="M7 8.500h10M7 12.500h6.500" />
  </Icon>
);

export const MailIcon = () => (
  <Icon>
    <rect x="1.500" y="4.500" width="21" height="15.500" rx="3" fill={C.rose} />
    <path
      d="M2.300 6.300A3 3 0 0 1 4.500 4.500h15a3 3 0 0 1 2.200 1.800L13.600 13a2.600 2.600 0 0 1-3.200 0z"
      fill={C.paper}
    />
  </Icon>
);

export const PersonIcon = () => (
  <Icon>
    <circle cx="12" cy="7.300" r="4.800" fill={C.ink} />
    <path d="M3 22c0-5.700 3.500-9 9-9s9 3.300 9 9z" fill={C.green} />
  </Icon>
);

export const LeaveIcon = () => (
  <Icon>
    <path
      d="M3 4.500A2.500 2.500 0 0 1 5.500 2h7A2.500 2.500 0 0 1 15 4.500v15a2.500 2.500 0 0 1-2.500 2.500h-7A2.500 2.500 0 0 1 3 19.500z"
      fill={C.batik}
    />
    <Line
      d="M10 12h11M17.300 8.300 21 12l-3.700 3.700"
      color={C.rose}
      w={2.4}
    />
  </Icon>
);

export const MenuIcon = () => (
  <Icon>
    <rect
      x="2.500"
      y="2.500"
      width="8.500"
      height="8.500"
      rx="2.500"
      fill={C.rose}
    />
    <rect
      x="13"
      y="2.500"
      width="8.500"
      height="8.500"
      rx="2.500"
      fill={C.sun}
    />
    <rect
      x="2.500"
      y="13"
      width="8.500"
      height="8.500"
      rx="2.500"
      fill={C.green}
    />
    <rect
      x="13"
      y="13"
      width="8.500"
      height="8.500"
      rx="2.500"
      fill={C.batik}
    />
  </Icon>
);

export const BellIcon = () => (
  <Icon>
    <path d="M9 19h6a3 3 0 0 1-6 0z" fill={C.ink} />
    <path
      d="M10.700 2.300a1.300 1.300 0 0 1 2.600 0v.9c3.200.6 5.200 3.100 5.200 6.600 0 3.900 1 5.400 2.300 6.800.8.900.2 2.400-1.100 2.400H4.300c-1.300 0-1.900-1.500-1.100-2.400 1.300-1.400 2.300-2.900 2.300-6.800 0-3.500 2-6 5.200-6.600z"
      fill={C.sun}
    />
  </Icon>
);

export const HelpIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="10" fill={C.sky} />
    <Line
      d="M9.300 9.500a2.700 2.700 0 1 1 4.200 2.200c-1 .7-1.500 1.200-1.500 2.300"
      w={2.1}
    />
    <circle cx="12" cy="17.200" r="1.300" fill={C.ink} />
  </Icon>
);
