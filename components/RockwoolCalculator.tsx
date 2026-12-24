import { useTranslation } from '../hooks/useTranslation';
import React, { useState, useMemo, useRef } from 'react';
import { Ruler, Box, Droplets, Layers, Share2 } from 'lucide-react';
import { shareAsPicture } from '../utils/shareImage';

export const RockwoolCalculator: React.FC = () => {
  const { t } = useTranslation();
  const componentRef = useRef<HTMLDivElement>(null);
  const [isSharing, setIsSharing] = useState(false);
  // Inputs
  const [length, setLength] = useState<number>(1000);
  const [width, setWidth] = useState<number>(1000);
  const [thickness, setThickness] = useState<number>(50);
  const [density, setDensity] = useState<number>(100);
  
  // Glue inputs
  const [topGlueGSM, setTopGlueGSM] = useState<number>(270);
  const [bottomGlueGSM, setBottomGlueGSM] = useState<number>(250);

  // Board inputs
  const [boardLength, setBoardLength] = useState<number>(2.2);
  const [boardWidth, setBoardWidth] = useState<number>(1.2);
  const [boardThickness, setBoardThickness] = useState<number>(100);

  // Derived Calculations
  const results = useMemo(() => {
    // Area
    const widthM = width / 1000;
    const thicknessM = thickness / 1000;
    const totalArea = length * widthM; // m2
    
    // Rockwool core
    const volume = totalArea * thicknessM; // m3
    const rockwoolWeight = volume * density; // kg
    
    const getLamellasPerThickness = (t: number): number => {
      // Find closest standard thickness if not exact
      if (t >= 200) return 5;
      if (t >= 150) return 7;
      if (t >= 120) return 9;
      if (t >= 100) return 11;
      if (t >= 80) return 14;
      if (t >= 60) return 19;
      return 22; // 50 or below
    };

    // Board calculations
    const lamellas = getLamellasPerThickness(thickness);
    // required boards = (production length * (10 / lamellas per thickness)) / raw board length
    const numberOfBoards = boardLength > 0 && lamellas > 0 
      ? (length * (10 / lamellas)) / boardLength 
      : 0;

    const boardVolume = boardLength * boardWidth * (boardThickness / 1000); // m3
    
    // PU Glue
    const topGlueKg = totalArea * (topGlueGSM / 1000);
    const bottomGlueKg = totalArea * (bottomGlueGSM / 1000);
    const totalGlueKg = topGlueKg + bottomGlueKg;
    const rockwoolBoardArea = numberOfBoards * boardLength * boardWidth;

    return {
      totalArea,
      volume,
      rockwoolWeight,
      boardVolume,
      numberOfBoards,
      rockwoolBoardArea,
      topGlueKg,
      bottomGlueKg,
      totalGlueKg,
    };
  }, [length, width, thickness, density, topGlueGSM, bottomGlueGSM, boardLength, boardWidth, boardThickness]);

  const handleShare = async () => {
    setIsSharing(true);
    await shareAsPicture(componentRef, `Rockwool-Results-${new Date().getTime()}.png`);
    setIsSharing(false);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
      
      {/* Inputs Column */}
      <div className="lg:col-span-5 space-y-6">
        
        {/* Dimensions */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 sm:p-6">
          <div className="flex items-center gap-2 mb-6 pb-4 border-b border-slate-100">
            <Ruler className="w-5 h-5 text-brand-600" />
            <h2 className="font-semibold text-slate-800">{t(`Panel Dimensions / أبعاد اللوح`)}</h2>
          </div>
          
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">{t(`Production Length / طول الإنتاج`)}</label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  value={length || ''}
                  onChange={(e) => setLength(parseFloat(e.target.value) || 0)}
                  className="block w-full pl-4 pr-12 py-3 text-lg border rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-transparent outline-none border-slate-300 font-mono font-bold"
                  placeholder="e.g., 1000"
                />
                <span className="absolute right-4 top-4 text-xs font-bold text-slate-400">m</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">{t(`Width / العرض`)}</label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    value={width || ''}
                    onChange={(e) => setWidth(parseFloat(e.target.value) || 0)}
                    className="w-full p-2.5 pl-3 pr-8 border border-slate-200 rounded-lg font-mono text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-slate-400">mm</span>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">{t(`Thickness / السماكة`)}</label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    value={thickness || ''}
                    onChange={(e) => setThickness(parseFloat(e.target.value) || 0)}
                    className="w-full p-2.5 pl-3 pr-8 border border-slate-200 rounded-lg font-mono text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-slate-400">mm</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Rockwool Specs */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 sm:p-6">
          <div className="flex items-center gap-2 mb-6 pb-4 border-b border-slate-100">
            <Box className="w-5 h-5 text-amber-600" />
            <h2 className="font-semibold text-slate-800">{t(`Rockwool Core / حشوة الصوف الصخري`)}</h2>
          </div>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">{t(`Density / الكثافة`)}</label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  value={density || ''}
                  onChange={(e) => setDensity(parseFloat(e.target.value) || 0)}
                  className="w-full p-2.5 pl-3 pr-16 border border-slate-200 rounded-lg font-mono text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                />
                <span className="absolute right-3 top-2.5 text-xs text-slate-400">kg/m³</span>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">{t(`Raw Board Dimensions / أبعاد الصوف الخام`)}</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[10px] sm:text-xs font-bold text-slate-400 uppercase mb-1.5">{t(`Length / الطول`)}</label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      value={boardLength || ''}
                      onChange={(e) => setBoardLength(parseFloat(e.target.value) || 0)}
                      className="w-full p-2 pl-2 pr-6 border border-slate-200 rounded-lg font-mono text-xs focus:ring-2 focus:ring-amber-500 outline-none"
                    />
                    <span className="absolute right-2 top-2 text-[10px] text-slate-400">m</span>
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] sm:text-xs font-bold text-slate-400 uppercase mb-1.5">{t(`Width / العرض`)}</label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      value={boardWidth || ''}
                      onChange={(e) => setBoardWidth(parseFloat(e.target.value) || 0)}
                      className="w-full p-2 pl-2 pr-6 border border-slate-200 rounded-lg font-mono text-xs focus:ring-2 focus:ring-amber-500 outline-none"
                    />
                    <span className="absolute right-2 top-2 text-[10px] text-slate-400">m</span>
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] sm:text-xs font-bold text-slate-400 uppercase mb-1.5">{t(`Thick / السمك`)}</label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      value={boardThickness || ''}
                      onChange={(e) => setBoardThickness(parseFloat(e.target.value) || 0)}
                      className="w-full p-2 pl-2 pr-8 border border-slate-200 rounded-lg font-mono text-xs focus:ring-2 focus:ring-amber-500 outline-none"
                    />
                    <span className="absolute right-2 top-2 text-[10px] text-slate-400">mm</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* PU Glue Specs */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 sm:p-6">
          <div className="flex items-center gap-2 mb-6 pb-4 border-b border-slate-100">
            <Droplets className="w-5 h-5 text-teal-600" />
            <h2 className="font-semibold text-slate-800">{t(`PU Adhesive / غراء البولي يوريثان`)}</h2>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">{t(`Upper / العلوي`)}</label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  value={topGlueGSM || ''}
                  onChange={(e) => setTopGlueGSM(parseFloat(e.target.value) || 0)}
                  className="w-full p-2.5 pl-3 pr-12 border border-slate-200 rounded-lg font-mono text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                />
                <span className="absolute right-3 top-2.5 text-xs text-slate-400">g/m²</span>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">{t(`Lower / السفلي`)}</label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  value={bottomGlueGSM || ''}
                  onChange={(e) => setBottomGlueGSM(parseFloat(e.target.value) || 0)}
                  className="w-full p-2.5 pl-3 pr-12 border border-slate-200 rounded-lg font-mono text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                />
                <span className="absolute right-3 top-2.5 text-xs text-slate-400">g/m²</span>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* Results Column */}
      <div className="lg:col-span-7 space-y-6" ref={componentRef}>
        
        {/* Header with Share Button */}
        <div className="flex justify-end mb-[-12px]">
           <button 
              onClick={handleShare}
              disabled={isSharing}
              className="text-xs font-bold text-amber-700 hover:text-amber-800 hover:bg-amber-100 px-3 py-2 rounded-lg transition-colors flex items-center gap-2 bg-amber-50 shadow-sm border border-amber-200/50 disabled:opacity-50 relative z-20"
              title={t(`Share as Picture / مشاركة كصورة`)}
           >
              <Share2 className="w-4 h-4" />
              <span className="hidden sm:inline">{isSharing ? '...' : t('Share')}</span>
           </button>
        </div>

        {/* Total Boards Needed */}
        <div className="bg-gradient-to-br from-amber-600 to-amber-800 rounded-xl shadow-xl text-white overflow-hidden p-6 sm:p-8 flex flex-col items-center justify-center min-h-[200px] relative">
           <div className="absolute top-0 left-0 p-32 rounded-full blur-[120px] opacity-20 bg-white pointer-events-none"></div>
           <p className="text-amber-200 font-medium uppercase tracking-widest text-sm mb-2 relative z-10">{t(`Required Boards / الألواح المطلوبة`)}</p>
           <h1 className="text-6xl font-black mb-2 relative z-10 flex items-baseline gap-2">
             {Math.ceil(results.numberOfBoards).toLocaleString()}
             <span className="text-2xl font-medium text-amber-200 uppercase tracking-widest">{t(`Boards / لوح`)}</span>
           </h1>
           <p className="text-amber-100/90 text-sm relative z-10 text-center font-medium mt-2">
             ~ {results.numberOfBoards.toLocaleString(undefined, { maximumFractionDigits: 1 })} exact / بالحساب الدقيق
             <span className="mx-2">•</span>
             Rockwool Area / مساحة الصوف: {results.rockwoolBoardArea.toLocaleString(undefined, { maximumFractionDigits: 1 })} m²
           </p>
        </div>

        {/* Breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Glue Top */}
          <div className="bg-white rounded-xl shadow-sm border-l-4 border-teal-500 p-4 sm:p-6">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className="font-bold text-slate-800">{t(`Upper Adhesive / الغراء العلوي`)}</h3>
                <p className="text-xs text-slate-500">Coverage: {topGlueGSM} g/m²</p>
              </div>
              <div className="bg-teal-50 p-2 rounded-lg text-teal-600">
                <Droplets className="w-5 h-5" />
              </div>
            </div>
            <div className="space-y-3">
              <div className="flex justify-between items-baseline border-b border-slate-50 pb-2">
                <span className="text-sm text-slate-500">Required Quantity</span>
                <span className="text-xl font-bold text-slate-900">
                  {results.topGlueKg.toLocaleString(undefined, { maximumFractionDigits: 1 })} 
                  <span className="text-xs font-normal text-slate-400 ml-1">kg</span>
                </span>
              </div>
            </div>
          </div>

          {/* Glue Bottom */}
          <div className="bg-white rounded-xl shadow-sm border-l-4 border-teal-500 p-4 sm:p-6">
             <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className="font-bold text-slate-800">{t(`Lower Adhesive / الغراء السفلي`)}</h3>
                <p className="text-xs text-slate-500">Coverage: {bottomGlueGSM} g/m²</p>
              </div>
              <div className="bg-teal-50 p-2 rounded-lg text-teal-600">
                <Droplets className="w-5 h-5" />
              </div>
            </div>
            <div className="space-y-3">
              <div className="flex justify-between items-baseline border-b border-slate-50 pb-2">
                <span className="text-sm text-slate-500">Required Quantity</span>
                <span className="text-xl font-bold text-slate-900">
                  {results.bottomGlueKg.toLocaleString(undefined, { maximumFractionDigits: 1 })} 
                  <span className="text-xs font-normal text-slate-400 ml-1">kg</span>
                </span>
              </div>
            </div>
          </div>
          
        </div>

        {/* Total Glue Result */}
        <div className="bg-slate-900 rounded-xl shadow-sm p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
             <div className="w-12 h-12 bg-slate-800 rounded-xl flex items-center justify-center text-slate-300">
                <Layers className="w-6 h-6" />
             </div>
             <div>
               <h3 className="text-white font-bold text-lg">Total PU Adhesive</h3>
               <p className="text-slate-400 text-sm">إجمالي الغراء المطلوب</p>
             </div>
          </div>
          <div className="text-right">
             <div className="text-3xl font-bold text-white">
                {results.totalGlueKg.toLocaleString(undefined, { maximumFractionDigits: 1 })}<span className="text-lg text-slate-500 ml-1">kg</span>
             </div>
          </div>
        </div>

      </div>
    </div>
  );
};