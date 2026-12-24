import { useTranslation } from './hooks/useTranslation';

import React, { useState, useMemo, useRef } from 'react';
import { Header } from './components/Header';
import { InputSection } from './components/InputSection';
import { RecipeCard } from './components/RecipeCard';
import { ResultsDisplay } from './components/ResultsDisplay';
import { ChartDisplay } from './components/ChartDisplay';
import { ReverseCalculator } from './components/ReverseCalculator';
import { MetalCalculator } from './components/MetalCalculator';
import { PrimerCalculator } from './components/PrimerCalculator';
import { RockwoolCalculator } from './components/RockwoolCalculator';
import { CuttingOptimizer } from './components/CuttingOptimizer';
import { DoubleBelt } from './components/DoubleBelt';
import { 
  Formulation, 
  PanelDimensions, 
  CalculationResult, 
  CalculationMode
} from './types';
import { DEFAULT_FORMULATION, DEFAULT_DENSITY } from './constants';
import { performFullCalculation } from './utils/calculations';
import { Calculator, ArrowRight, LayoutGrid, PieChart, RotateCcw, ArrowLeftRight, Layers, PaintBucket, LifeBuoy, Box, Scissors, Thermometer } from 'lucide-react';
import { generateExcelReport } from './utils/excelExport';
import { Toaster, toast } from 'sonner';

import { SettingsModal, AppSettings } from './components/SettingsModal';

const App: React.FC = () => {
  const { t } = useTranslation();
  // --- Navigation State ---
  const [activePage, setActivePage] = useState<'calculator' | 'charts' | 'reverse' | 'metal' | 'primer' | 'rockwool' | 'cutting' | 'doublebelt'>('calculator');

  // --- Settings State ---
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = localStorage.getItem('pir_app_settings');
    try {
      return saved ? JSON.parse(saved) : {
        language: 'both',
        features: {
          calculator: true,
          charts: true,
          reverse: true,
          metal: true,
          primer: true,
          rockwool: true,
          cutting: true,
          doublebelt: true,
        }
      };
    } catch (e) {
      console.error("Failed to parse settings", e);
      return {
        language: 'both',
        features: {
          calculator: true,
          charts: true,
          reverse: true,
          metal: true,
          primer: true,
          rockwool: true,
          cutting: true,
          doublebelt: true,
        }
      };
    }
  });

  const handleUpdateSettings = (newSettings: AppSettings) => {
    setSettings(newSettings);
    localStorage.setItem('pir_app_settings', JSON.stringify(newSettings));
    window.dispatchEvent(new Event('settings_updated'));
  };

  // --- Input State (Draft) ---
  const [formulation, setFormulation] = useState<Formulation>(DEFAULT_FORMULATION);
  
  const [dimensions, setDimensions] = useState<PanelDimensions>({
    length: 1.0, 
    width: 1.0,
    thickness: 50, 
    count: 1
  });
  
  const [density, setDensity] = useState<number>(DEFAULT_DENSITY);
  const [totalMeters, setTotalMeters] = useState<number>(0);
  const [hasCalculated, setHasCalculated] = useState(false);

  // --- Recipe Management State ---
  const [savedRecipes, setSavedRecipes] = useState<Formulation[]>(() => {
    const saved = localStorage.getItem('pir_saved_recipes');
    try {
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error("Failed to parse saved recipes", e);
      return [];
    }
  });

  // Recipes live on this device only: the app has no backend and no account.

  // --- Calculation State (Committed) ---
  const [calculatedState, setCalculatedState] = useState({
    formulation: DEFAULT_FORMULATION,
    dimensions: { length: 1.0, width: 1.0, thickness: 50, count: 1 },
    density: DEFAULT_DENSITY,
    totalMeters: 0
  });

  // --- Derived Calculations ---
  const calculationResult: CalculationResult = useMemo(() => {
    return performFullCalculation(
      calculatedState.dimensions,
      calculatedState.density,
      calculatedState.formulation
    );
  }, [calculatedState]);

  // --- Handlers ---
  const handleCalculate = () => {
    setCalculatedState({
      formulation: { ...formulation },
      dimensions: { ...dimensions },
      density,
      totalMeters
    });
    setHasCalculated(true);
    if (activePage === 'calculator' && window.innerWidth < 1024) {
      // Small delay to ensure render
      setTimeout(() => {
        const resultsEl = document.getElementById('results-section');
        resultsEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  };

  const handleNewCalculation = () => {
    setHasCalculated(false);
    setTotalMeters(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdateComponentParts = (id: string, newParts: number) => {
    setFormulation(prev => ({
      ...prev,
      components: prev.components.map(c => 
        c.id === id ? { ...c, parts: newParts } : c
      )
    }));
  };

  const handleUpdateLineSpeed = (value: number) => {
    setFormulation(prev => ({ ...prev, lineSpeed: value }));
  };

  const handleUpdateTimes = (values: { gelTime?: number | null; contactTime?: number | null }) => {
    setFormulation(prev => ({ ...prev, ...values }));
  };

  const handleSaveRecipe = (name: string, supplier: string) => {
    const newRecipe: Formulation = { ...formulation, name, supplier };
    const updatedList = [...savedRecipes.filter(r => r.name !== name), newRecipe];
    setSavedRecipes(updatedList);
    setFormulation(newRecipe);
    localStorage.setItem('pir_saved_recipes', JSON.stringify(updatedList));
    toast.success(`Recipe "${name}" saved on this device`);
  };

  const handleDeleteRecipe = (name: string) => {
    const updatedList = savedRecipes.filter(r => r.name !== name);
    setSavedRecipes(updatedList);
    localStorage.setItem('pir_saved_recipes', JSON.stringify(updatedList));
    toast.success(`Recipe "${name}" deleted`);
  };

  const handleLoadRecipe = (recipe: Formulation) => {
    setFormulation(recipe);
    toast.success(`Recipe "${recipe.name}" loaded`);
  };

  const handleExportReport = () => {
    if (hasCalculated) {
      generateExcelReport(
        calculationResult, 
        calculatedState.formulation, 
        {...calculatedState.dimensions, length: 1.0, count: 1}, 
        calculatedState.totalMeters
      );
    }
  };

  const navRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);

  const onMouseDown = (e: React.MouseEvent) => {
    if (!navRef.current) return;
    setIsDragging(true);
    setStartX(e.pageX - navRef.current.offsetLeft);
    setScrollLeft(navRef.current.scrollLeft);
  };

  const onMouseLeave = () => {
    setIsDragging(false);
  };

  const onMouseUp = () => {
    setIsDragging(false);
  };

  const onMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !navRef.current) return;
    e.preventDefault();
    const x = e.pageX - navRef.current.offsetLeft;
    const scroll = (x - startX) * 2; // scroll speed multiplier
    navRef.current.scrollLeft = scrollLeft - scroll;
  };

  const navItems = [
    { id: 'calculator', icon: LayoutGrid, label: 'Calculator', labelAr: 'الحاسبة', visible: settings.features.calculator },
    { id: 'charts', icon: PieChart, label: 'Charts', labelAr: 'الرسوم', visible: settings.features.charts },
    { id: 'reverse', icon: ArrowLeftRight, label: 'Reverse', labelAr: 'عكسي', visible: settings.features.reverse },
    { id: 'metal', icon: Layers, label: 'Metal', labelAr: 'المعادن', visible: settings.features.metal },
    { id: 'primer', icon: PaintBucket, label: 'Primer', labelAr: 'برايمر', visible: settings.features.primer },
    { id: 'rockwool', icon: Box, label: 'Rockwool', labelAr: 'الصوف الصخري', visible: settings.features.rockwool },
    { id: 'cutting', icon: Scissors, label: 'Cutting', labelAr: 'القص', visible: settings.features.cutting },
    { id: 'doublebelt', icon: Thermometer, label: 'Double Belt', labelAr: 'الدبل بيلت', visible: settings.features.doublebelt },
  ].filter(item => item.visible);

  return (
    <div className="min-h-screen flex flex-col font-sans bg-slate-50/50">
      <Toaster position="bottom-center" richColors />
      <Header 
        onExport={handleExportReport} 
        isExportEnabled={hasCalculated && activePage === 'calculator'} 
        onOpenSettings={() => setIsSettingsOpen(true)}
        settings={settings}
      />
      
      <SettingsModal 
        isOpen={isSettingsOpen} 
        onClose={() => setIsSettingsOpen(false)} 
        settings={settings} 
        onUpdateSettings={handleUpdateSettings} 
      />
      
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8">
        
        {/* Mobile-Friendly Scrollable Navigation */}
        <div 
          ref={navRef}
          onMouseDown={onMouseDown}
          onMouseLeave={onMouseLeave}
          onMouseUp={onMouseUp}
          onMouseMove={onMouseMove}
          className={`mb-6 -mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto scrollbar-hide flex transition-all ${isDragging ? 'cursor-grabbing select-none' : 'cursor-grab'}`}
        >
          <div className="bg-white p-1 rounded-xl shadow-sm border border-slate-200 inline-flex min-w-max">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActivePage(item.id as any)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                  activePage === item.id 
                    ? item.color === 'red' 
                      ? 'bg-red-50 text-red-700 shadow-sm ring-1 ring-red-200'
                      : 'bg-brand-50 text-brand-700 shadow-sm ring-1 ring-brand-200' 
                    : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                }`}
              >
                <item.icon className="w-4 h-4" />
                <div className="flex flex-col items-start leading-none">
                  {settings.language !== 'arabic' && <span>{item.label}</span>}
                  {settings.language !== 'english' && <span className={settings.language === 'both' ? 'text-[9px] opacity-60 font-normal' : ''}>{item.labelAr}</span>}
                </div>
              </button>
            ))}
          </div>
        </div>

        {activePage === 'calculator' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
            <div className="lg:col-span-4 space-y-6">
              <InputSection 
                dimensions={dimensions}
                setDimensions={setDimensions}
                density={density}
                setDensity={setDensity}
                totalMeters={totalMeters}
                setTotalMeters={setTotalMeters}
              />
              <RecipeCard 
                formulation={formulation}
                onUpdateComponent={handleUpdateComponentParts}
                savedRecipes={savedRecipes}
                onSaveRecipe={handleSaveRecipe}
                onLoadRecipe={handleLoadRecipe}
                onDeleteRecipe={handleDeleteRecipe}
                onUpdateTimes={handleUpdateTimes}
                currentThickness={dimensions.thickness}
              />
              <div className="flex flex-col gap-3">
                <button 
                  onClick={handleCalculate}
                  className="w-full py-4 bg-brand-600 hover:bg-brand-700 text-white rounded-xl shadow-lg shadow-brand-200 flex items-center justify-center gap-3 font-bold text-lg transition-all active:scale-[0.98] group"
                >
                  <Calculator className="w-6 h-6 group-hover:rotate-12 transition-transform" />
                  <div className="flex flex-col items-start leading-tight">
                    <span>{hasCalculated ? t('Update Results / تحديث النتائج') : t('Calculate Results / احسب النتائج')}</span>
                  </div>
                </button>
                {hasCalculated && (
                  <button 
                    onClick={handleNewCalculation}
                    className="w-full py-3 bg-white border border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-800 rounded-xl flex items-center justify-center gap-2 font-semibold transition-all active:scale-[0.98]"
                  >
                    <RotateCcw className="w-4 h-4" />{t(`Reset Calculation / حساب جديد`)}</button>
                )}
              </div>
            </div>
            <div className="lg:col-span-8 flex flex-col" id="results-section">
              {hasCalculated ? (
                <ResultsDisplay 
                  result={calculationResult}
                  formulation={calculatedState.formulation}
                  mode={CalculationMode.ByDimensions}
                  dimensions={{...calculatedState.dimensions, length: 1.0, count: 1}}
                  totalMeters={calculatedState.totalMeters}
                  onNewCalculation={handleNewCalculation}
                  onUpdateLineSpeed={handleUpdateLineSpeed}
                />
              ) : (
                <div className="flex-1 w-full min-h-[400px] flex flex-col items-center justify-center bg-white rounded-xl border-2 border-dashed border-slate-200 text-slate-400 p-8 text-center">
                  <div className="bg-slate-50 p-4 rounded-full mb-4">
                    <ArrowRight className="w-8 h-8 text-slate-300" />
                  </div>
                  <h3 className="text-lg font-semibold text-slate-600 mb-2">{t(`Ready to Calculate / جاهز للحساب`)}</h3>
                  <p className="max-w-xs text-sm">
                    Configure your panel dimensions and chemical recipe on the left, then press the <span className="font-bold text-brand-600">Calculate Results</span> button.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Other pages with similar spacing and animations */}
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
          {activePage === 'charts' && (
            <ChartDisplay 
                result={calculationResult}
                formulation={calculatedState.formulation}
                hasCalculated={hasCalculated}
            />
          )}

          {activePage === 'reverse' && (
            <ReverseCalculator 
              formulation={formulation} 
              onLoadRecipe={handleLoadRecipe}
              savedRecipes={savedRecipes}
              onUpdateComponent={handleUpdateComponentParts}
            />
          )}

          {activePage === 'metal' && (
            <MetalCalculator />
          )}

          {activePage === 'primer' && (
            <PrimerCalculator />
          )}

          {activePage === 'rockwool' && (
            <RockwoolCalculator />
          )}

          {activePage === 'cutting' && (
            <CuttingOptimizer />
          )}

          {activePage === 'doublebelt' && (
            <DoubleBelt />
          )}

        </div>

      </main>

      <footer className="bg-white border-t border-slate-200 py-6 mt-8">
        <div className="max-w-7xl mx-auto px-4 text-center text-xs text-slate-400">
          <p>&copy; 2024 PIR Master Calc.</p>
        </div>
      </footer>
    </div>
  );
};

export default App;