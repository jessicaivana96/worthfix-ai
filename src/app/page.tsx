"use client";

import { useMemo, useState } from 'react';
import { createWorker } from 'tesseract.js';
import { estimateDepreciatedValue, extractDeviceLabelFromText } from '@/lib/device';

const starterText = '';

type Verdict = {
  device: string;
  issue: string;
  problemSummary: string;
  repairCost: number;
  depreciatedValue: number;
  recommendation: 'REPAIR' | 'REPLACE';
  reasoning: string;
};

export default function Home() {
  const [symptom, setSymptom] = useState(starterText);
  const [deviceInfo, setDeviceInfo] = useState('');
  const [deviceAge, setDeviceAge] = useState<'new' | '1-2' | '3-4' | '5+'>('3-4');
  const [deviceCondition, setDeviceCondition] = useState<'excellent' | 'good' | 'fair'>('good');
  const [photoName, setPhotoName] = useState('');
  const [ocrStatus, setOcrStatus] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [verdict, setVerdict] = useState<Verdict | null>(null);

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    setVerdict(null);
    try {
      const response = await fetch('/api/diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symptom,
          deviceName: deviceInfo.trim() || photoName,
          deviceAge,
          deviceCondition,
        }),
      });
      const data = await response.json();
      setVerdict(data);
    } catch (error) {
      setVerdict({
        device: deviceInfo.trim() || photoName,
        issue: symptom,
        problemSummary: 'Likely a display path fault or another common replaceable hardware component issue.',
        repairCost: 120,
        depreciatedValue: estimateDepreciatedValue(deviceInfo.trim() || photoName, deviceAge, deviceCondition),
        recommendation: 'REPAIR',
        reasoning: 'Using the MVP heuristic model, this is likely worth repairing.',
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const verdictTone = useMemo(() => {
    if (!verdict) return 'text-slate-300';
    return verdict.recommendation === 'REPAIR' ? 'text-emerald-400' : 'text-amber-400';
  }, [verdict]);

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#0b1018] text-slate-100">
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(126,140,170,0.18)_1px,transparent_1px),linear-gradient(to_bottom,rgba(126,140,170,0.18)_1px,transparent_1px)] bg-[size:76px_76px]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_40%_at_50%_0%,rgba(110,255,203,0.12),transparent_70%)]" />

      <section className="relative mx-auto flex w-full max-w-6xl flex-col items-center px-4 pb-16 pt-20 text-center sm:px-6 lg:px-8">
        <p className="mb-8 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.28em] text-emerald-300 sm:text-sm">
          <span className="h-2 w-2 rounded-sm bg-emerald-300" />
          Free instant hardware diagnosis
        </p>
        <h1 className="max-w-4xl text-5xl font-semibold leading-tight tracking-tight text-slate-100 sm:text-6xl lg:text-7xl">
          Is it worth <span className="text-emerald-300">fixing?</span>
        </h1>
        <p className="mt-6 max-w-3xl text-xl leading-relaxed text-slate-400">
          Describe the problem, snap a photo of the label, and get an unbiased repair-vs-replace verdict in under a minute before a shop quotes you a price.
        </p>

        <div className="mt-10 flex w-full flex-col justify-center gap-4 sm:w-auto sm:flex-row">
          <a
            href="#diagnostic"
            className="rounded-none bg-emerald-300 px-8 py-4 text-lg font-semibold text-slate-950 transition hover:bg-emerald-200"
          >
            Run a diagnostic &rarr;
          </a>
        </div>

        <div id="how-it-works" className="mt-20 grid w-full gap-0 border border-slate-700/70 bg-slate-950/20 text-left md:grid-cols-4">
          {[
            {
              step: '01',
              title: 'Describe',
              text: "Type what is wrong in plain English. No technical vocabulary required.",
            },
            {
              step: '02',
              title: 'Identify',
              text: 'Photograph the spec label. We confirm the exact model and its original price.',
            },
            {
              step: '03',
              title: 'Diagnose',
              text: 'We match your symptoms to the likely component and its typical repair cost.',
            },
            {
              step: '04',
              title: 'Verdict',
              text: 'Repair cost vs. depreciated value, compared side by side for a clear answer.',
            },
          ].map((item, index) => (
            <article
              key={item.step}
              className={`p-6 sm:p-8 ${index !== 3 ? 'border-b border-slate-700/70 md:border-b-0 md:border-r' : ''}`}
            >
              <p className="text-2xl font-semibold text-emerald-300">&gt;{item.step}</p>
              <h2 className="mt-4 text-4xl font-semibold tracking-tight text-slate-100">{item.title}</h2>
              <p className="mt-4 text-lg leading-relaxed text-slate-400">{item.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section
        id="diagnostic"
        className="relative mx-auto grid w-full max-w-7xl gap-8 px-4 pb-10 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:px-8"
      >
        <div className="overflow-hidden rounded-none border border-slate-700/80 bg-[#141c28]/90 shadow-2xl shadow-black/30 backdrop-blur">
          <div className="space-y-4 border-b border-slate-700/80 px-6 py-6 sm:px-8">
            <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.25em] text-emerald-300">
              <span className="h-2 w-2 rounded-sm bg-emerald-300" />
              Live prototype
            </p>
            <h2 className="text-4xl font-semibold leading-tight text-slate-100 sm:text-5xl">Run a real diagnostic</h2>
          </div>

          <div className="space-y-8 px-6 py-8 sm:px-8">
            <div className="space-y-3">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-300">Step 01</p>
              <h3 className="text-4xl font-semibold leading-tight text-slate-100 sm:text-5xl">What&apos;s going on with your device?</h3>
              <p className="max-w-3xl text-lg text-slate-400">
                Describe the symptom the way you would tell a friend. Don&apos;t worry about technical vocabulary.
              </p>
            </div>

            <textarea
              id="symptom"
              value={symptom}
              onChange={(event) => setSymptom(event.target.value)}
              className="min-h-32 w-full rounded-none border border-slate-700 bg-slate-900/80 p-4 text-xl text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-emerald-300"
              placeholder="e.g. My screen is completely black but the keyboard lights up when I turn it on..."
            />

            <div className="flex flex-wrap gap-3">
              {[
                'Black screen, keyboard lights up',
                "Battery won't hold a charge",
                'Loud grinding fan noise',
                'Spilled liquid on it',
                'Touchpad stopped responding',
                'Ports stopped charging',
                'Laptop overheats after a few minutes',
                'Wi-Fi disconnects constantly',
                'Keyboard is missing letters',
                'The screen flickers randomly',
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setSymptom(preset)}
                  className="rounded-none border border-slate-700 bg-slate-900/70 px-4 py-2 text-base text-slate-300 transition hover:border-emerald-300 hover:text-emerald-200"
                >
                  {preset}
                </button>
              ))}
            </div>

            <div className="space-y-3 border-t border-slate-700/80 pt-6">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-emerald-300">Step 02</p>
              <label className="text-lg text-slate-300" htmlFor="device-info">
                Type your device model
              </label>
              <input
                id="device-info"
                type="text"
                value={deviceInfo}
                onChange={(event) => setDeviceInfo(event.target.value)}
                className="w-full rounded-none border border-slate-700 bg-slate-900/80 px-4 py-4 text-base text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-emerald-300"
                placeholder="e.g. HP EliteBook 840 G7"
              />
              <div className="grid gap-4 md:grid-cols-2">
                <label className="space-y-2 text-lg text-slate-300">
                  <span>Device age</span>
                  <select
                    value={deviceAge}
                    onChange={(event) => setDeviceAge(event.target.value as 'new' | '1-2' | '3-4' | '5+')}
                    className="w-full rounded-none border border-slate-700 bg-slate-900/80 px-4 py-3 text-base text-slate-100 outline-none transition focus:border-emerald-300"
                  >
                    <option value="new">New</option>
                    <option value="1-2">1–2 years</option>
                    <option value="3-4">3–4 years</option>
                    <option value="5+">5+ years</option>
                  </select>
                </label>
                <label className="space-y-2 text-lg text-slate-300">
                  <span>Condition</span>
                  <select
                    value={deviceCondition}
                    onChange={(event) => setDeviceCondition(event.target.value as 'excellent' | 'good' | 'fair')}
                    className="w-full rounded-none border border-slate-700 bg-slate-900/80 px-4 py-3 text-base text-slate-100 outline-none transition focus:border-emerald-300"
                  >
                    <option value="excellent">Excellent</option>
                    <option value="good">Good</option>
                    <option value="fair">Fair</option>
                  </select>
                </label>
              </div>
              <label className="text-lg text-slate-300" htmlFor="device-photo">
                Or snap/upload a photo of your device label
              </label>
              <input
                id="device-photo"
                type="file"
                accept="image/*"
                capture="environment"
                className="w-full rounded-none border border-dashed border-slate-600 bg-slate-950/70 px-4 py-4 text-base text-slate-300"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (!file) {
                    setPhotoName('');
                    setOcrStatus('');
                    return;
                  }

                  setPhotoName(file.name);
                  setOcrStatus('Reading the sticker image...');

                  try {
                    const worker = await createWorker('eng');
                    const result = await worker.recognize(file);
                    await worker.terminate();

                    const extracted = extractDeviceLabelFromText(result.data.text);
                    if (extracted) {
                      setDeviceInfo(extracted);
                      setOcrStatus(`Detected model: ${extracted}`);
                    } else {
                      setOcrStatus('No recognizable model text was found in the image.');
                    }
                  } catch (error) {
                    setOcrStatus('The image could not be processed.');
                  }
                }}
              />
              <p className="text-sm text-slate-500">Using model: {deviceInfo.trim() || 'Not provided yet'}</p>
              {photoName ? <p className="text-sm text-slate-500">Photo selected: {photoName}</p> : null}
              {ocrStatus ? <p className="text-sm text-emerald-300">{ocrStatus}</p> : null}
            </div>

            <div className="flex items-center justify-between border-t border-slate-700/80 pt-6">
              <button
                onClick={handleAnalyze}
                className="rounded-none bg-emerald-300 px-8 py-4 text-lg font-semibold text-slate-950 transition hover:bg-emerald-200"
              >
                {isAnalyzing ? 'Analyzing...' : 'Run Diagnostic'}
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-slate-900/70 p-6 shadow-2xl shadow-black/30 backdrop-blur sm:p-8">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.3em] text-fuchsia-400">
                Diagnostic terminal
              </p>
              <h2 className="mt-2 text-2xl font-semibold">Financial verdict dashboard</h2>
            </div>
            <div className="h-3 w-3 animate-pulse rounded-full bg-cyan-400" />
          </div>

          {isAnalyzing ? (
            <div className="space-y-4 rounded-2xl border border-cyan-500/20 bg-cyan-500/10 p-4 text-sm text-slate-200">
              <p className="font-semibold text-cyan-300">Translating your symptoms into repair requirements...</p>
              <div className="space-y-2">
                <div className="h-2 rounded-full bg-slate-800">
                  <div className="h-2 w-3/4 rounded-full bg-cyan-400" />
                </div>
                <div className="h-2 rounded-full bg-slate-800">
                  <div className="h-2 w-1/2 rounded-full bg-cyan-400" />
                </div>
              </div>
              <p className="text-slate-300">Matching the issue against component cost and depreciation data.</p>
            </div>
          ) : verdict ? (
            <div className="space-y-5">
              <div className={`rounded-2xl border px-4 py-3 text-2xl font-semibold ${verdictTone}`}>
                {verdict.recommendation === 'REPAIR' ? 'VERDICT: REPAIR' : 'VERDICT: REPLACE'}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-white/10 bg-slate-950/70 p-4">
                  <p className="text-sm text-slate-400">Estimated repair cost</p>
                  <p className="mt-2 text-3xl font-semibold text-white">${verdict.repairCost}</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-slate-950/70 p-4">
                  <p className="text-sm text-slate-400">Current depreciated value</p>
                  <p className="mt-2 text-3xl font-semibold text-white">${verdict.depreciatedValue}</p>
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-950/70 p-4">
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">Diagnosis</p>
                <p className="mt-2 text-lg font-medium text-slate-100">{verdict.device}</p>
                <p className="mt-3 text-base font-medium text-cyan-300">Likely issue: {verdict.problemSummary}</p>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-400">
              Your verdict will appear here after analysis.
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
