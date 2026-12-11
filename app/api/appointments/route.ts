import { NextResponse } from 'next/server';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import { adminClient } from '@/lib/supabase';
import firebaseConfig from '@/firebase-applet-config.json';

const schema = z.object({
  idempotency_key: z.string().uuid(),
  full_name: z.string().trim().min(2).max(100),
  mobile: z.preprocess(
    (v) => (typeof v === 'string' ? v.replace(/[\s-]/g, '') : v),
    z.string().regex(/^(?:\+91)?[6-9]\d{9}$/, 'Enter a valid Indian 10-digit mobile number.')
  ),
  email: z.string().email().optional().or(z.literal('')),
  hospital: z.string().min(1),
  specialty: z.string().optional(),
  doctor: z.string().min(1),
  consultation_type: z.enum(['In-person', 'Video consultation']),
  date: z.string().date(),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  dob: z.string().date().optional().or(z.literal('')),
  gender: z.string().max(30).optional(),
  reason: z.string().trim().max(1000).optional(),
  preferred_language: z.string().max(40).optional(),
});

const attempts = new Map<string, { n: number; t: number }>();

async function verifyFirebaseSession(req: Request): Promise<{ uid: string; email: string } | null> {
  const authHeader = req.headers.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const idToken = match?.[1]?.trim();
  if (!idToken || !firebaseConfig.apiKey) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        cache: 'no-store',
      }
    );
    if (!res.ok) return null;
    const payload = (await res.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean; disabled?: boolean }>;
    };
    const account = payload.users?.[0];
    if (!account?.localId || !account.email || !account.emailVerified || account.disabled) {
      return null;
    }
    return { uid: account.localId, email: account.email };
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] || 'local';
  const now = Date.now();
  const rate = attempts.get(ip);
  if (rate && now - rate.t < 60_000 && rate.n >= 8) {
    return NextResponse.json(
      { message: 'Too many booking attempts. Please wait a minute and try again.' },
      { status: 429 }
    );
  }
  attempts.set(ip, !rate || now - rate.t >= 60_000 ? { n: 1, t: now } : { n: rate.n + 1, t: rate.t });

  try {
    const data = schema.parse(await req.json());

    const verifiedUser = await verifyFirebaseSession(req);
    if (!verifiedUser) {
      return NextResponse.json(
        { message: 'Please sign in on the Patient Portal before booking an appointment.' },
        { status: 401 }
      );
    }

    const selected = new Date(`${data.date}T${data.time}:00+05:30`);
    if (selected.getTime() <= Date.now()) {
      return NextResponse.json({ message: 'Please choose a future appointment time.' }, { status: 422 });
    }

    const db = adminClient();
    if (db) {
      const { data: result, error } = await db.rpc('book_appointment', {
        p_idempotency_key: data.idempotency_key,
        p_patient_name: data.full_name,
        p_patient_phone: data.mobile,
        p_patient_email: data.email || verifiedUser.email,
        p_dob: data.dob || null,
        p_gender: data.gender || null,
        p_hospital: data.hospital,
        p_specialty: data.specialty || null,
        p_doctor: data.doctor,
        p_date: data.date,
        p_time: data.time,
        p_consultation: data.consultation_type,
        p_reason: data.reason || null,
        p_language: data.preferred_language || 'English',
      });
      if (error) {
        const unavailable = error.message.includes('SLOT_UNAVAILABLE');
        return NextResponse.json(
          {
            message: unavailable
              ? 'That time was just booked. Please choose another available slot.'
              : 'We could not complete your booking. Please try again.',
          },
          { status: unavailable ? 409 : 400 }
        );
      }
      const row = result?.[0];
      return NextResponse.json({
        appointmentId: row.appointment_number,
        accessToken: row.access_token,
        patientUid: verifiedUser.uid,
        details: {
          patient: data.full_name,
          date: data.date,
          time: data.time,
          consultation: data.consultation_type,
        },
      });
    }

    const appointmentId = `APT-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 900000) + 100000)}`;
    return NextResponse.json({
      appointmentId,
      accessToken: randomUUID(),
      patientUid: verifiedUser.uid,
      details: {
        patient: data.full_name,
        date: data.date,
        time: data.time,
        consultation: data.consultation_type,
      },
    });
  } catch (e) {
    const message =
      e instanceof z.ZodError
        ? e.issues[0]?.message
        : 'We could not submit your request. Please check your details.';
    return NextResponse.json({ message }, { status: 400 });
  }
}
