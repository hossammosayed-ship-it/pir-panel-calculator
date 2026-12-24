
import { Formulation, CalculationResult, PanelDimensions, PrimerResult } from '../types';

/**
 * Calculates the volume of a 1-meter length segment of the panel.
 * @param width Width in meters
 * @param thicknessMm Thickness in millimeters
 * @returns Volume in cubic meters (m³)
 */
export const calculateVolumePerMeter = (width: number, thicknessMm: number): number => {
  const thicknessM = thicknessMm / 1000;
  // Volume for 1 meter length = width * thickness * 1.0
  return width * thicknessM * 1.0;
};

/**
 * Calculates the total weight (mass) of a 1-meter segment based on volume and density.
 * @param volume Volume in m³
 * @param density Density in kg/m³
 * @returns Mass in kg
 */
export const calculateLinearMass = (volume: number, density: number): number => {
  return volume * density;
};

/**
 * Calculates Primer consumption based on specific coverage and ratio.
 * @param width Panel width in meters
 * @param coverageGsm Coverage in grams per square meter (default 100)
 * @param isoPart Parts of Isocyanate (default 110)
 * @param polyolPart Parts of Polyol (default 100)
 * @returns PrimerResult object with kg values
 */
export const calculatePrimer = (
  width: number, 
  coverageGsm: number = 100, 
  isoPart: number = 110, 
  polyolPart: number = 100
): PrimerResult => {
  // Target coverage: coverageGsm g/m2 = coverageGsm / 1000 kg/m2
  // Total mix per linear meter = (coverage / 1000) * width * 1.0
  const totalMixKg = (coverageGsm / 1000) * width;

  const totalParts = isoPart + polyolPart;
  
  if (totalParts === 0) {
      return { iso: 0, polyol: 0, total: 0 };
  }

  return {
    iso: (isoPart / totalParts) * totalMixKg,
    polyol: (polyolPart / totalParts) * totalMixKg,
    total: totalMixKg
  };
};

/**
 * Distributes the total weight among components based on formulation parts.
 * @param formulation The chemical formulation
 * @param totalWeight The total mass to distribute (kg)
 * @param volume The volume associated with this mass (m³)
 * @returns Partial CalculationResult object
 */
export const calculateComponentWeights = (
  formulation: Formulation,
  totalWeight: number,
  volume: number
): Omit<CalculationResult, 'primer'> => {
  // Total Parts = Sum of all component parts
  const totalParts = formulation.components.reduce((sum, comp) => sum + comp.parts, 0);
  
  const weights: Record<string, number> = {};
  
  if (totalParts > 0 && totalWeight > 0) {
    formulation.components.forEach(comp => {
      // Weight = (Component Ratio * Total Output) / Sum of Ratios
      weights[comp.id] = (comp.parts / totalParts) * totalWeight;
    });
  }

  return {
    totalWeight,
    volume,
    componentWeights: weights
  };
};

/**
 * Orchestrates the full calculation flow.
 * Note: Primer is no longer calculated here as it has been moved to a separate page.
 */
export const performFullCalculation = (
  dimensions: PanelDimensions,
  density: number,
  formulation: Formulation
): CalculationResult => {
  const volume = calculateVolumePerMeter(dimensions.width, dimensions.thickness);
  const totalWeight = calculateLinearMass(volume, density);
  const mainResults = calculateComponentWeights(formulation, totalWeight, volume);
  
  // Return placeholder for primer to satisfy interface until refactored, 
  // or logic handled in component. 
  // We keep the interface for now but zero it out here.
  return {
    ...mainResults,
    primer: { iso: 0, polyol: 0, total: 0 }
  };
};