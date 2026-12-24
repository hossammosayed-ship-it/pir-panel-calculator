import { ChemicalComponent, ComponentType, Formulation, FacingMaterial } from './types';

export const DEFAULT_DENSITY = 40; // kg/m3

export const MATERIAL_DENSITIES: Record<FacingMaterial, number> = {
  [FacingMaterial.Steel]: 7850,       // kg/m3 (carbon steel)
  [FacingMaterial.Aluminum]: 2700,    // kg/m3
  [FacingMaterial.StainlessSteel]: 7900 // kg/m3 (grade 304 approx.)
};

export const DEFAULT_COMPONENTS: ChemicalComponent[] = [
  {
    id: 'iso',
    name: 'ISO / آيزو',
    type: ComponentType.Isocyanate,
    parts: 180,
    color: '#0f172a',
    description: 'Isocyanate (A-side) / مادة الآيزو'
  },
  {
    id: 'poly',
    name: 'Polyol / بوليول',
    type: ComponentType.Polyol,
    parts: 100,
    color: '#3b82f6',
    description: 'Polyol base (B-side) / البوليول الأساسي'
  },
  {
    id: 'add',
    name: 'Additive / إضافات',
    type: ComponentType.Additive,
    parts: 0,
    color: '#8b5cf6',
    description: 'Additives (flame retardant and others) / إضافات'
  },
  {
    id: 'cat',
    name: 'Catalyst / محفز',
    type: ComponentType.Catalyst,
    parts: 2.5,
    color: '#ef4444',
    description: 'Reaction catalyst / محفز التفاعل'
  },
  {
    id: 'pent',
    name: 'Pentane / بنتان',
    type: ComponentType.Pentane,
    parts: 12,
    color: '#f59e0b',
    description: 'Blowing agent / مادة النفخ'
  },
];

/**
 * The two recipes below are examples, not production formulations.
 *
 * They are round numbers chosen so the app has something to show on first run:
 * enough to see how the ratios behave and what the output looks like. A real
 * recipe belongs to whoever owns the line and the supplier system on it, and is
 * entered by hand (or saved locally) in the app.
 */
export const DEFAULT_FORMULATION: Formulation = {
  name: 'Example recipe (illustrative)',
  components: DEFAULT_COMPONENTS
};

export const EXAMPLE_THIN_FORMULATION: Formulation = {
  name: 'Example thin panel (illustrative)',
  components: [
  {
    id: 'iso',
    name: 'ISO / آيزو',
    type: ComponentType.Isocyanate,
    parts: 190,
    color: '#0f172a',
    description: 'Isocyanate (A-side) / مادة الآيزو'
  },
  {
    id: 'poly',
    name: 'Polyol / بوليول',
    type: ComponentType.Polyol,
    parts: 100,
    color: '#3b82f6',
    description: 'Polyol base (B-side) / البوليول الأساسي'
  },
  {
    id: 'add',
    name: 'Additive / إضافات',
    type: ComponentType.Additive,
    parts: 0,
    color: '#8b5cf6',
    description: 'Additives (flame retardant and others) / إضافات'
  },
  {
    id: 'cat',
    name: 'Catalyst / محفز',
    type: ComponentType.Catalyst,
    parts: 3.0,
    color: '#ef4444',
    description: 'Reaction catalyst / محفز التفاعل'
  },
  {
    id: 'pent',
    name: 'Pentane / بنتان',
    type: ComponentType.Pentane,
    parts: 13,
    color: '#f59e0b',
    description: 'Blowing agent / مادة النفخ'
  },
]
};

/** Built-in examples offered in the recipe dropdown. */
export const EXAMPLE_PRESETS: Formulation[] = [
  DEFAULT_FORMULATION,
  EXAMPLE_THIN_FORMULATION
];
