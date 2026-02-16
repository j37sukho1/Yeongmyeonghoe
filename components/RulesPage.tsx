
import React, { useEffect, useState, useCallback } from 'react';
import Header from './Header';
import { Rule, President } from '../types';
import { fetchSheetData } from '../utils/sheetApi';
import { Search, Crown, AlertCircle, BookOpen, Users, Filter } from 'lucide-react';

interface RulesPageProps {
  onBack: () => void;
}

const CHAPTERS = [
  { id: '1장', label: '1장', title: '총칙' },
  { id: '2장', label: '2장', title: '회원' },
  { id: '3장', label: '3장', title: '임원' },
  { id: '4장', label: '4장', title: '회의' },
  { id: '5장', label: '5장', title: '재정' },
  { id: '6장', label: '6장', title: '보칙' },
];

type MainTab = 'RULES' | 'HISTORY';

const RulesPage: React.FC<RulesPageProps> = ({ onBack }) => {
  const [mainTab, setMainTab] = useState<MainTab>('RULES');
  const [activeChapter, setActiveChapter] = useState('1장');
  const [rules, setRules] = useState<Record<string, Rule[]>>({});
  const [presidents, setPresidents] = useState<President[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Default to current calendar year, will update after scanning sheets
  const [currentYear, setCurrentYear] = useState<string>(String(new Date().getFullYear()));
  const [hideNonCurrent, setHideNonCurrent] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const rulesData: Record<string, Rule[]> = {};
      
      // 1. Load Rules (1-6)
      for (const chap of CHAPTERS) {
        const rows = await fetchSheetData(chap.id);
        
        // Helper to handle merged cells (fill-down logic)
        let lastArticleSection = '';
        
        rulesData[chap.id] = rows.slice(1).map(row => {
          // Fill down Article Section if empty (merged cell behavior)
          let articleSection = row[3];
          if (articleSection && articleSection.trim() !== '') {
             lastArticleSection = articleSection;
          } else {
             articleSection = lastArticleSection;
          }

          const isCurrentRaw = row[7] ? String(row[7]).trim().toUpperCase() : '';
          const isCurrent = isCurrentRaw === 'TRUE';
          
          const isPendingRaw = row[9] ? String(row[9]).trim().toUpperCase() : '';
          const isPending = isPendingRaw === 'TRUE';

          return {
            chapter: row[0],
            chapterTitle: row[1],
            articleSection: articleSection,
            detail: row[4], // E열
            itemName: row[5], // F열
            content: row[6], // G열
            isCurrent: isCurrent,
            note: row[8],
            isPending: isPending
          };
        }).filter(r => r.content || r.itemName); // Filter out completely empty rows
      }
      setRules(rulesData);

      // 2. Load Presidents
      const prezRows = await fetchSheetData('역대 회장 리스트');
      const prezData = prezRows.slice(1).map(row => ({
        year: row[0],
        president: row[1],
        vp: row[2],
        secretary: row[3],
        note: row[4]
      })).filter(p => p.year);
      setPresidents(prezData);

      // 3. Determine "Current Year" by scanning "결산(YYYY년)" sheets
      // Logic: Scan from 2023 up to (CurrentYear + 2). The highest year that has a valid sheet is the "Current Year".
      const thisYear = new Date().getFullYear();
      const startYear = 2023;
      const endYear = thisYear + 2;
      const yearsToCheck = [];
      for (let y = startYear; y <= endYear; y++) {
          yearsToCheck.push(String(y));
      }

      // Check sheets in parallel
      const yearCheckResults = await Promise.all(
          yearsToCheck.map(async (y) => {
              const rows = await fetchSheetData(`결산(${y}년)`);
              // Basic validation: A valid sheet should have at least some rows (header + content)
              return rows.length > 5 ? y : null;
          })
      );

      // Find max year
      const validYears = yearCheckResults.filter((y): y is string => y !== null);
      if (validYears.length > 0) {
          // Sort descending and pick the first one
          const maxYear = validYears.sort((a, b) => parseInt(b) - parseInt(a))[0];
          setCurrentYear(maxYear);
      } else {
          // Fallback if no sheets found
          setCurrentYear(String(thisYear));
      }

    } catch (e) {
      console.error("Failed to load rules or determine year", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const renderRulesContent = () => {
    // 1. Filter Rules based on Search & Active Tab
    let displayRules: Rule[] = [];
    
    if (searchTerm) {
      displayRules = Object.values(rules).reduce<Rule[]>((acc, val) => acc.concat(val as Rule[]), []).filter(r => 
        r.content.includes(searchTerm) || 
        r.itemName.includes(searchTerm) ||
        r.detail.includes(searchTerm) ||
        r.articleSection.includes(searchTerm)
      );
    } else {
      displayRules = rules[activeChapter] || [];
    }

    // 2. Filter based on Hide Toggle
    if (hideNonCurrent) {
      displayRules = displayRules.filter(r => r.isCurrent);
    }

    if (displayRules.length === 0) {
      return <div className="p-12 text-center text-gray-400">항목이 없습니다.</div>;
    }

    // 3. Group by Article Section (조)
    const groupedRules: { section: string, rules: Rule[] }[] = [];
    displayRules.forEach(rule => {
      const lastGroup = groupedRules[groupedRules.length - 1];
      // Check if it belongs to the same section as the previous one
      if (lastGroup && lastGroup.section === rule.articleSection) {
        lastGroup.rules.push(rule);
      } else {
        groupedRules.push({ section: rule.articleSection, rules: [rule] });
      }
    });

    const currentChapterInfo = CHAPTERS.find(c => c.id === activeChapter);

    return (
      <div className="space-y-6 animate-fade-in-up pb-12">
        {/* Toggle Switch (Aligned Right) */}
        <div className="flex justify-end items-center">
          <div 
             className="flex items-center gap-2 text-xs sm:text-sm text-gray-600 cursor-pointer select-none bg-white px-3 py-1.5 rounded-full border border-gray-200 shadow-sm hover:bg-gray-50 transition-colors"
             onClick={() => setHideNonCurrent(prev => !prev)}
          >
            <div className={`w-8 h-4 flex items-center bg-gray-300 rounded-full p-1 duration-300 ease-in-out ${hideNonCurrent ? 'bg-blue-500' : ''}`}>
               <div className={`bg-white w-3 h-3 rounded-full shadow-md transform duration-300 ease-in-out ${hideNonCurrent ? 'translate-x-3' : ''}`}></div>
            </div>
            <span className="font-medium">개정/삭제 항목 숨기기</span>
          </div>
        </div>

        {/* Chapter Title Badge (Only when not searching) */}
        {!searchTerm && currentChapterInfo && (
           <div className="flex justify-start mb-4">
              <div className="bg-[#1e3a8a] text-white px-4 py-2 rounded-lg shadow-md font-bold text-lg flex items-center gap-2">
                 <span>제{currentChapterInfo.label}</span>
                 <span>{currentChapterInfo.title}</span>
              </div>
           </div>
        )}

        {/* Grouped Rules List */}
        <div className="space-y-10">
          {groupedRules.map((group, gIdx) => (
            <div key={gIdx} className="relative">
               {/* Section Header */}
               <h2 className="text-[#2563eb] font-bold text-xl mb-4 pl-1 flex items-center gap-2 sticky top-[130px] z-10 bg-[#f8f9fa] py-2 w-full shadow-sm sm:shadow-none sm:bg-transparent">
                  # {group.section}
               </h2>

               <div className="flex flex-col gap-4">
                  {group.rules.map((rule, rIdx) => {
                     const isInactive = !rule.isCurrent;
                     return (
                        <div key={rIdx} className={`bg-white rounded-xl border border-gray-100 shadow-sm p-5 relative overflow-hidden group hover:shadow-md transition-shadow ${isInactive ? 'opacity-60 grayscale bg-gray-50' : ''}`}>
                           {/* Left Blue Accent Bar */}
                           <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${isInactive ? 'bg-gray-300' : 'bg-[#2563eb]'}`}></div>
                           
                           <div className="pl-3">
                              {/* Header Row: Detail, Title & Badge */}
                              <div className="flex justify-between items-start mb-3">
                                 <div className="flex items-center gap-2 flex-wrap">
                                    {rule.detail && (
                                       <span className="text-blue-600 font-bold bg-blue-50 px-2 py-0.5 rounded text-sm">
                                          {rule.detail}
                                       </span>
                                    )}
                                    <h3 className="font-bold text-gray-900 text-lg">
                                       {rule.itemName || '내용'}
                                    </h3>
                                 </div>
                                 
                                 {/* Status Badge */}
                                 {rule.isCurrent ? (
                                    <span className="flex-shrink-0 flex items-center gap-1 text-[10px] sm:text-xs font-medium text-[#2563eb] bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-full whitespace-nowrap ml-2">
                                       <span className="w-1.5 h-1.5 rounded-full bg-[#2563eb]"></span>
                                       현행
                                    </span>
                                 ) : (
                                    <span className="flex-shrink-0 text-[10px] sm:text-xs font-medium text-gray-500 bg-gray-100 border border-gray-200 px-2 py-0.5 rounded-full whitespace-nowrap ml-2">
                                       개정/삭제
                                    </span>
                                 )}
                              </div>

                              {/* Content Body */}
                              <p className="text-gray-700 leading-relaxed text-sm whitespace-pre-wrap">
                                 {rule.content}
                              </p>

                              {/* Notes / Pending */}
                              {(rule.note || rule.isPending) && (
                                 <div className="mt-4 pt-3 border-t border-gray-100 flex flex-col gap-2">
                                    {rule.note && (
                                       <div className="text-xs text-gray-500 flex items-start gap-1">
                                          <span className="mt-0.5">💡</span>
                                          <span className="italic">{rule.note}</span>
                                       </div>
                                    )}
                                    {rule.isPending && (
                                       <div className="text-xs text-orange-600 bg-orange-50 p-2 rounded flex items-center gap-1 w-fit">
                                          <AlertCircle size={12} />
                                          <span>추가 논의 필요</span>
                                       </div>
                                    )}
                                 </div>
                              )}
                           </div>
                        </div>
                     );
                  })}
               </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderHistoryContent = () => (
    <div className="animate-fade-in-up pb-12 w-full overflow-hidden">
      <div className="overflow-x-auto bg-white rounded-xl shadow-sm border border-gray-200">
        <table className="w-full text-sm text-left text-gray-600">
          <thead className="text-xs text-gray-700 uppercase bg-gray-50 border-b border-gray-200">
            <tr>
              <th scope="col" className="px-6 py-4 font-bold text-[#1e3a8a] whitespace-nowrap">년도</th>
              <th scope="col" className="px-6 py-4 font-bold text-gray-800 whitespace-nowrap">회장</th>
              <th scope="col" className="px-6 py-4 font-bold text-gray-800 whitespace-nowrap">부회장</th>
              <th scope="col" className="px-6 py-4 font-bold text-gray-800 whitespace-nowrap">총무</th>
              <th scope="col" className="px-6 py-4 font-bold text-gray-800 min-w-[200px]">비고</th>
            </tr>
          </thead>
          <tbody>
            {presidents.map((p, idx) => {
              const isCurrent = p.year === currentYear;
              return (
                <tr 
                  key={idx} 
                  className={`border-b border-gray-100 last:border-b-0 transition-colors hover:bg-gray-50 ${
                    isCurrent ? 'bg-blue-50/60' : 'bg-white'
                  }`}
                >
                  <td className={`px-6 py-4 whitespace-nowrap font-bold ${isCurrent ? 'text-[#2563eb]' : 'text-[#1e3a8a]'}`}>
                    <div className="flex items-center gap-2">
                      {p.year}
                      {isCurrent && (
                        <span className="bg-[#2563eb] text-white text-[10px] px-1.5 py-0.5 rounded font-medium flex items-center gap-0.5">
                           ★ 현재
                        </span>
                      )}
                    </div>
                  </td>
                  <td className={`px-6 py-4 whitespace-nowrap font-bold ${isCurrent ? 'text-[#2563eb] text-base' : 'text-gray-900'}`}>
                    {p.president}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap font-medium">
                    {p.vp}
                  </td>
                  <td className={`px-6 py-4 whitespace-nowrap font-medium ${isCurrent ? 'text-gray-900 font-bold' : ''}`}>
                    {p.secretary}
                  </td>
                  <td className="px-6 py-4 text-xs text-gray-500 leading-relaxed">
                    {p.note}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f8f9fa] flex flex-col">
      <Header 
         title="영명회 회칙 및 기록" 
         onBack={onBack} 
         onRefresh={loadData}
         isLoading={loading}
      />
      
      {/* Top Main Tabs */}
      <div className="bg-white border-b border-gray-200 sticky top-[72px] z-40">
        <div className="flex w-full">
          <button 
             onClick={() => setMainTab('RULES')}
             className={`flex-1 py-4 text-sm font-bold flex items-center justify-center gap-2 border-b-2 transition-colors ${
                mainTab === 'RULES' 
                ? 'border-[#2563eb] text-[#2563eb]' 
                : 'border-transparent text-gray-400 hover:text-gray-600'
             }`}
          >
             <BookOpen size={18} />
             회칙 전문
          </button>
          <button 
             onClick={() => setMainTab('HISTORY')}
             className={`flex-1 py-4 text-sm font-bold flex items-center justify-center gap-2 border-b-2 transition-colors ${
                mainTab === 'HISTORY' 
                ? 'border-[#2563eb] text-[#2563eb]' 
                : 'border-transparent text-gray-400 hover:text-gray-600'
             }`}
          >
             <Users size={18} />
             역대 임원
          </button>
        </div>
      </div>

      <div className="flex-1 max-w-5xl w-full mx-auto p-4 md:p-6">
         {loading ? (
            <div className="flex items-center justify-center h-64 text-gray-400">
               <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
            </div>
         ) : mainTab === 'RULES' ? (
            <>
               {/* Search Bar */}
               <div className="relative mb-2">
                 <input 
                    type="text" 
                    placeholder="항목명, 조항 또는 내용 검색..." 
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full bg-white border border-gray-200 text-gray-900 rounded-lg pl-11 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563eb] shadow-sm transition-shadow"
                 />
                 <Search className="absolute left-4 top-3.5 text-gray-400" size={18} />
               </div>

               {/* Chapter Tabs */}
               {!searchTerm && (
                  <div className="flex gap-2 overflow-x-auto no-scrollbar mb-4 pb-2 border-b border-gray-100">
                     {CHAPTERS.map(chap => (
                        <button
                           key={chap.id}
                           onClick={() => setActiveChapter(chap.id)}
                           className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-bold transition-all ${
                              activeChapter === chap.id
                              ? 'bg-[#1e293b] text-white shadow-md'
                              : 'bg-white text-gray-500 border border-gray-200 hover:bg-gray-50'
                           }`}
                        >
                           {chap.label}
                        </button>
                     ))}
                  </div>
               )}

               {renderRulesContent()}
            </>
         ) : (
            renderHistoryContent()
         )}
      </div>
    </div>
  );
};

export default RulesPage;
