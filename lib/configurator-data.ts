import sideProfileImg from '@/src/assets/images/kairos_side_profile_1796642722580.jpg';
import topViewImg from '@/src/assets/images/kairos_top_view_1796642723036.jpg';
import wheelSheetImg from '@/src/assets/images/kairos_wheel_sheet_1796642723959.jpg';
import interiorAlabasterImg from '@/src/assets/images/kairos_interior_alabaster_1796642724377.jpg';
import interiorEspressoImg from '@/src/assets/images/kairos_interior_espresso_1796642724076.jpg';
import interiorSlateImg from '@/src/assets/images/kairos_interior_slate_1796642725764.jpg';

export type StepId = 'colours' | 'wheels' | 'interior' | 'finish';

export const BRAND_NAME = 'KAIROS GT';
export const BASE_PRICE = 214000;

export interface PaintOption {
  id: 'titanium' | 'aegean' | 'cypress' | 'champagne';
  num: string;
  name: string;
  finishNote: string;
  price: number;
  dot: string;
  tone: string;
  tintRgb: [number, number, number] | null;
}

export interface WheelOption {
  id: 'turbine' | 'splity' | 'blade';
  num: string;
  name: string;
  subtitle: string;
  price: number;
  hubX: number;
  hubY: number;
}

export interface MaterialOption {
  id: 'alabaster' | 'espresso' | 'slate' | 'obsidian';
  num: string;
  title: string;
  subtitle: string;
  fullName: string;
  price: number;
  src: string;
  monochromeCarbon?: boolean;
}

export const SIDE_SOURCE_URL = sideProfileImg.src;
export const TOP_SOURCE_URL = topViewImg.src;
export const WHEEL_SHEET_URL = wheelSheetImg.src;

export const PAINTS: PaintOption[] = [
  {
    id: 'titanium',
    num: '01',
    name: 'Titanium',
    finishNote: 'Liquid Silver Metallic',
    price: 0,
    dot: '#b8bcc2',
    tone: '#0f1115',
    tintRgb: null,
  },
  {
    id: 'aegean',
    num: '02',
    name: 'Aegean',
    finishNote: 'Deep Cobalt Metallic',
    price: 2400,
    dot: '#266094',
    tone: '#06111c',
    tintRgb: [46, 108, 168],
  },
  {
    id: 'cypress',
    num: '03',
    name: 'Cypress',
    finishNote: 'Satin Forest Metallic',
    price: 2400,
    dot: '#2a5c46',
    tone: '#07130e',
    tintRgb: [52, 112, 86],
  },
  {
    id: 'champagne',
    num: '04',
    name: 'Champagne',
    finishNote: 'Warm Bronze Metallic',
    price: 3200,
    dot: '#9c7450',
    tone: '#16100b',
    tintRgb: [176, 134, 96],
  },
];

// Measured centers on 1376x768 kairos_wheel_sheet
export const WHEELS: WheelOption[] = [
  {
    id: 'turbine',
    num: '01',
    name: 'Aero Turbine',
    subtitle: '21" Forged Titanium',
    price: 0,
    hubX: 235,
    hubY: 378,
  },
  {
    id: 'splity',
    num: '02',
    name: 'Split-Y Forged',
    subtitle: '21" Satin Bronze',
    price: 3800,
    hubX: 684,
    hubY: 380,
  },
  {
    id: 'blade',
    num: '03',
    name: 'Stealth Blade',
    subtitle: '22" Carbon Aero',
    price: 5400,
    hubX: 1140,
    hubY: 380,
  },
];

export const MATERIALS: MaterialOption[] = [
  {
    id: 'alabaster',
    num: '01',
    title: 'Chalk Aniline',
    subtitle: 'Touring Leather',
    fullName: 'Chalk Aniline — Touring Leather',
    price: 0,
    src: interiorAlabasterImg.src,
  },
  {
    id: 'espresso',
    num: '02',
    title: 'Saddle Espresso',
    subtitle: 'GT Carbon Buckets',
    fullName: 'Saddle Espresso — GT Carbon Buckets',
    price: 4200,
    src: interiorEspressoImg.src,
  },
  {
    id: 'slate',
    num: '03',
    title: 'Slate Alcantara',
    subtitle: 'Apex Track Trim',
    fullName: 'Slate Alcantara — Apex Track Trim',
    price: 5500,
    src: interiorSlateImg.src,
  },
  {
    id: 'obsidian',
    num: '04',
    title: 'Obsidian Carbon',
    subtitle: 'Monochrome Spec',
    fullName: 'Obsidian Carbon — Monochrome Spec',
    price: 6200,
    src: interiorSlateImg.src,
    monochromeCarbon: true,
  },
];

export interface TabDef {
  label: string;
  step?: StepId;
  index: number;
}

export const TABS: TabDef[] = [
  { label: 'Power', index: 0 },
  { label: 'Aero', index: 1 },
  { label: 'Colours', step: 'colours', index: 2 },
  { label: 'Wheels', step: 'wheels', index: 3 },
  { label: 'Interior', step: 'interior', index: 4 },
  { label: 'Finish', step: 'finish', index: 5 },
];

export const STEP_TO_TAB_INDEX: Record<StepId, number> = {
  colours: 2,
  wheels: 3,
  interior: 4,
  finish: 5,
};

export const STEP_ORDER: StepId[] = ['colours', 'wheels', 'interior', 'finish'];

// Measured timing & radius tables
export const WIPE_TABLE: Array<[number, number]> = [
  [0, 0],
  [0.03, 0.03],
  [0.086, 0.26],
  [0.157, 0.53],
  [0.229, 0.68],
  [0.3, 0.77],
  [0.371, 0.85],
  [0.443, 0.895],
  [0.57, 0.945],
  [0.72, 0.975],
  [1, 1],
];

export const COLOUR_CIRCLE_TABLE: Array<[number, number]> = [
  [0, 15],
  [0.25, 64],
  [0.53, 316],
];

export const INTERIOR_DISC_TABLE: Array<[number, number]> = [
  [0, 9],
  [0.07, 14],
  [0.15, 19],
  [0.22, 25],
  [0.28, 29],
  [0.37, 38],
  [0.43, 62],
  [0.52, 110],
  [0.58, 200],
  [0.65, 330],
];

export const MATERIAL_CIRCLE_TABLE: Array<[number, number]> = [
  [0, 2.6],
  [0.15, 5],
  [0.22, 9],
  [0.3, 14],
  [0.39, 21],
  [0.45, 28],
  [0.54, 40],
  [0.62, 57],
  [0.69, 80],
  [0.77, 130],
  [0.84, 190],
  [0.92, 260],
  [0.99, 350],
];
