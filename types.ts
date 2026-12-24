
export enum ComponentType {
  Isocyanate = 'ISO',
  Polyol = 'Polyol',
  Additive = 'Additive',
  Catalyst = 'Catalyst',
  Pentane = 'Pentane'
}

export interface ChemicalComponent {
  id: string;
  name: string;
  type: ComponentType;
  parts: number; // Parts per Hundred Polyol usually, or relative parts
  color: string;
  description?: string;
  specificGravity?: number;
}

export interface Formulation {
  name: string;
  supplier?: string;
  components: ChemicalComponent[];
  /** Gel time he records for this recipe, seconds. Absent on recipes saved before it existed. */
  gelTime?: number | null;
  /** Contact time he records for this recipe, seconds. Absent on recipes saved before it existed. */
  contactTime?: number | null;
  /** Line speed he runs this recipe at, m/min. Absent on recipes saved before it existed. */
  lineSpeed?: number | null;
}

export interface PanelDimensions {
  length: number; // meters
  width: number; // meters
  thickness: number; // millimeters
  count: number;
}

export interface PrimerResult {
  iso: number;    // kg
  polyol: number; // kg
  total: number;  // kg
}

export interface CalculationResult {
  totalWeight: number;
  volume: number;
  componentWeights: Record<string, number>; // Component ID -> Weight in kg
  primer: PrimerResult;
}

export interface ReverseCalculationResult {
  maxMeters: number;
  totalSystemWeight: number; // The total weight of all foam components needed
  requiredQuantities: Record<string, number>; // How much of each other component is needed
}

export enum CalculationMode {
  ByDimensions = 'Dimensions',
  ByTotalWeight = 'TotalWeight'
}

export enum FacingMaterial {
  Steel = 'Steel',
  Aluminum = 'Aluminum',
  StainlessSteel = 'Stainless Steel'
}