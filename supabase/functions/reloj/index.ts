// Recibe los datos del reloj que envía la app HC Webhook (Health Connect → aquí)
// y guarda pasos, sueño y pulso de Alejandro en la tabla salud.
// Se protege con una clave secreta en la dirección: .../functions/v1/reloj?k=CLAVE
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.119.0";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

type Reg = { tipo: string; inicio: string; fin: string; valor: number | null };

const TIPOS: Record<string, string> = {
  steps: "steps", step: "steps", pasos: "steps",
  sleep: "sleep", sleep_session: "sleep", sleep_sessions: "sleep",
  heart_rate: "heart_rate", heartrate: "heart_rate", heart_rates: "heart_rate",
  resting_heart_rate: "resting_heart_rate", restingheartrate: "resting_heart_rate",
};

const fecha = (v: unknown) => {
  if (v == null) return null;
  const d = typeof v === "number" ? new Date(v > 1e12 ? v : v * 1000) : new Date(String(v));
  return isNaN(d.getTime()) ? null : d.toISOString();
};
const num = (...vs: unknown[]) => { for (const v of vs) { const n = Number(v); if (v != null && v !== "" && !isNaN(n)) return n } return null };

function leer(tipo: string, r: any): Reg[] {
  const inicio = fecha(r.start_time ?? r.startTime ?? r.start ?? r.time ?? r.timestamp ?? r.date);
  const fin = fecha(r.end_time ?? r.endTime ?? r.end) ?? inicio;
  // pulso con muestras dentro de un registro
  const muestras = r.samples ?? r.heart_rate_samples;
  if (tipo === "heart_rate" && Array.isArray(muestras)) {
    return muestras.flatMap((m: any) => {
      const t = fecha(m.time ?? m.timestamp ?? m.start_time); const v = num(m.bpm, m.beats_per_minute, m.beatsPerMinute, m.value);
      return t && v != null ? [{ tipo, inicio: t, fin: t, valor: v }] : [];
    });
  }
  if (!inicio || !fin) return [];
  const valor = tipo === "sleep" ? null : num(r.count, r.steps, r.bpm, r.beats_per_minute, r.beatsPerMinute, r.value);
  if (tipo !== "sleep" && valor == null) return [];
  return [{ tipo, inicio, fin, valor }];
}

Deno.serve(async (req) => {
  const clave = Deno.env.get("RELOJ_KEY");
  const k = new URL(req.url).searchParams.get("k");
  if (!clave || k !== clave) return new Response("no autorizado", { status: 401 });
  if (req.method !== "POST") return new Response("ok");

  let payload: any;
  try { payload = await req.json() } catch { return new Response("JSON no válido", { status: 400 }) }
  await sb.from("reloj_crudo").insert({ payload });

  const regs: Reg[] = [];
  for (const [nombre, valor] of Object.entries(payload ?? {})) {
    const tipo = TIPOS[nombre.toLowerCase().replace(/[^a-z_]/g, "")];
    if (!tipo || !Array.isArray(valor)) continue;
    for (const r of valor) regs.push(...leer(tipo, r));
  }
  if (regs.length) {
    const { error } = await sb.from("reloj_registros").upsert(regs, { onConflict: "tipo,inicio,fin" });
    if (error) return new Response("error al guardar: " + error.message, { status: 500 });
    const dias = [...new Set(regs.map(r => new Date(r.tipo === "sleep" ? r.fin : r.inicio).toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" })))];
    const { error: e2 } = await sb.rpc("recalcular_salud", { dias });
    if (e2) return new Response("error al calcular: " + e2.message, { status: 500 });
  }
  return new Response(JSON.stringify({ ok: true, registros: regs.length }), { headers: { "Content-Type": "application/json" } });
});
