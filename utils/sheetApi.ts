
export const SHEET_ID = '1quD3DCAh6sLir_wxxV0B8qMIA3p7CK37JS1hOaqJnLU';

// Helper to convert Google Drive/Sheet image links to viewable URLs
export const convertToDirectLink = (url: string): string | undefined => {
  if (!url) return undefined;
  // Handle Google Drive links
  if (url.includes('drive.google.com')) {
    const idMatch = url.match(/\/d\/([^/]+)/) || url.match(/id=([^&]+)/);
    if (idMatch) {
      return `https://lh3.googleusercontent.com/d/${idMatch[1]}`;
    }
  }
  return url;
};

// Robust CSV Parser that handles quoted strings containing commas and newlines
const parseCSV = (text: string): string[][] => {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuote = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"') {
      if (inQuote && nextChar === '"') {
        // Escaped quote: "" -> "
        currentCell += '"';
        i++; // Skip the next quote
      } else {
        // Toggle quote state
        inQuote = !inQuote;
      }
    } else if (char === ',' && !inQuote) {
      // End of cell
      currentRow.push(currentCell);
      currentCell = '';
    } else if ((char === '\n' || char === '\r') && !inQuote) {
      // End of row
      currentRow.push(currentCell);
      if (char === '\r' && nextChar === '\n') {
        i++; // Skip \n if we just saw \r
      }
      
      rows.push(currentRow);
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += char;
    }
  }
  
  // Handle the last row/cell if the file doesn't end with a newline
  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell);
    rows.push(currentRow);
  }

  return rows;
};

export const fetchSheetData = async (sheetName: string) => {
  // Append timestamp (t=Date.now()) to bust cache for real-time updates
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetName)}&t=${Date.now()}`;
  
  try {
    const response = await fetch(url);
    const text = await response.text();
    // Use the robust parser instead of simple line splitting
    return parseCSV(text); 
  } catch (error) {
    console.error(`Error fetching sheet ${sheetName}:`, error);
    return [];
  }
};

export const fetchLastUpdateDate = async (): Promise<string> => {
  const rows = await fetchSheetData('업데이트 현황');
  // Rows: [Header, Data1, Data2, ...]
  // We want the last row's first column (A열)
  if (rows.length > 1) {
    const lastRow = rows[rows.length - 1];
    return lastRow[0] || ''; // A열
  }
  return '';
};
