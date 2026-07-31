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
