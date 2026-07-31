import { NextRequest, NextResponse } from 'next/server';
import { estimateDepreciatedValue, type DeviceAge, type DeviceCondition } from '@/lib/device';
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
    recommendation = 'REPLACE';
    problemSummary = 'Likely battery cell degradation with reduced charge retention on an aging device.';
    reasoning = 'Battery replacement on an older device can be close to the remaining value, so replacement is the stronger financial choice.';
  }

  if (lowerSymptom.includes('fan') || lowerSymptom.includes('grinding')) {
    repairCost = 90;
    depreciatedValue = Math.max(110, Math.round(depreciatedValue * 0.98));
    problemSummary = 'Likely cooling fan bearing wear, causing grinding noise and airflow inefficiency.';
    reasoning = 'A fan issue is usually affordable and typically worth fixing before the device becomes unusable.';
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
