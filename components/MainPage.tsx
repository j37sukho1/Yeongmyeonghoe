
import React, { useEffect, useState } from 'react';
import { ViewState } from '../types';
import { BACKGROUND_IMAGE_URL } from '../constants';
import { BookOpen, Wallet, Users, ArrowRight, RefreshCw } from 'lucide-react';
import { fetchLastUpdateDate } from '../utils/sheetApi';

interface MainPageProps {
  onNavigate: (view: ViewState) => void;
}

const MainPage: React.FC<MainPageProps> = ({ onNavigate }) => {
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const date = await fetchLastUpdateDate();
      setLastUpdated(date);
    } catch (e) {
      console.error("Failed to load update date", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#323232] flex flex-col landscape:flex-row lg:landscape:block lg:block">
      
      {/* Last Updated Badge (Top Right) - Clickable for Refresh */}
      <button 
        onClick={loadData}
        disabled={loading}
        className="absolute top-4 right-4 z-50 flex items-center gap-2 px-3 py-1.5 bg-black/40 backdrop-blur-md rounded-full border border-white/10 text-white/80 text-xs font-medium hover:bg-black/60 transition-colors cursor-pointer"
        title="새로고침"
      >
        <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
        <span>Update: {lastUpdated || 'Loading...'}</span>
      </button>

      {/* 
        Image Area 
        - Mobile Portrait: Top 55%
        - Mobile Landscape: Left 50%
        - Desktop (lg): Force Full Screen Absolute (Overriding landscape split)
      */}
      <div className="relative z-0 w-full h-[55%] landscape:w-1/2 landscape:h-full lg:landscape:w-full lg:landscape:h-full lg:landscape:absolute lg:landscape:inset-0 lg:absolute lg:inset-0 lg:w-full lg:h-full">
        <img 
          src={BACKGROUND_IMAGE_URL} 
          alt="영명회 배경" 
          className="w-full h-full object-cover object-center"
        />
        
        {/* Desktop: Dark overlay for text readability */}
        <div className="hidden lg:block absolute inset-0 bg-black/60" />

        {/* Mobile: Gradient to blend with solid background (Hidden on Landscape & Desktop) */}
        <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-[#323232] to-transparent landscape:hidden lg:hidden" />
      </div>

      {/* 
        Content Area 
        - Mobile Portrait: Bottom 45%, Solid BG
        - Mobile Landscape: Right 50%, Solid BG, Centered
        - Desktop (lg): Force Full Screen Transparent Overlay (Overriding landscape split)
      */}
      <div className="relative z-10 flex-1 flex flex-col justify-center px-4 pb-8 bg-[#323232] landscape:w-1/2 landscape:h-full landscape:justify-center landscape:pb-0 lg:landscape:w-full lg:landscape:h-full lg:landscape:justify-end lg:landscape:pb-12 lg:landscape:bg-transparent lg:w-full lg:max-w-5xl lg:mx-auto lg:justify-end lg:pb-12 lg:bg-transparent lg:h-full animate-fade-in-up">
        
        {/* Navigation Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <button 
            onClick={() => onNavigate(ViewState.RULES)}
            className="group relative overflow-hidden bg-white/5 lg:bg-white/10 backdrop-blur-md border border-white/10 lg:border-white/20 rounded-xl p-4 flex items-center gap-3 hover:bg-white/20 transition-all duration-300 hover:scale-[1.02] active:scale-95 shadow-md"
          >
            <div className="p-2.5 bg-blue-500/20 rounded-lg text-blue-300 group-hover:text-blue-200 transition-colors">
              <BookOpen size={22} className="md:w-6 md:h-6" />
            </div>
            <h3 className="text-base md:text-lg font-bold text-white flex-1 text-left">영명회 회칙</h3>
            <ArrowRight className="text-white/50 group-hover:translate-x-1 transition-transform" size={18} />
          </button>

          <button 
            onClick={() => onNavigate(ViewState.DUES)}
            className="group relative overflow-hidden bg-white/5 lg:bg-white/10 backdrop-blur-md border border-white/10 lg:border-white/20 rounded-xl p-4 flex items-center gap-3 hover:bg-white/20 transition-all duration-300 hover:scale-[1.02] active:scale-95 shadow-md"
          >
             <div className="p-2.5 bg-green-500/20 rounded-lg text-green-300 group-hover:text-green-200 transition-colors">
                <Wallet size={22} className="md:w-6 md:h-6" />
             </div>
             <h3 className="text-base md:text-lg font-bold text-white flex-1 text-left">회비 현황</h3>
             <ArrowRight className="text-white/50 group-hover:translate-x-1 transition-transform" size={18} />
          </button>

          <button 
            onClick={() => onNavigate(ViewState.MEMBERS)}
            className="group relative overflow-hidden bg-white/5 lg:bg-white/10 backdrop-blur-md border border-white/10 lg:border-white/20 rounded-xl p-4 flex items-center gap-3 hover:bg-white/20 transition-all duration-300 hover:scale-[1.02] active:scale-95 shadow-md"
          >
             <div className="p-2.5 bg-purple-500/20 rounded-lg text-purple-300 group-hover:text-purple-200 transition-colors">
                <Users size={22} className="md:w-6 md:h-6" />
             </div>
             <h3 className="text-base md:text-lg font-bold text-white flex-1 text-left">회원 목록</h3>
             <ArrowRight className="text-white/50 group-hover:translate-x-1 transition-transform" size={18} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default MainPage;
