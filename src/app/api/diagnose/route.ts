import { NextRequest, NextResponse } from 'next/server';
import {
  estimateDepreciatedValue,
  isNearEndOfLife,
  classifyRepairOutlook,
  type DeviceAge,
  type DeviceCondition,
  type RepairOutlook,
} from '@/lib/device';
import { connectDb } from '@/lib/db';

async function getAzureDiagnosis(symptom: string, deviceName: string) {
  const endpoint = process.env.AZURE_OPENAI_ENDPOINT;
  const apiKey = process.env.AZURE_OPENAI_API_KEY;
  const deployment = process.env.AZURE_OPENAI_DEPLOYMENT;

  if (!endpoint || !apiKey || !deployment) {
    return null;
  }

  const response = await fetch(`${endpoint.replace(/\/$/, '')}/openai/deployments/${deployment}/chat/completions?api-version=2024-10-21`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-key': apiKey,
    },
    body: JSON.stringify({
      messages: [
        {
          role: 'system',
          content: 'You are WorthFix AI, translating a consumer symptom into a repair-vs-replace verdict with concise financial reasoning.',
        },
        {
          role: 'user',
          content: `Device: ${deviceName}. Symptom: ${symptom}. Return JSON with device, issue, problemSummary, repairCost, depreciatedValue, recommendation, reasoning.`,
        },
      ],
      max_tokens: 240,
      temperature: 0.3,
    }),
  });

  if (!response.ok) {
    return null;
  }

  const payload = await response.json();
  const content = payload.choices?.[0]?.message?.content ?? '';
  const jsonMatch = content.match(/\{[\s\S]*\}/);

  if (!jsonMatch) {
    return null;
  }

  return JSON.parse(jsonMatch[0]);
}

export async function POST(request: NextRequest) {
  const { symptom, deviceName, deviceAge, deviceCondition } = await request.json();
  const normalizedAge = (deviceAge || '3-4') as DeviceAge;
  const normalizedCondition = (deviceCondition || 'good') as DeviceCondition;

  const azureResult = await getAzureDiagnosis(String(symptom || ''), String(deviceName || ''));
  if (azureResult) {
    return NextResponse.json({
      device: azureResult.device || deviceName || 'Unknown device',
      issue: azureResult.issue || symptom || 'No issue provided',
      problemSummary:
        azureResult.problemSummary ||
        'Likely a component-level hardware failure based on the provided symptom pattern.',
      repairCost: Number(azureResult.repairCost ?? 140),
      depreciatedValue: Number(azureResult.depreciatedValue ?? estimateDepreciatedValue(String(deviceName || ''), normalizedAge, normalizedCondition)),
      recommendation: azureResult.recommendation === 'REPLACE' ? 'REPLACE' : 'REPAIR',
      reasoning: azureResult.reasoning || 'Azure OpenAI provided the verdict.',
    });
  }

  const lowerSymptom = String(symptom || '').toLowerCase();
  const lowerDevice = String(deviceName || '').toLowerCase();

  let repairCost = 140;
  let depreciatedValue = estimateDepreciatedValue(String(deviceName || ''), normalizedAge, normalizedCondition);
  let recommendation: 'REPAIR' | 'REPLACE' = 'REPAIR';
  let problemSummary = 'Likely a standard wear-and-tear hardware issue, not total device failure.';
  let reasoning = 'The issue appears to be a routine component failure that is still cost-effective to repair.';

  if (lowerSymptom.includes('screen') || lowerSymptom.includes('black')) {
    repairCost = 120;
    depreciatedValue = Math.max(120, Math.round(depreciatedValue * 1.05));
    problemSummary = 'Likely display path failure, usually an LCD cable, panel, or backlight-related component.';
    reasoning = 'A display-related fault is commonly a cable or panel issue. The repair cost is modest relative to the device value.';
  }

  if (lowerSymptom.includes('battery') || lowerDevice.includes('xps')) {
    repairCost = 180;
    depreciatedValue = Math.max(100, Math.round(depreciatedValue * 0.95));
    problemSummary = 'Likely battery cell degradation with reduced charge retention on an aging device.';
  }

  if (lowerSymptom.includes('fan') || lowerSymptom.includes('grinding')) {
    repairCost = 90;
    depreciatedValue = Math.max(110, Math.round(depreciatedValue * 0.98));
    problemSummary = 'Likely cooling fan bearing wear, causing grinding noise and airflow inefficiency.';
  }

  if (lowerSymptom.includes('motherboard') || lowerSymptom.includes('no power') || lowerSymptom.includes('wont turn on')) {
    repairCost = 350;
    depreciatedValue = Math.max(100, Math.round(depreciatedValue * 0.85));
    problemSummary = 'Possible motherboard or power delivery failure — typically the most expensive laptop repair.';
  }

  if (lowerSymptom.includes('liquid') || lowerSymptom.includes('water') || lowerSymptom.includes('spill')) {
    repairCost = 220;
    depreciatedValue = Math.max(80, Math.round(depreciatedValue * 0.7));
    problemSummary = 'Liquid ingress detected. Repair cost and outcome depend heavily on which components were affected.';
  }

  if (lowerSymptom.includes('gpu') || lowerSymptom.includes('graphics card')) {
    repairCost = 300;
    depreciatedValue = Math.max(100, Math.round(depreciatedValue * 0.8));
    problemSummary = 'Likely discrete GPU failure — repairs are often difficult and expensive on laptops.';
  }

  // Final verdict: repair outlook + end-of-life status + 50% cost rule
  const repairOutlook: RepairOutlook = classifyRepairOutlook(lowerSymptom);
  const nearEndOfLife = isNearEndOfLife(String(deviceName || ''), normalizedAge);
  const expensiveOutlooks: RepairOutlook[] = ['often_expensive', 'often_difficult', 'usually_costly', 'sometimes_not_worth'];

  if (expensiveOutlooks.includes(repairOutlook)) {
    recommendation = 'REPLACE';
    reasoning = `This type of repair (${repairOutlook.replace(/_/g, ' ')}) typically has a poor cost-to-outcome ratio. Replacing the device is the more financially sound choice.`;
  } else if (repairOutlook === 'depends') {
    if (nearEndOfLife || repairCost > depreciatedValue * 0.4) {
      recommendation = 'REPLACE';
      reasoning = `Liquid damage repair outcomes vary widely. Given the device\'s age and the repair cost estimate ($${repairCost}), replacement is the safer investment.`;
    } else {
      recommendation = 'REPAIR';
      reasoning = `Liquid damage may be recoverable. With a relatively new device and modest repair cost ($${repairCost}), attempting a targeted repair is worth it before committing to replacement.`;
    }
  } else if (nearEndOfLife && repairOutlook !== 'usually_yes') {
    recommendation = 'REPLACE';
    reasoning = `The device is approaching or past the expected lifespan for its category. With this type of issue, investing in a replacement will deliver better long-term value.`;
  } else if (repairCost > depreciatedValue * 0.5) {
    recommendation = 'REPLACE';
    reasoning = `The estimated repair cost ($${repairCost}) exceeds 50% of the device\'s current market value ($${depreciatedValue}). The widely used 50% rule suggests replacement is the better financial decision.`;
  } else {
    recommendation = 'REPAIR';
    reasoning = `This is a routine repair with a good outlook. At $${repairCost}, the cost is well within the device\'s remaining value of $${depreciatedValue} — repairing is the recommended choice.`;
  }

  if (process.env.DATABASE_URL) {
    try {
      const client = await connectDb();
      await client.query(`
        CREATE TABLE IF NOT EXISTS diagnostics (
          id SERIAL PRIMARY KEY,
          device_name TEXT NOT NULL,
          symptom TEXT NOT NULL,
          problem_summary TEXT NOT NULL,
          repair_cost INT NOT NULL,
          depreciated_value INT NOT NULL,
          recommendation TEXT NOT NULL,
          reasoning TEXT NOT NULL,
          created_at TIMESTAMP DEFAULT NOW()
        )
      `);
      await client.query(
        'INSERT INTO diagnostics (device_name, symptom, problem_summary, repair_cost, depreciated_value, recommendation, reasoning) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        [deviceName || 'Unknown device', symptom || 'No issue provided', problemSummary, repairCost, depreciatedValue, recommendation, reasoning],
      );
      await client.end();
    } catch (error) {
      console.warn('Database persistence skipped:', error);
    }
  }

  return NextResponse.json({
    device: deviceName || 'Unknown device',
    issue: symptom || 'No issue provided',
    problemSummary,
    repairCost,
    depreciatedValue,
    recommendation,
    reasoning,
  });
}
