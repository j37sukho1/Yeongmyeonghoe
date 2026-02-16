
import React, { useEffect, useState, useMemo, useCallback } from 'react';
import Header from './Header';
import { Transaction, DuesData, Vote } from '../types';
import { fetchSheetData, convertToDirectLink } from '../utils/sheetApi';
import { TrendingUp, TrendingDown, CreditCard, X, ExternalLink, Vote as VoteIcon, CheckCircle2, AlertCircle, PieChart as PieChartIcon, BarChart3, List, User, DollarSign, Wallet } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LabelList, Cell, ReferenceLine } from 'recharts';

interface DuesPageProps {
  onBack: () => void;
}

type TabType = 'STATISTICS' | 'MEMBERS' | 'HISTORY';

const DuesPage: React.FC<DuesPageProps> = ({ onBack }) => {
  const [activeTab, setActiveTab] = useState<TabType>('STATISTICS');
  const [availableYears, setAvailableYears] = useState<string[]>([]);
  const [selectedYear, setSelectedYear] = useState<string>('');
  const [allYearData, setAllYearData] = useState<DuesData[]>([]);
  const [loading, setLoading] = useState(true);
  const [popupImage, setPopupImage] = useState<string | null>(null);

  // Initial Data Load: Scan for years dynamically
  const loadAllYears = useCallback(async () => {
    setLoading(true);
    try {
      const currentYear = new Date().getFullYear();
      const startYear = 2023; // Start from 2023 as requested (Skip 2022)
      const endYear = currentYear + 2; // Look ahead 2 years
      const yearsToFetch = [];

      for (let y = startYear; y <= endYear; y++) {
        yearsToFetch.push(y.toString());
      }

      // Fetch all potential sheets in parallel
      const results = await Promise.all(
        yearsToFetch.map(async (year) => {
          const sheetName = `결산(${year}년)`;
          const rows = await fetchSheetData(sheetName);
          if (rows.length > 5) { // Minimal validation
            return processYearData(year, rows);
          }
          return null;
        })
      );

      const validData = results.filter((d): d is DuesData => d !== null);
      // Sort by year descending
      validData.sort((a, b) => parseInt(b.year) - parseInt(a.year));

      setAllYearData(validData);
      const years = validData.map(d => d.year);
      setAvailableYears(years);
      
      // If selectedYear is empty (first load), select the most recent year
      // If we are refreshing, try to keep the currently selected year if possible
      if (years.length > 0) {
        setSelectedYear(prev => prev && years.includes(prev) ? prev : years[0]);
      }
    } catch (e) {
      console.error("Failed to load dues data", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllYears();
  }, [loadAllYears]);

  const processYearData = (year: string, rows: string[][]): DuesData => {
    // 1. Prev Balance (A2 -> Row index 1, Col 0)
    // Clean currency string: remove everything except digits and minus sign
    const cleanNumber = (val: string | undefined) => {
      if (!val) return 0;
      return parseInt(val.replace(/[^0-9-]/g, '') || '0');
    };

    const prevBal = cleanNumber(rows[1]?.[0]);

    // 2. Notice (G16 -> Row index 15, Col 6)
    const notice = rows[15]?.[6] || '';

    // 5. Transactions (Cols I-O, Index 8-14)
    // Extract transactions FIRST to use for fallback calculation
    const txList: Transaction[] = [];
    rows.slice(1).forEach((row, idx) => {
       // Skip the Total Row if it exists within the data range
       // Check if this row is the "Total" row based on the 'Type' column (Index 8)
       const typeCol = row[8] || '';
       if (typeCol.includes('총계') || typeCol.includes('합계') || typeCol.includes('소계')) return;

       // I: Type (8), J: Desc (9), K: Date (10), L: Expense (11), M: Income (12), N: Note (13), O: Link (14)
       if (row[8] && row[8] !== '구분') {
          txList.push({
             id: `tx-${year}-${idx}`,
             type: row[8],
             description: row[9],
             date: row[10],
             expense: cleanNumber(row[11]),
             income: cleanNumber(row[12]),
             note: row[13],
             receiptUrl: convertToDirectLink(row[14])
          });
       }
    });

    // 3. Totals (I21:K21 -> Row index 20 usually)
    // Try to read from Row 21 (Index 20) first.
    let totalExp = cleanNumber(rows[20]?.[8]);
    let totalInc = cleanNumber(rows[20]?.[9]);
    let currBal = cleanNumber(rows[20]?.[10]);

    // Robustness: If row 20 is empty or doesn't look like a total, search for "총계" row
    if (totalExp === 0 && totalInc === 0) {
       const totalRow = rows.find(r => (r[8] && (r[8].includes('총계') || r[8].includes('합계'))));
       if (totalRow) {
          totalExp = cleanNumber(totalRow[8] === '총계' ? totalRow[11] : totalRow[8]); // Sometimes structure varies
          // Actually, based on I21, J21, K21 columns (8, 9, 10)
          // Let's assume the columns 8, 9, 10 are fixed for Expense, Income, Balance in the Summary Row
          totalExp = cleanNumber(totalRow[8]);
          totalInc = cleanNumber(totalRow[9]);
          currBal = cleanNumber(totalRow[10]);
       }
    }

    // Fallback: If still 0 (e.g., cell reference failed or sheet empty), calculate from transactions
    if (totalExp === 0 && totalInc === 0 && txList.length > 0) {
       const calcExp = txList.reduce((acc, tx) => acc + tx.expense, 0);
       const calcInc = txList.reduce((acc, tx) => acc + tx.income, 0);
       
       if (calcExp > 0 || calcInc > 0) {
          totalExp = calcExp;
          totalInc = calcInc;
          currBal = prevBal + totalInc - totalExp; // Simple ledger logic
       }
    }

    // 4. Members (Cols C-G, Index 2-6)
    const membersList: any[] = [];
    rows.slice(1).forEach(row => {
      if (row[2] && row[2] !== '이름' && row[2] !== '회원명') { 
        membersList.push({
           name: row[2],
           status: row[3],
           unpaid: cleanNumber(row[4]),
           refund: cleanNumber(row[5]),
           note: row[6]
        });
      }
    });

    // 6. Votes (Cols Q-W, Index 16-22)
    const voteList: Vote[] = [];
    rows.slice(1).forEach((row, idx) => {
       if (row[17] && row[17] !== '안건명') {
          voteList.push({
             id: `vote-${year}-${idx}`,
             topic: row[17],
             options: [row[18], row[19], row[20]].filter(Boolean),
             result: row[21],
             proofUrl: convertToDirectLink(row[22])
          });
       }
    });

    return {
      year,
      prevBalance: prevBal,
      currentBalance: currBal,
      totalIncome: totalInc,
      totalExpense: totalExp,
      notice,
      members: membersList,
      transactions: txList,
      votes: voteList
    };
  };

  const currentData = useMemo(() => 
    allYearData.find(d => d.year === selectedYear), 
  [allYearData, selectedYear]);

  // Chart Data: Total Expense by Year
  const annualExpenseData = useMemo(() => {
    return [...allYearData]
      .sort((a, b) => parseInt(a.year) - parseInt(b.year))
      .map(d => ({
        year: d.year,
        expense: d.totalExpense
      }));
  }, [allYearData]);

  const renderStatistics = () => (
    <div className="space-y-6 animate-fade-in-up">
      {/* 1. Annual Comparison Chart */}
      <div className="bg-white rounded-3xl p-6 md:p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-gray-100">
        <div className="flex items-center gap-3 mb-8">
           <div className="p-3 bg-indigo-50 rounded-2xl">
              <BarChart3 className="text-indigo-600" size={24} />
           </div>
           <div>
              <h3 className="text-xl font-bold text-gray-900">년도별 지출 추이</h3>
              <p className="text-sm text-gray-500">Total Expense Overview</p>
           </div>
        </div>
        
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={annualExpenseData} margin={{ top: 20, right: 0, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis 
                 dataKey="year" 
                 axisLine={false} 
                 tickLine={false} 
                 tick={{fill: '#64748b', fontSize: 12, fontWeight: 500}} 
                 dy={10}
              />
              <YAxis hide />
              <Tooltip 
                cursor={{ fill: '#f8fafc' }}
                contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                formatter={(value: number) => [`₩${value.toLocaleString()}`, '지출']}
                labelStyle={{ color: '#64748b', marginBottom: '0.25rem' }}
              />
              {/* Reference Line for 3,000,000 KRW Budget */}
              <ReferenceLine 
                y={3000000} 
                stroke="#ef4444" 
                strokeDasharray="3 3" 
                strokeWidth={2}
                label={{ 
                  value: '예산(300만)', 
                  position: 'insideTopRight', 
                  fill: '#ef4444', 
                  fontSize: 12,
                  fontWeight: 600,
                  offset: 10
                }} 
              />
              <Bar dataKey="expense" radius={[8, 8, 8, 8]} barSize={40}>
                 {annualExpenseData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.year === selectedYear ? '#4f46e5' : '#cbd5e1'} />
                 ))}
                 <LabelList 
                    dataKey="expense" 
                    position="top" 
                    formatter={(val: number) => `${(val/10000).toLocaleString()}만`} 
                    fontSize={12} 
                    fontWeight={600}
                    fill="#64748b"
                    offset={10}
                 />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 2. Budget vs Expense - Enhanced Visual */}
      <div className="bg-white rounded-3xl p-6 md:p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-gray-100">
        <div className="flex items-center gap-3 mb-8">
           <div className="p-3 bg-violet-50 rounded-2xl">
              <PieChartIcon className="text-violet-600" size={24} />
           </div>
           <div>
              <h3 className="text-xl font-bold text-gray-900">{selectedYear}년 예산 현황</h3>
              <p className="text-sm text-gray-500">Budget vs Actual (기준: 300만원)</p>
           </div>
        </div>

        <div className="flex flex-col gap-8">
           {/* Progress Bar Container */}
           <div className="relative pt-6 pb-2">
              <div className="flex justify-between text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
                 <span>0%</span>
                 <span>50%</span>
                 <span>100% (300만)</span>
              </div>
              <div className="h-6 bg-gray-100 rounded-full overflow-hidden shadow-inner relative">
                  {/* Budget Line Marker */}
                  <div className="absolute top-0 bottom-0 left-full w-0.5 bg-gray-300 z-10 transform -translate-x-full"></div>
                  
                  {/* Fill Bar */}
                  <div 
                    className={`h-full rounded-full transition-all duration-1000 ease-out flex items-center justify-end pr-2 ${
                       (currentData?.totalExpense || 0) > 3000000 
                       ? 'bg-gradient-to-r from-red-400 to-red-600' 
                       : 'bg-gradient-to-r from-blue-400 to-indigo-600'
                    }`}
                    style={{ width: `${Math.min(((currentData?.totalExpense || 0) / 3000000) * 100, 100)}%` }}
                  >
                  </div>
              </div>
           </div>
           
           {/* Stats Grid */}
           <div className="grid grid-cols-3 gap-4">
              <div className="text-center p-4 bg-gray-50 rounded-2xl">
                 <p className="text-xs text-gray-500 mb-1 font-medium">책정 예산</p>
                 <p className="text-lg font-bold text-gray-800">₩300만</p>
              </div>
              <div className="text-center p-4 bg-gray-50 rounded-2xl relative overflow-hidden">
                 <div className={`absolute bottom-0 left-0 h-1 w-full ${
                    (currentData?.totalExpense || 0) > 3000000 ? 'bg-red-500' : 'bg-indigo-500'
                 }`}></div>
                 <p className="text-xs text-gray-500 mb-1 font-medium">실제 지출</p>
                 <p className={`text-lg font-bold ${(currentData?.totalExpense || 0) > 3000000 ? 'text-red-500' : 'text-indigo-600'}`}>
                    ₩{(currentData?.totalExpense || 0).toLocaleString()}
                 </p>
              </div>
              <div className="text-center p-4 bg-gray-50 rounded-2xl">
                 <p className="text-xs text-gray-500 mb-1 font-medium">잔여 예산</p>
                 <p className="text-lg font-bold text-gray-800">
                    ₩{(3000000 - (currentData?.totalExpense || 0)).toLocaleString()}
                 </p>
              </div>
           </div>
        </div>
      </div>

      {/* 3. Voting Results */}
      {currentData && currentData.votes.length > 0 && (
         <div className="bg-white rounded-3xl p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-gray-100">
            <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
               <VoteIcon className="text-emerald-500" size={24} />
               주요 의결 사항
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
               {currentData.votes.map((vote) => (
                  <div key={vote.id} className="bg-emerald-50/50 rounded-2xl p-5 border border-emerald-100 hover:bg-emerald-50 transition-colors">
                     <div className="flex justify-between items-start mb-3">
                        <h4 className="font-bold text-emerald-950 leading-snug">{vote.topic}</h4>
                        {vote.proofUrl && (
                           <button onClick={() => setPopupImage(vote.proofUrl!)} className="text-emerald-600 hover:text-emerald-800 bg-white p-1.5 rounded-full shadow-sm">
                              <ExternalLink size={14} />
                           </button>
                        )}
                     </div>
                     <div className="flex items-center gap-2 text-sm text-emerald-700 font-medium">
                        <CheckCircle2 size={16} />
                        <span>결과: {vote.result}</span>
                     </div>
                  </div>
               ))}
            </div>
         </div>
      )}
    </div>
  );

  const renderMembers = () => (
    <div className="space-y-6 animate-fade-in-up">
      {/* Notice Card - Enhanced */}
      {currentData?.notice && (
        <div className="bg-gradient-to-br from-amber-50 to-orange-50 border-l-4 border-amber-400 p-6 rounded-r-2xl shadow-sm">
           <div className="flex items-start gap-4">
              <div className="bg-amber-100 p-2 rounded-full">
                 <AlertCircle className="text-amber-600" size={20} />
              </div>
              <div>
                 <h4 className="font-bold text-amber-900 mb-2">공지사항</h4>
                 <p className="text-amber-800 text-sm whitespace-pre-wrap leading-relaxed">
                    {currentData.notice}
                 </p>
              </div>
           </div>
        </div>
      )}

      {/* Member List */}
      <div className="bg-white rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-gray-100 overflow-hidden">
         <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
            <h3 className="font-bold text-gray-900 flex items-center gap-2 text-lg">
               <User className="text-gray-500" size={20} />
               회원별 납부 현황
            </h3>
            <span className="text-xs font-bold text-gray-500 bg-white px-3 py-1.5 rounded-full border border-gray-200 shadow-sm">
               총 {currentData?.members.length || 0}명
            </span>
         </div>
         <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
               <thead className="bg-gray-50 text-gray-500 font-semibold border-b border-gray-100 uppercase text-xs tracking-wider">
                  <tr>
                     <th className="px-6 py-4 whitespace-nowrap">이름</th>
                     <th className="px-6 py-4 whitespace-nowrap">상태</th>
                     <th className="px-6 py-4 whitespace-nowrap text-right">미납액</th>
                     <th className="px-6 py-4 whitespace-nowrap text-right">환급액</th>
                     <th className="px-6 py-4 min-w-[200px]">비고</th>
                  </tr>
               </thead>
               <tbody className="divide-y divide-gray-50">
                  {currentData?.members.map((m, idx) => (
                     <tr key={idx} className="hover:bg-gray-50/80 transition-colors">
                        <td className="px-6 py-4 font-bold text-gray-700">{m.name}</td>
                        <td className="px-6 py-4">
                           <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                              m.status === '완납' ? 'bg-emerald-100 text-emerald-700' :
                              m.status === '미납' ? 'bg-rose-100 text-rose-700' :
                              'bg-gray-100 text-gray-700'
                           }`}>
                              {m.status}
                           </span>
                        </td>
                        <td className={`px-6 py-4 text-right font-medium ${m.unpaid > 0 ? 'text-rose-600' : 'text-gray-300'}`}>
                           {m.unpaid > 0 ? `-${m.unpaid.toLocaleString()}` : '-'}
                        </td>
                        <td className="px-6 py-4 text-right font-medium text-blue-500">
                           {m.refund > 0 ? `+${m.refund.toLocaleString()}` : '-'}
                        </td>
                        <td className="px-6 py-4 text-gray-400 text-xs">{m.note}</td>
                     </tr>
                  ))}
               </tbody>
            </table>
         </div>
      </div>
    </div>
  );

  const renderHistory = () => (
    <div className="space-y-8 animate-fade-in-up">
      {/* Summary Cards - Glassmorphism & Gradient */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
         {/* Prev Balance */}
         <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm flex flex-col justify-between h-32 relative overflow-hidden group hover:shadow-md transition-shadow">
            <div className="absolute top-0 right-0 w-24 h-24 bg-gray-50 rounded-full -mr-8 -mt-8 transition-transform group-hover:scale-110"></div>
            <p className="text-sm font-medium text-gray-500 z-10">직전년도 이관</p>
            <div className="z-10">
               <p className="text-2xl font-bold text-gray-800">₩{(currentData?.prevBalance || 0).toLocaleString()}</p>
            </div>
         </div>

         {/* Income */}
         <div className="bg-gradient-to-br from-blue-50 to-indigo-50 p-5 rounded-3xl border border-blue-100 shadow-sm flex flex-col justify-between h-32 relative overflow-hidden group hover:shadow-md transition-shadow">
             <div className="absolute top-0 right-0 p-3 bg-white/50 rounded-bl-2xl backdrop-blur-sm">
                <TrendingUp className="text-blue-500" size={20} />
             </div>
            <p className="text-sm font-medium text-blue-600 z-10">총 수입</p>
            <div className="z-10">
               <p className="text-2xl font-bold text-blue-700">+ {(currentData?.totalIncome || 0).toLocaleString()}</p>
            </div>
         </div>

         {/* Expense */}
         <div className="bg-gradient-to-br from-red-50 to-rose-50 p-5 rounded-3xl border border-red-100 shadow-sm flex flex-col justify-between h-32 relative overflow-hidden group hover:shadow-md transition-shadow">
            <div className="absolute top-0 right-0 p-3 bg-white/50 rounded-bl-2xl backdrop-blur-sm">
                <TrendingDown className="text-rose-500" size={20} />
             </div>
            <p className="text-sm font-medium text-rose-600 z-10">총 지출</p>
            <div className="z-10">
               <p className="text-2xl font-bold text-rose-700">- {(currentData?.totalExpense || 0).toLocaleString()}</p>
            </div>
         </div>

         {/* Current Balance */}
         <div className="bg-gray-900 p-5 rounded-3xl shadow-xl flex flex-col justify-between h-32 relative overflow-hidden text-white">
            <div className="absolute top-0 right-0 w-32 h-32 bg-gray-800 rounded-full -mr-10 -mt-10 opacity-50 blur-xl"></div>
            <div className="flex justify-between items-start z-10">
               <p className="text-sm font-medium text-gray-400">최종 잔액</p>
               <Wallet className="text-emerald-400" size={20} />
            </div>
            <div className="z-10">
               <p className="text-3xl font-bold">₩{(currentData?.currentBalance || 0).toLocaleString()}</p>
            </div>
         </div>
      </div>

      {/* Transaction List */}
      <div className="bg-white rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-gray-100 overflow-hidden">
         <div className="p-6 border-b border-gray-100 bg-gray-50/50 flex items-center gap-3">
            <div className="p-2 bg-white rounded-xl shadow-sm border border-gray-100">
               <List size={20} className="text-gray-600" />
            </div>
            <div>
               <h3 className="font-bold text-gray-900 text-lg">입출금 상세 내역</h3>
               <p className="text-xs text-gray-500">Transaction History</p>
            </div>
         </div>
         <div className="divide-y divide-gray-50">
            {currentData?.transactions.length === 0 ? (
               <div className="p-16 text-center">
                  <div className="bg-gray-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                     <List className="text-gray-300" size={32} />
                  </div>
                  <p className="text-gray-400 font-medium">거래 내역이 없습니다.</p>
               </div>
            ) : (
               currentData?.transactions.map((tx) => (
                  <div key={tx.id} className="p-5 hover:bg-gray-50 transition-colors flex flex-col sm:flex-row gap-4 group">
                     {/* Date & Type Badge */}
                     <div className="flex sm:flex-col items-center sm:items-start gap-2 sm:w-28 flex-shrink-0">
                        <span className="text-xs font-bold text-gray-500 bg-gray-100 px-2.5 py-1 rounded-md">{tx.date}</span>
                        <span className="text-[11px] font-medium text-gray-400 uppercase tracking-wide">{tx.type}</span>
                     </div>
                     
                     {/* Content */}
                     <div className="flex-1 min-w-0">
                        <p className="font-bold text-gray-800 text-base break-keep group-hover:text-indigo-600 transition-colors">
                           {tx.description}
                        </p>
                        <div className="flex items-center gap-3 mt-1.5">
                           {tx.note && <span className="text-xs text-gray-500 flex items-center gap-1"><AlertCircle size={10} /> {tx.note}</span>}
                           {tx.receiptUrl && (
                              <button 
                                 onClick={(e) => { e.stopPropagation(); setPopupImage(tx.receiptUrl!); }}
                                 className="flex items-center gap-1 text-[10px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full hover:bg-indigo-100 transition-colors"
                              >
                                 <ExternalLink size={10} /> 영수증
                              </button>
                           )}
                        </div>
                     </div>

                     {/* Amount */}
                     <div className="text-right sm:w-36 flex-shrink-0 flex items-center justify-end">
                        {tx.income > 0 ? (
                           <span className="font-bold text-emerald-600 text-lg">+ {tx.income.toLocaleString()}</span>
                        ) : (
                           <span className="font-bold text-gray-800 text-lg">- {tx.expense.toLocaleString()}</span>
                        )}
                     </div>
                  </div>
               ))
            )}
         </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f8fafc] pb-12 flex flex-col font-sans">
      {/* 1. Remove Subtitle */}
      <Header 
        title="회비 현황" 
        onBack={onBack} 
        onRefresh={loadAllYears}
        isLoading={loading}
      />

      {/* Modern Tabs & Year Selector */}
      <div className="bg-white border-b border-gray-200 sticky top-[72px] z-30 shadow-sm backdrop-blur-xl bg-white/90">
         <div className="max-w-4xl mx-auto">
            {/* Year Chips */}
            <div className="px-4 py-3 flex gap-2 overflow-x-auto no-scrollbar items-center border-b border-gray-100">
               {loading ? (
                  <div className="h-8 w-24 bg-gray-100 rounded-full animate-pulse"></div>
               ) : availableYears.length === 0 ? (
                  <span className="text-xs text-gray-400 font-medium">데이터 없음</span>
               ) : (
                  availableYears.map(year => (
                     <button
                        key={year}
                        onClick={() => setSelectedYear(year)}
                        className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap border ${
                           selectedYear === year 
                           ? 'bg-gray-900 text-white border-gray-900 shadow-md transform scale-105' 
                           : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50 hover:border-gray-300'
                        }`}
                     >
                        {year}년
                     </button>
                  ))
               )}
            </div>

            {/* Navigation Tabs */}
            <div className="flex px-2">
               {[
                  { id: 'STATISTICS', label: '통계 대시보드', icon: BarChart3 },
                  { id: 'MEMBERS', label: '개인별 납부', icon: User },
                  { id: 'HISTORY', label: '회비 내역', icon: List },
               ].map((tab) => (
                  <button
                     key={tab.id}
                     onClick={() => setActiveTab(tab.id as TabType)}
                     className={`flex-1 py-4 text-sm font-bold flex items-center justify-center gap-2 relative transition-colors ${
                        activeTab === tab.id ? 'text-indigo-600' : 'text-gray-400 hover:text-gray-600'
                     }`}
                  >
                     <tab.icon size={18} className={activeTab === tab.id ? 'stroke-[2.5px]' : ''} />
                     <span className="hidden sm:inline">{tab.label}</span>
                     {activeTab === tab.id && (
                        <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600 mx-4 rounded-t-full"></div>
                     )}
                  </button>
               ))}
            </div>
         </div>
      </div>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto w-full p-4 md:p-6 flex-1">
         {loading ? (
            <div className="flex flex-col items-center justify-center h-80 text-gray-400">
               <div className="w-10 h-10 border-3 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4"></div>
               <p className="text-sm font-medium animate-pulse">데이터를 불러오고 있습니다...</p>
            </div>
         ) : availableYears.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-80 text-gray-400 bg-white rounded-3xl border border-dashed border-gray-200 m-4">
               <Wallet size={48} className="text-gray-200 mb-4" />
               <p className="font-medium">등록된 결산 내역이 없습니다.</p>
            </div>
         ) : (
            <div className="transition-all duration-300 ease-in-out">
               {activeTab === 'STATISTICS' && renderStatistics()}
               {activeTab === 'MEMBERS' && renderMembers()}
               {activeTab === 'HISTORY' && renderHistory()}
            </div>
         )}
      </div>

      {/* 3. Image Popup with Scrolling */}
      {popupImage && (
        <div className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-md overflow-y-auto" onClick={() => setPopupImage(null)}>
           {/* Fixed Close Button */}
           <button 
             onClick={() => setPopupImage(null)}
             className="fixed top-4 right-4 z-[110] p-3 text-white/90 hover:text-white transition-colors bg-white/10 rounded-full backdrop-blur-md hover:bg-white/20"
          >
             <X size={24} />
          </button>

          <div className="min-h-full flex items-center justify-center p-4">
            <div className="relative max-w-5xl w-full flex flex-col items-center" onClick={e => e.stopPropagation()}>
               <img 
                  src={popupImage} 
                  alt="증빙 자료" 
                  className="w-full h-auto rounded-lg shadow-2xl bg-white"
               />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DuesPage;
