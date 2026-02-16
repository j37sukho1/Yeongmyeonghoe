
export enum ViewState {
  MAIN = 'MAIN',
  RULES = 'RULES',
  DUES = 'DUES',
  MEMBERS = 'MEMBERS'
}

export interface Member {
  id: number;
  name: string;
  role: string;
  joinDate?: string;
  avatarUrl?: string;
  birthday?: string;
  contact?: string;
  bank?: string;
  accountNumber?: string;
}

export interface Transaction {
  id: string;
  date: string;
  type: string; // 구분
  description: string; // 내역
  expense: number; // 지출
  income: number; // 입금
  note: string; // 비고
  receiptUrl?: string; // 영수증 링크
}

export interface Rule {
  chapter: string; // 구분 (몇장)
  chapterTitle: string; // 장의 제목
  articleSection: string; // 구분 (조항)
  detail: string; // 세목
  itemName: string; // 항목명
  content: string; // 내용
  isCurrent: boolean; // 현행
  note: string; // 비고
  isPending: boolean; // 미처리 현황
}

export interface President {
  year: string;
  president: string;
  vp: string;
  secretary: string;
  note: string;
}

export interface DuesData {
  year: string;
  prevBalance: number; // 직전년도 이관 (A열)
  currentBalance: number; // 당해년도 잔액 (K21)
  totalIncome: number; // 총 입금 (J21)
  totalExpense: number; // 총 지출 (I21)
  notice: string; // 공지 (G16)
  members: {
    name: string;
    status: string; // 납부현황
    unpaid: number; // 미납금액
    refund: number; // 환급금액
    note: string;
  }[];
  transactions: Transaction[];
  votes: Vote[];
}

export interface Vote {
  id: string;
  topic: string;
  options: string[];
  result: string;
  proofUrl?: string;
}
