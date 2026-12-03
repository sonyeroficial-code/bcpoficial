/**
 * SONYER GLOBAL - modo sin token de Firebase.
 * Las apps usan únicamente la publishable key pública de Supabase.
 * Debe desplegarse con verify_jwt=false.
 *
 * AVISO: una publishable key no es un secreto. La seguridad de esta función
 * depende de permitir solo acciones concretas, validar todos los datos y
 * aplicar límites por instalación/IP. La clave secreta de Supabase permanece
 * únicamente en Edge Function Secrets.
 */
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || 'https://zsbtgznbqsbkqbpfnume.supabase.co'
const SUPABASE_SECRET = Deno.env.get('SONYER_SUPABASE_SECRET_KEY') || ''
const EXPECTED_API_KEY = 'sb_publishable__R2O4H6CNwKvWJh3Zczu3A_Jr4fnITf'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' },
  })
}

async function database(path: string, method = 'GET', data?: unknown): Promise<unknown> {
  if (!SUPABASE_SECRET) throw new Error('Falta SONYER_SUPABASE_SECRET_KEY en Edge Function Secrets.')
  const res = await fetch(SUPABASE_URL + '/rest/v1/' + path, {
    method,
    headers: {
      apikey: SUPABASE_SECRET,
      'Content-Type': 'application/json',
      Prefer: method === 'POST'
        ? (path.startsWith('rpc/') ? 'return=representation' : 'resolution=merge-duplicates,return=minimal')
        : 'return=representation',
    },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  })
  if (!res.ok) throw new Error('Error de base de datos (' + res.status + ')')
  if (res.status === 204 || res.headers.get('content-length') === '0') return null
  return await res.json().catch(() => null)
}

function cleanPhone(value: unknown): string {
  let digits = String(value || '').replace(/\D/g, '')
  if (digits.length === 11 && digits.startsWith('51')) digits = digits.slice(2)
  return /^9\d{8}$/.test(digits) ? digits : ''
}

function bounded(value: unknown, max: number): string {
  return String(value ?? '').trim().slice(0, max)
}

function publicActor(req: Request, body: Record<string, unknown>): string {
  const client = bounded(body.client_id, 80)
  const safeClient = /^[a-zA-Z0-9_-]{12,80}$/.test(client) ? client : 'unknown'
  const forwarded = bounded(req.headers.get('x-forwarded-for'), 120).split(',')[0].trim()
  const ip = forwarded || bounded(req.headers.get('cf-connecting-ip'), 80) || 'no-ip'
  return 'public:' + safeClient + ':' + ip
}

async function allowedByQuota(actor: string, operation: string, limit: number): Promise<boolean> {
  const result = await database('rpc/sonyer_take_quota', 'POST', {
    p_uid: actor,
    p_kind: operation,
    p_max: limit,
  })
  return result === true
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (req.method !== 'POST') return json({ ok: false, error: 'Método no permitido' }, 405)

  const apiKey = req.headers.get('apikey') || ''
  if (apiKey !== EXPECTED_API_KEY) {
    return json({ ok: false, error: 'Key pública inválida' }, 401)
  }

  const length = Number(req.headers.get('content-length') || 0)
  if (length > 250_000) return json({ ok: false, error: 'Solicitud demasiado grande' }, 413)

  try {
    const raw = await req.text()
    if (raw.length > 250_000) return json({ ok: false, error: 'Solicitud demasiado grande' }, 413)

    let body: Record<string, unknown>
    try {
      body = JSON.parse(raw)
    } catch {
      return json({ ok: false, error: 'JSON inválido' }, 400)
    }

    const action = bounded(body.action, 30)
    const phone = cleanPhone(body.phone)
    const actor = publicActor(req, body)

    if (action === 'lookup') {
      if (!phone) return json({ ok: false, error: 'Número inválido' }, 400)
      if (!(await allowedByQuota(actor, 'lookup', 750))) {
        return json({ ok: false, error: 'Límite diario de consultas alcanzado' }, 429)
      }
      const params = new URLSearchParams({
        select: 'phone,name,destino',
        phone: 'eq.' + phone,
        limit: '1',
      })
      const result = await database('contacts?' + params) as Array<Record<string, string>> | null
      return json({ ok: true, contact: result?.[0] || null })
    }

    if (action === 'save-contact') {
      if (!phone) return json({ ok: false, error: 'Número inválido' }, 400)
      const name = bounded(body.name, 160)
      if (name.length < 2) return json({ ok: false, error: 'Nombre inválido' }, 400)
      if (!(await allowedByQuota(actor, 'save-contact', 200))) {
        return json({ ok: false, error: 'Límite diario de contactos alcanzado' }, 429)
      }
      const destino = bounded(body.destino, 80) || 'Yape'
      await database('contacts?on_conflict=phone', 'POST', [{ phone, name, destino }])
      return json({ ok: true, saved: 'contact', phone })
    }

    if (action === 'lookup-qr') {
      const firebaseId = bounded(body.firebase_id, 180)
      if (!/^qr_[a-f0-9]{64}$/.test(firebaseId)) {
        return json({ ok: false, error: 'Identificador de QR inválido' }, 400)
      }
      if (!(await allowedByQuota(actor, 'lookup-qr', 750))) {
        return json({ ok: false, error: 'Límite diario de consultas QR alcanzado' }, 429)
      }
      const params = new URLSearchParams({
        select: 'phone,name,destino',
        firebase_id: 'eq.' + firebaseId,
        limit: '1',
      })
      const result = await database('qrs?' + params) as Array<Record<string, string>> | null
      const row = result?.[0]
      return json({
        ok: true,
        contact: row ? {
          phone: cleanPhone(row.phone),
          name: bounded(row.name, 160),
          destino: bounded(row.destino, 80),
        } : null,
      })
    }

    if (action === 'save-qr') {
      const qr = bounded(body.qr, 200_000)
      const firebaseId = bounded(body.firebase_id, 180)
      if (!qr || !/^qr_[a-f0-9]{64}$/.test(firebaseId)) {
        return json({ ok: false, error: 'Código QR o identificador inválido' }, 400)
      }
      if (!(await allowedByQuota(actor, 'save-qr', 100))) {
        return json({ ok: false, error: 'Límite diario de QR alcanzado' }, 429)
      }
      const name = bounded(body.name, 160)
      if (!phone || name.length < 2) {
        return json({ ok: false, error: 'Nombre o celular inválido' }, 400)
      }
      const destino = bounded(body.destino, 80) || 'Yape'
      await database('contacts?on_conflict=phone', 'POST', [{ phone, name, destino }])
      await database('qrs?on_conflict=firebase_id', 'POST', [{
        firebase_id: firebaseId,
        qr,
        phone,
        name,
        destino,
        firebase_data: { source: 'sonyer-public-key', qr, phone },
      }])
      return json({ ok: true, saved: 'qr', firebase_id: firebaseId, updated: true })
    }

    return json({ ok: false, error: 'Acción desconocida' }, 400)
  } catch (error) {
    const message = String(error instanceof Error ? error.message : error)
    console.error('SONYER GLOBAL public API failed', message.replace(/sb_secret_\S+/g, '[redacted]'))
    return json({ ok: false, error: 'No se pudo completar la operación en el servidor.' }, 503)
  }
})

