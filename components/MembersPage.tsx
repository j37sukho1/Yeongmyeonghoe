
import React, { useEffect, useState, useCallback } from 'react';
import Header from './Header';
import { Member } from '../types';
import { Search, Phone, Gift, CreditCard, Copy, Check } from 'lucide-react';
import { fetchSheetData } from '../utils/sheetApi';

interface MembersPageProps {
  onBack: () => void;
}

const MembersPage: React.FC<MembersPageProps> = ({ onBack }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await fetchSheetData('연락처');
      // A: 이름, B: 생일, C: 연락처, D: 은행명, E: 계좌번호
      const parsedMembers: Member[] = rows.slice(1).map((row, idx) => ({
        id: idx,
        name: row[0],
        birthday: row[1],
        contact: row[2],
        bank: row[3],
        accountNumber: row[4],
        role: '회원',
        avatarUrl: `https://ui-avatars.com/api/?name=${encodeURIComponent(row[0])}&background=random&color=fff`
      })).filter(m => m.name); // Filter empty names
      
      setMembers(parsedMembers);
    } catch (e) {
      console.error("Failed to load members", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  const handleCopy = (text: string, id: number) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const filteredMembers = members.filter(member => 
    member.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (member.contact && member.contact.includes(searchTerm))
  );

  return (
    <div className="min-h-screen bg-gray-50 pb-12">
      <Header 
         title="회원 목록" 
         subtitle="Member List" 
         onBack={onBack} 
         onRefresh={loadMembers} 
         isLoading={loading}
      />

      <div className="max-w-4xl mx-auto p-4">
        
        {/* Search Bar */}
        <div className="relative mb-6">
          <input 
            type="text" 
            placeholder="이름 또는 연락처 검색..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-11 pr-4 py-3 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent shadow-sm transition-all"
          />
          <Search className="absolute left-4 top-3.5 text-gray-400" size={20} />
        </div>

        {loading ? (
           <div className="p-12 text-center text-gray-400">회원 정보를 불러오는 중...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-fade-in-up">
            {filteredMembers.map((member) => (
              <div key={member.id} className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 hover:shadow-md transition-shadow flex items-start gap-4">
                <img 
                  src={member.avatarUrl} 
                  alt={member.name} 
                  className="w-14 h-14 rounded-full object-cover border-2 border-gray-100"
                />
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-lg text-gray-900">{member.name}</h3>
                  
                  <div className="mt-2 space-y-1">
                    {member.birthday && (
                       <div className="flex items-center gap-2 text-sm text-gray-500">
                          <Gift size={14} className="text-pink-400" />
                          <span>{member.birthday}</span>
                       </div>
                    )}
                    {member.contact && (
                       <div className="flex items-center gap-2 text-sm text-gray-500">
                          <Phone size={14} className="text-green-500" />
                          <a href={`tel:${member.contact}`} className="hover:text-green-600 hover:underline">{member.contact}</a>
                       </div>
                    )}
                    {member.bank && member.accountNumber && (
                       <div className="flex items-center gap-2 mt-2">
                          <div className="flex items-center gap-2 text-xs text-gray-500 bg-gray-50 p-2 rounded-lg border border-gray-100 flex-1">
                             <CreditCard size={12} className="text-gray-400" />
                             <span className="truncate">{member.bank} {member.accountNumber}</span>
                          </div>
                          <button 
                             onClick={() => handleCopy(member.accountNumber!, member.id)}
                             className={`p-2 rounded-lg border transition-all ${
                                copiedId === member.id 
                                ? 'bg-green-50 border-green-200 text-green-600' 
                                : 'bg-white border-gray-200 text-gray-400 hover:bg-gray-50 hover:text-gray-600'
                             }`}
                             title="계좌번호 복사"
                          >
                             {copiedId === member.id ? <Check size={14} /> : <Copy size={14} />}
                          </button>
                       </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
            
            {filteredMembers.length === 0 && (
              <div className="col-span-full text-center py-12 text-gray-400">
                검색 결과가 없습니다.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default MembersPage;
