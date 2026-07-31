export type DeviceAge = 'new' | '1-2' | '3-4' | '5+';
export type DeviceCondition = 'excellent' | 'good' | 'fair';

export function extractDeviceLabelFromText(text: string): string {
  if (!text) return '';

  const normalized = text.replace(/\s+/g, ' ').trim();
  const cleaned = normalized.replace(/[^a-zA-Z0-9\s.-]/g, ' ');

  const patterns = [
    /HP\s+EliteBook\s+\d+\s+G\d+/i,
    /Dell\s+XPS\s+\d+/i,
    /Lenovo\s+ThinkPad\s+[A-Za-z0-9-]+/i,
    /MacBook\s+Pro/i,
    /MacBook\s+Air/i,
    /Surface\s+\w+/i,
    /[A-Za-z]+\s+[A-Za-z]+\s+\d+\s+G\d+/i,
  ];

  for (const pattern of patterns) {
    const match = cleaned.match(pattern);
    if (match) return match[0].trim();
  }

  const words = cleaned.split(' ').filter(Boolean);
  if (words.length < 3) return '';

  return words.slice(0, 6).join(' ').trim();
}

export function estimateDepreciatedValue(
  deviceName: string,
  age: DeviceAge = '3-4',
  condition: DeviceCondition = 'good',
): number {
  const normalizedName = deviceName.toLowerCase();

  let basePrice = 900;
  if (normalizedName.includes('macbook')) basePrice = 1400;
  else if (normalizedName.includes('xps')) basePrice = 1250;
  else if (normalizedName.includes('elitebook')) basePrice = 1100;
  else if (normalizedName.includes('thinkpad')) basePrice = 950;
  else if (normalizedName.includes('surface')) basePrice = 1000;

  const ageFactors: Record<DeviceAge, number> = {
    new: 0.88,
    '1-2': 0.72,
    '3-4': 0.48,
    '5+': 0.28,
  };

  const conditionFactors: Record<DeviceCondition, number> = {
    excellent: 1.0,
    good: 0.9,
    fair: 0.75,
  };

  const valuation = basePrice * ageFactors[age] * conditionFactors[condition];
  return Math.max(80, Math.round(valuation));
}

export type DeviceTier = 'budget' | 'mid-range' | 'ultrabook' | 'gaming' | 'business' | 'chromebook';
export type RepairOutlook = 'usually_yes' | 'often_yes' | 'often_expensive' | 'depends' | 'often_difficult' | 'usually_costly' | 'sometimes_not_worth';

export function classifyDeviceTier(deviceName: string): DeviceTier {
  const n = deviceName.toLowerCase();
  if (n.includes('chromebook')) return 'chromebook';
  if (n.includes('rog') || n.includes('razer') || n.includes('msi') || n.includes('alienware') || n.includes('gaming')) return 'gaming';
  if (n.includes('macbook') || n.includes('xps') || n.includes('x1') || n.includes('spectre') || n.includes('surface')) return 'ultrabook';
  if (n.includes('elitebook') || n.includes('thinkpad') || n.includes('latitude') || n.includes('probook')) return 'business';
  if (n.includes('aspire') || n.includes('ideapad') || n.includes('inspiron') || n.includes('pavilion') || n.includes('vivobook')) return 'mid-range';
  return 'mid-range';
}

// Source: HP laptop lifespan reference — budget 3-5 yrs, mid-range 4-6, ultrabook/business 5-8, gaming/chromebook 4-6
export function getExpectedLifespan(tier: DeviceTier): [number, number] {
  const lifespans: Record<DeviceTier, [number, number]> = {
    budget: [3, 5],
    'mid-range': [4, 6],
    ultrabook: [5, 8],
    gaming: [4, 6],
    business: [5, 8],
    chromebook: [4, 6],
  };
  return lifespans[tier];
}

export function isNearEndOfLife(deviceName: string, age: DeviceAge): boolean {
  const tier = classifyDeviceTier(deviceName);
  const [, maxYears] = getExpectedLifespan(tier);
  const approximateAge: Record<DeviceAge, number> = { new: 0.5, '1-2': 1.5, '3-4': 3.5, '5+': 6 };
  return approximateAge[age] >= maxYears * 0.75;
}

// Maps symptom keywords to repair outlook based on common repair data
export function classifyRepairOutlook(symptom: string): RepairOutlook {
  const s = symptom.toLowerCase();
  if (s.includes('motherboard') || s.includes('no power') || s.includes('won\'t turn on') || s.includes('wont turn on')) return 'often_expensive';
  if (s.includes('liquid') || s.includes('water') || s.includes('spill')) return 'depends';
  if (s.includes('gpu') || s.includes('graphics card') || s.includes('display adapter')) return 'often_difficult';
  if (s.includes('multiple') || s.includes('several') || s.includes('everything is broken')) return 'usually_costly';
  if (s.includes('bent') || s.includes('damaged frame') || s.includes('chassis')) return 'sometimes_not_worth';
  if (
    s.includes('battery') || s.includes('ssd') || s.includes('storage') ||
    s.includes('screen') || s.includes('cracked') || s.includes('black screen') ||
    s.includes('keyboard') || s.includes('charging') || s.includes('charging port') || s.includes('fan')
  ) return 'usually_yes';
  if (s.includes('ram') || s.includes('memory') || s.includes('slow') || s.includes('grinding')) return 'often_yes';
  return 'often_yes';
}
