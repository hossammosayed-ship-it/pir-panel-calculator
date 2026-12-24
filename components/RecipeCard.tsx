import { useTranslation } from '../hooks/useTranslation';

import React, { useState } from 'react';
import { Formulation, ComponentType } from '../types';
import { Settings2, Save, FolderOpen, Trash2, X, Check, Lightbulb, Clock } from 'lucide-react';
import { NumericField } from './NumericField';
import { EXAMPLE_PRESETS } from '../constants';

interface RecipeCardProps {
  formulation: Formulation;
  onUpdateComponent: (id: string, parts: number) => void;
  savedRecipes: Formulation[];
  onSaveRecipe: (name: string, supplier: string) => void;
  onLoadRecipe: (f: Formulation) => void;
  onDeleteRecipe: (name: string) => void;
  onUpdateTimes: (values: { gelTime?: number | null; contactTime?: number | null }) => void;
  currentThickness?: number;
}

export const RecipeCard: React.FC<RecipeCardProps> = ({ 
  formulation, 
  onUpdateComponent,
  savedRecipes,
  onSaveRecipe,
  onLoadRecipe,
  onDeleteRecipe,
  onUpdateTimes,
  currentThickness
}) => {
  const { t } = useTranslation();
  const [isSaving, setIsSaving] = useState(false);
  const [newRecipeName, setNewRecipeName] = useState('');
  const [newSupplierName, setNewSupplierName] = useState('');

  const handleStartSave = () => {
    setNewRecipeName(formulation.name);
    setNewSupplierName(formulation.supplier || '');
    setIsSaving(true);
  };

  const handleConfirmSave = () => {
    if (newRecipeName.trim()) {
      onSaveRecipe(newRecipeName, newSupplierName.trim());
      setIsSaving(false);
    }
  };

  const handleLoadSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const recipeName = e.target.value;
    
    const preset = EXAMPLE_PRESETS.find(r => r.name === recipeName);

    if (preset) {
      onLoadRecipe(preset);
      return;
    }

    // Check Saved Recipes
    const recipe = savedRecipes.find(r => r.name === recipeName);
    if (recipe) {
      onLoadRecipe(recipe);
    }
  };

  const getComponentMax = (type: ComponentType) => {
    switch (type) {
      case ComponentType.Isocyanate: return 300;
      case ComponentType.Polyol: return 150;
      case ComponentType.Additive: return 50;
      default: return 20; // Catalyst, Pentane, etc.
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
      {/* Header Section with Controls */}
      <div className="p-4 border-b border-slate-100 bg-slate-50 flex flex-col gap-3">
        
        {/* Top Row: Title and Main Action */}
        <div className="flex justify-between items-start">
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <Settings2 className="w-5 h-5 text-brand-600" />
              <h2 className="font-semibold text-slate-800 break-words line-clamp-2 max-w-[180px]" title={formulation.name}>
                {formulation.name}
              </h2>
            </div>
            {formulation.supplier && (
              <span className="text-xs text-brand-500 font-medium ml-7 opacity-80">
                Supply: {formulation.supplier}
              </span>
            )}
          </div>
          
          {!isSaving && (
            <button 
              onClick={handleStartSave}
              className="text-xs font-medium flex items-center gap-1 text-brand-600 hover:text-brand-700 bg-brand-50 hover:bg-brand-100 px-2 py-1 rounded-md transition-colors whitespace-nowrap flex-shrink-0"
            >
              <Save className="w-3.5 h-3.5" />{t(`Save / حفظ`)}</button>
          )}
        </div>

        {/* Save Interface */}
        {isSaving && (
          <div className="flex flex-col gap-2 animate-in fade-in slide-in-from-top-2">
            <input 
              type="text" 
              value={newRecipeName}
              onChange={(e) => setNewRecipeName(e.target.value)}
              className="w-full text-sm border border-slate-300 rounded-md px-2 py-1.5 focus:ring-1 focus:ring-brand-500 focus:border-brand-500 outline-none"
              placeholder={t(`Recipe Name / اسم الخلطة`)}
              autoFocus
            />
            <input 
              type="text" 
              value={newSupplierName}
              onChange={(e) => setNewSupplierName(e.target.value)}
              className="w-full text-sm border border-slate-300 rounded-md px-2 py-1.5 focus:ring-1 focus:ring-brand-500 focus:border-brand-500 outline-none"
              placeholder={t(`Supplier Name / المورد (اختياري)`)}
            />
            <div className="flex justify-end items-center gap-2 mt-1">
              <button 
                onClick={handleConfirmSave}
                className="p-1.5 px-3 bg-green-500 hover:bg-green-600 text-white rounded-md flex items-center justify-center shadow-sm"
              >
                <Check className="w-4 h-4 mr-1" /> Save
              </button>
              <button 
                onClick={() => setIsSaving(false)}
                className="p-1.5 px-3 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-md flex items-center justify-center shadow-sm"
              >
                <X className="w-4 h-4 mr-1" /> Cancel
              </button>
            </div>
          </div>
        )}

        {/* Load Interface (Always Visible if not saving) */}
        {!isSaving && (
          <div className="flex items-center gap-2 mt-1 pt-3 border-t border-slate-200/60">
             <FolderOpen className="w-4 h-4 text-slate-400" />
             <div className="relative flex-1 group">
               <select 
                 className="w-full appearance-none bg-white border border-slate-200 text-xs text-slate-600 rounded px-2 py-1.5 pr-6 focus:outline-none focus:border-brand-400 cursor-pointer"
                 value=""
                 onChange={handleLoadSelect}
               >
                 <option value="" disabled>{t(`Load recipe... / تحميل خلطة`)}</option>
                 <optgroup label={t("Built-in examples / أمثلة جاهزة")}>
                    {EXAMPLE_PRESETS.map(p => (
                      <option key={p.name} value={p.name}>{p.name}</option>
                    ))}
                 </optgroup>
                 {savedRecipes.length > 0 && (
                   <optgroup label={t("My Recipes / وصفاتي")}>
                     {savedRecipes.map(r => (
                       <option key={r.name} value={r.name}>
                         {r.name} {r.supplier ? `(${r.supplier})` : ''}
                       </option>
                     ))}
                   </optgroup>
                 )}
               </select>
             </div>
             {savedRecipes.some(r => r.name === formulation.name) && (
               <button 
                 onClick={() => onDeleteRecipe(formulation.name)}
                 title={t(`Delete current saved recipe / حذف الخلطة الحالية`)}
                 className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors"
               >
                 <Trash2 className="w-3.5 h-3.5" />
               </button>
             )}
          </div>
        )}

      </div>
      
      {/* Ingredients List */}
      <div className="p-5">
        <div className="space-y-4">
          {formulation.components.map((comp) => (
            <div key={comp.id} className="group">
              <div className="flex justify-between items-center mb-1">
                <label className="text-sm font-medium text-slate-700 flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: comp.color }}></span>
                  {comp.name}
                </label>
                <span className="text-xs font-mono text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                  {Number.isNaN(comp.parts) ? '0.0' : comp.parts.toFixed(1)} pts
                </span>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min="0"
                  max={getComponentMax(comp.type)}
                  step="0.1"
                  value={Number.isNaN(comp.parts) ? '' : comp.parts}
                  onChange={(e) => onUpdateComponent(comp.id, parseFloat(e.target.value))}
                  className="flex-1 h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-brand-600"
                />
                <input
                  type="number"
                  value={Number.isNaN(comp.parts) ? '' : comp.parts}
                  onChange={(e) => onUpdateComponent(comp.id, parseFloat(e.target.value))}
                  onWheel={(e) => e.currentTarget.blur()}
                  className="w-20 text-sm border border-slate-200 rounded px-2 py-1 focus:ring-2 focus:ring-brand-500 focus:border-transparent outline-none text-right"
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1 line-clamp-1 group-hover:line-clamp-none transition-all">
                {comp.description}
              </p>
            </div>
          ))}
        </div>

        {/* Times he records with this recipe */}
        <div className="mt-5 pt-4 border-t border-slate-100">
          <div className="flex items-center gap-2 mb-3">
            <Clock className="w-4 h-4 text-brand-600" />
            <h3 className="text-xs font-bold text-slate-600 uppercase tracking-wider">{t(`Times / الأوقات`)}</h3>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">
                {t(`Gel time / جيل تايم`)}
              </label>
              <div className="relative">
                <NumericField
                  value={formulation.gelTime ?? null}
                  onValueChange={(value) => onUpdateTimes({ gelTime: value })}
                  allowNegative={false}
                  placeholder="—"
                  className="block w-full pl-2 pr-8 py-1.5 border border-slate-200 rounded-md focus:ring-2 focus:ring-brand-500 font-mono text-sm text-center"
                />
                <span className="absolute right-2 top-2 text-[10px] text-slate-400 bg-slate-50 px-1 rounded">s</span>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">
                {t(`Contact time / كونتاكت تايم`)}
              </label>
              <div className="relative">
                <NumericField
                  value={formulation.contactTime ?? null}
                  onValueChange={(value) => onUpdateTimes({ contactTime: value })}
                  allowNegative={false}
                  placeholder="—"
                  className="block w-full pl-2 pr-8 py-1.5 border border-slate-200 rounded-md focus:ring-2 focus:ring-brand-500 font-mono text-sm text-center"
                />
                <span className="absolute right-2 top-2 text-[10px] text-slate-400 bg-slate-50 px-1 rounded">s</span>
              </div>
            </div>
          </div>

          <p className="text-[10px] text-slate-400 mt-2 leading-relaxed">
            {t(
              'Recorded with the recipe and saved with it. The calculation does not use them. / بتتحفظ مع الخلطة، ومش داخلة في الحساب.'
            )}
          </p>
        </div>
      </div>
    </div>
  );
};