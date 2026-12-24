import { useTranslation } from '../hooks/useTranslation';

import { utils, writeFile } from 'xlsx';
import { CalculationResult, Formulation, PanelDimensions } from '../types';

export const generateExcelReport = (
  result: CalculationResult,
  formulation: Formulation,
  dimensions: PanelDimensions,
  totalMeters: number
) => {
  // Create a new workbook
  const wb = utils.book_new();

  // Helper to create visual bars
  const createBar = (percentage: number): string => {
    // 1 block = 2% approx, max 50 chars
    const blocks = Math.round(percentage / 2); 
    return '█'.repeat(blocks);
  };

  // --- Sheet 1: Summary & Inputs ---
  const summaryData = [
    ["PIR Master Calculator - Production Report"],
    ["Generated On", new Date().toLocaleString()],
    [],
    ["--- Input Specifications / المدخلات ---"],
    ["Panel Width (m) / عرض اللوح", dimensions.width],
    ["Panel Thickness (mm) / سماكة اللوح", dimensions.thickness],
    ["Calculated Density (kg/m³) / الكثافة", (result.totalWeight / (dimensions.width * (dimensions.thickness/1000))).toFixed(2)],
    ["Total Order Length (m) / طول الطلبية", totalMeters],
    [],
    ["--- Production Results (Per Meter) / النتائج لكل متر ---"],
    ["Total Foam Output (kg/m) / الخرج الكلي", result.totalWeight.toFixed(4)],
    ["Volumetric Flow (m³/m) / التدفق الحجمي", result.volume.toFixed(5)],
    ["Linear Mass (g/m) / الوزن الغرامي", (result.totalWeight * 1000).toFixed(2)],
  ];

  if (totalMeters > 0) {
    summaryData.push(
        [],
        ["--- Project Totals / إجمالي المشروع ---"],
        ["Total Foam Weight (kg) / الوزن الكلي", (result.totalWeight * totalMeters).toFixed(2)],
        ["Total Foam Volume (m³) / الحجم الكلي", (result.volume * totalMeters).toFixed(2)],
    );
  }

  const wsSummary = utils.aoa_to_sheet(summaryData);
  
  // Adjust column widths for better readability
  wsSummary['!cols'] = [{ wch: 35 }, { wch: 20 }];
  
  utils.book_append_sheet(wb, wsSummary, "Summary");

  // --- Sheet 2: Detailed Composition ---
  const tableHeaders = [
    "Component Name / المكون", 
    "Type / النوع", 
    "Parts (phr) / الأجزاء", 
    "Mix Ratio (%) / النسبة", 
    "Visual Distribution / التوزيع", 
    "Consumption (g/m) / غرام/متر", 
    "Consumption (kg/m) / كغ/متر"
  ];
  
  if (totalMeters > 0) {
    tableHeaders.push("Total Project Required (kg) / الإجمالي المطلوب");
  }

  const compositionRows = formulation.components.map(comp => {
    const weightKg = result.componentWeights[comp.id] || 0;
    const percentage = result.totalWeight > 0 ? (weightKg / result.totalWeight) * 100 : 0;
    
    const row = [
      comp.name,
      comp.type,
      comp.parts,
      `${percentage.toFixed(2)}%`,
      createBar(percentage), // Visual Bar
      (weightKg * 1000).toFixed(2), // g/m
      weightKg.toFixed(4), // kg/m
    ];

    if (totalMeters > 0) {
      row.push((weightKg * totalMeters).toFixed(2));
    }
    return row;
  });

  const wsDetail = utils.aoa_to_sheet([tableHeaders, ...compositionRows]);
  
  // Set column widths
  wsDetail['!cols'] = [
    { wch: 25 }, // Name
    { wch: 15 }, // Type
    { wch: 15 }, // Parts
    { wch: 15 }, // Mix %
    { wch: 30 }, // Visual Bar Column
    { wch: 25 }, // g/m
    { wch: 25 }, // kg/m
    { wch: 30 }  // Total Project
  ];

  utils.book_append_sheet(wb, wsDetail, "Composition Details");

  // --- Sheet 3: Visual Graphs (Replacing raw data) ---
  const graphHeaders = ["Component / المكون", "Mix % / النسبة", "Distribution Graph / الرسم البياني"];
  const graphData = formulation.components.map(comp => {
      const weight = result.componentWeights[comp.id] || 0;
      const percentage = result.totalWeight > 0 ? (weight / result.totalWeight) * 100 : 0;
      
      return [
        comp.name,
        `${percentage.toFixed(1)}%`,
        createBar(percentage)
      ];
  });
  
  const wsGraph = utils.aoa_to_sheet([graphHeaders, ...graphData]);
  wsGraph['!cols'] = [{ wch: 25 }, { wch: 10 }, { wch: 50 }]; // Wide column for the graph
  
  utils.book_append_sheet(wb, wsGraph, "Visual Graphs");

  // Generate File
  const filename = `PIR_Calc_${dimensions.thickness}mm_${new Date().toISOString().slice(0,10)}.xlsx`;
  writeFile(wb, filename);
};