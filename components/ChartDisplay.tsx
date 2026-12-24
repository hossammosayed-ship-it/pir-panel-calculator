import { useTranslation } from '../hooks/useTranslation';

import React, { useMemo } from 'react';
import { CalculationResult, Formulation } from '../types';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { PieChart as PieIcon, AlertCircle } from 'lucide-react';

interface ChartDisplayProps {
  result: CalculationResult;
  formulation: Formulation;
  hasCalculated: boolean;
}

export const ChartDisplay: React.FC<ChartDisplayProps> = ({ result, formulation, hasCalculated }) => {
  const { t } = useTranslation();
  
  const chartData = useMemo(() => {
    return formulation.components.map(comp => ({
      name: comp.name,
      value: result.componentWeights[comp.id],
      color: comp.color
    })).filter(item => item.value > 0);
  }, [result, formulation]);

  if (!hasCalculated) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[500px] text-slate-400">
        <div className="bg-slate-100 p-4 rounded-full mb-4">
          <PieIcon className="w-12 h-12 text-slate-300" />
        </div>
        <h3 className="text-xl font-semibold text-slate-600 mb-2">{t(`No Data to Visualize / لا توجد بيانات`)}</h3>
        <p className="max-w-md text-center text-slate-500">
          Please enter your panel specifications and calculate the results in the Calculator tab first. <br/>
          الرجاء إدخال المواصفات وحساب النتائج أولاً
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8 h-full min-h-[600px] flex flex-col">
      <div className="flex items-center gap-3 mb-6 md:mb-8 border-b border-slate-100 pb-6">
        <div className="bg-purple-100 p-2.5 rounded-lg">
          <PieIcon className="w-6 h-6 text-purple-600" />
        </div>
        <div>
           <h2 className="text-xl md:text-2xl font-bold text-slate-900">{t(`Formulation Analysis / تحليل الخلطة`)}</h2>
           <p className="text-xs md:text-sm text-slate-500">{t(`Visual breakdown of chemical composition per meter / توزيع المكونات لكل متر`)}</p>
        </div>
      </div>

      <div className="flex-1 flex flex-col md:flex-row items-center justify-center gap-8 md:gap-12">
        {/* Chart */}
        <div className="w-full md:w-1/2 h-[300px] md:h-[400px] relative">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                innerRadius="60%"
                outerRadius="80%"
                paddingAngle={3}
                dataKey="value"
                cornerRadius={6}
                stroke="none"
                isAnimationActive={true}
                animationDuration={800}
                animationEasing="ease-out"
              >
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip 
                formatter={(value: number) => [`${(value * 1000).toFixed(0)} g/m`, 'Mass / الوزن']}
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 25px -5px rgb(0 0 0 / 0.1)', padding: '12px' }}
                itemStyle={{ fontSize: '14px', fontWeight: 600, color: '#334155' }}
              />
              <Legend 
                verticalAlign="bottom" 
                height={36}
                iconType="circle"
                wrapperStyle={{ paddingTop: '20px', fontSize: '12px' }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Legend/Details */}
        <div className="w-full md:w-1/3 space-y-3 md:space-y-4">
           <h3 className="font-semibold text-slate-700 uppercase tracking-wider text-xs md:text-sm border-b border-slate-100 pb-2 mb-4">{t(`Composition Details / تفاصيل المكونات`)}</h3>
           {chartData.map((item, idx) => {
             const percentage = (item.value / result.totalWeight) * 100;
             return (
               <div key={idx} className="flex items-center justify-between p-2 md:p-3 rounded-lg bg-slate-50 hover:bg-slate-100 transition-colors">
                  <div className="flex items-center gap-2 md:gap-3">
                    <span className="w-3 h-3 md:w-4 md:h-4 rounded-full ring-2 ring-white shadow-sm" style={{ backgroundColor: item.color }}></span>
                    <span className="font-medium text-sm md:text-base text-slate-700">{item.name}</span>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-sm md:text-base text-slate-900">{(item.value * 1000).toFixed(0)} g</div>
                    <div className="text-[10px] md:text-xs text-slate-500 font-mono">{percentage.toFixed(2)}%</div>
                  </div>
               </div>
             )
           })}
           
           <div className="mt-6 md:mt-8 pt-4 md:pt-6 border-t border-slate-100">
              <div className="flex justify-between items-center text-sm">
                <span className="text-slate-500 font-medium">{t(`Total Mass / الوزن الكلي`)}</span>
                <span className="font-bold text-slate-900 text-base md:text-lg">{(result.totalWeight * 1000).toFixed(0)} <span className="text-xs md:text-sm font-normal text-slate-500">g/m</span></span>
              </div>
           </div>
        </div>
      </div>
    </div>
  );
};