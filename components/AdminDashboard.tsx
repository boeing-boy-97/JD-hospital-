'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CalendarDays,
  Clock3,
  CheckCircle2,
  XCircle,
  LogOut,
  RefreshCw,
  Search,
  Bell,
  Menu,
  X,
} from 'lucide-react';
import { collection, doc, getDocs, limit, query as fsQuery, serverTimestamp, updateDoc } from 'firebase/firestore';
import { browserSupabase } from '@/lib/supabase-browser';
import { db, logOut } from '@/lib/firebase';
import { handleFirestoreError, OperationType } from '@/lib/firestore-errors';
import { doctors as demoDoctors, hospitals as demoHospitals, packages as demoPackages } from '@/lib/data';
import { BrandMark } from '@/components/SiteShell';

type A = {
  id: string;
  appointment_number: string;
  patient_name: string;
  appointment_date: string;
  appointment_time: string;
  status: string;
  doctors?: { name: string } | null;
  hospitals?: { name: string } | null;
};

type EnquirySummary = {
  id: string;
  reference_number: string;
  name: string;
  subject: string;
  status: string;
};

export default function AdminDashboard({
  email,
  demoMode = false,
}: {
  email: string;
  demoMode?: boolean;
}) {
  const [list, setList] = useState<A[]>([]);
  const [counts, setCounts] = useState(() =>
    demoMode
      ? {
          doctors: demoDoctors.length,
          hospitals: demoHospitals.length,
          articles: 6,
          packages: demoPackages.length,
        }
      : { doctors: 0, hospitals: 0, articles: 0, packages: 0 }
  );
  const [enquiries, setEnquiries] = useState<EnquirySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const router = useRouter();

  const fetchFirebaseAppointments = useCallback(async (): Promise<A[]> => {
    const snap = await getDocs(fsQuery(collection(db, 'appointments'), limit(100)));
    return snap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: d.id,
          appointment_number: String(x.appointmentNumber || d.id),
          patient_name: String(x.patientName || 'Patient'),
          appointment_date: String(x.appointmentDate || ''),
          appointment_time: String(x.appointmentTime || ''),
          status: String(x.status || 'pending'),
          doctors: { name: String(x.doctorName || 'Specialist') },
          hospitals: { name: String(x.hospitalName || 'JD Hospital') },
        };
      })
      .sort((a, b) => b.appointment_date.localeCompare(a.appointment_date));
  }, []);

  async function load() {
    setLoading(true);
    setError('');
    setNotice('');
    if (demoMode) {
      try {
        const rows = await fetchFirebaseAppointments();
        setList(rows);
        setCounts({
          doctors: demoDoctors.length,
          hospitals: demoHospitals.length,
          articles: 6,
          packages: demoPackages.length,
        });
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.LIST, 'appointments');
        } catch {
          // Structured diagnostic logged.
        }
        setError('Could not load appointments from Firestore.');
      } finally {
        setLoading(false);
      }
      return;
    }
    try {
      const r = await fetch('/api/admin/appointments');
      const j = (await r.json().catch(() => ({}))) as {
        appointments?: A[];
        contentCounts?: typeof counts;
        recentEnquiries?: EnquirySummary[];
        message?: string;
      };
      if (!r.ok) throw new Error(j.message || 'Could not load appointments.');
      setList(j.appointments || []);
      setCounts(j.contentCounts || { doctors: 0, hospitals: 0, articles: 0, packages: 0 });
      setEnquiries(j.recentEnquiries || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not load appointments.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    if (demoMode) {
      fetchFirebaseAppointments()
        .then((rows) => {
          if (active) setList(rows);
        })
        .catch((err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, 'appointments');
          } catch {
            // Structured diagnostic logged.
          }
          if (active) setError('Could not load appointments from Firestore.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }

    fetch('/api/admin/appointments')
      .then((r) => r.json().catch(() => ({})).then((j) => ({ ok: r.ok, j })))
      .then(({ ok, j }) => {
        if (!active) return;
        if (!ok) throw new Error(j.message || 'Could not load appointments.');
        setList(j.appointments || []);
        setCounts(j.contentCounts || { doctors: 0, hospitals: 0, articles: 0, packages: 0 });
        setEnquiries(j.recentEnquiries || []);
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : 'Could not load appointments.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [demoMode, fetchFirebaseAppointments]);

  async function update(id: string, status: string) {
    const before = list;
    setError('');
    setNotice('');
    setList((x) => x.map((a) => (a.id === id ? { ...a, status } : a)));
    if (demoMode) {
      try {
        await updateDoc(doc(db, 'appointments', id), {
          status,
          updatedAt: serverTimestamp(),
        });
        setNotice(`Updated ${id} to ${status}.`);
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.UPDATE, `appointments/${id}`);
        } catch {
          // Structured diagnostic logged.
        }
        setList(before);
        setError('The appointment could not be updated. Please retry.');
      }
      return;
    }
    const r = await fetch('/api/admin/appointments', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    if (!r.ok) {
      setList(before);
      setError('The appointment could not be updated. Please retry.');
    }
  }

  async function saveSchedule(a: A) {
    setError('');
    setNotice('');
    if (demoMode) {
      try {
        await updateDoc(doc(db, 'appointments', a.id), {
          status: a.status,
          appointmentDate: a.appointment_date,
          appointmentTime: String(a.appointment_time).slice(0, 5),
          updatedAt: serverTimestamp(),
        });
        setNotice(`Saved schedule for ${a.appointment_number}.`);
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.UPDATE, `appointments/${a.id}`);
        } catch {
          // Structured diagnostic logged.
        }
        setError('The new appointment time could not be saved.');
      }
      return;
    }
    const r = await fetch('/api/admin/appointments', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: a.id,
        status: a.status,
        date: a.appointment_date,
        time: String(a.appointment_time).slice(0, 5),
      }),
    });
    if (!r.ok) setError('The new appointment time could not be saved.');
  }

  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const metrics = [
    ['Today', list.filter((x) => x.appointment_date === today).length, CalendarDays],
    ['Pending', list.filter((x) => x.status === 'pending').length, Clock3],
    ['Confirmed', list.filter((x) => x.status === 'confirmed').length, CheckCircle2],
    ['Completed', list.filter((x) => x.status === 'completed').length, CheckCircle2],
    ['Cancelled', list.filter((x) => x.status === 'cancelled').length, XCircle],
  ];
  const filtered = useMemo(
    () =>
      list.filter((x) =>
        (x.appointment_number + x.patient_name + (x.doctors?.name || ''))
          .toLowerCase()
          .includes(query.toLowerCase())
      ),
    [list, query]
  );

  return (
    <div className="admin-layout" id="dashboard">
      <aside className={`admin-sidebar ${menuOpen ? 'open' : ''}`}>
        <div className="admin-brand">
          <BrandMark />
          <b>
            JD Hospital<small>Operations</small>
          </b>
        </div>
        <nav>
          {[
            ['Overview', '#dashboard'],
            ['Appointments', '#appointments'],
            ['Doctor & Staff Portal', '/staff'],
            ['Content manager', '/admin/content'],
            ['Patient portal', '/auth'],
            ['Public website', '/'],
          ].map(([x, href], i) => (
            <Link
              className={i === 1 ? 'active' : ''}
              href={href}
              key={x}
              onClick={() => setMenuOpen(false)}
            >
              {x}
            </Link>
          ))}
        </nav>
        <button
          className="admin-user"
          onClick={async () => {
            await logOut().catch(() => undefined);
            await browserSupabase()?.auth.signOut().catch(() => undefined);
            router.replace('/admin/login');
            router.refresh();
          }}
        >
          <span>{email[0]?.toUpperCase()}</span>
          <b>
            {email}
            <small>Sign out</small>
          </b>
          <LogOut />
        </button>
      </aside>
      <main className="admin-content">
        <header className="admin-top">
          <button
            className="icon-button"
            aria-label={menuOpen ? 'Close admin menu' : 'Open admin menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? <X /> : <Menu />}
          </button>
          <div>
            <span className="eyebrow">Care operations</span>
            <h1>Appointments</h1>
          </div>
          <div className="admin-top-actions">
            <button
              className="icon-button"
              aria-label="View recent enquiries"
              onClick={() =>
                document.getElementById('admin-enquiries')?.scrollIntoView({ behavior: 'smooth' })
              }
            >
              <Bell />
            </button>
            <button className="btn btn-secondary" onClick={load}>
              <RefreshCw /> Refresh
            </button>
          </div>
        </header>

        {demoMode && (
          <div className="notice" style={{ marginTop: 18 }}>
            <strong>Live Firebase Workspace:</strong> Signed in as {email}. Synchronised with live
            patient bookings in Firestore. For full patient contact details and staff roster
            controls, open the{' '}
            <Link href="/staff" className="auth-inline-link">
              Doctor &amp; Staff Portal
            </Link>
            .
          </div>
        )}
        {notice && (
          <div className="auth-success" role="status" style={{ marginTop: 14 }}>
            <CheckCircle2 size={18} />
            <span>{notice}</span>
          </div>
        )}

        <section className="admin-metrics">
          {metrics.map(([label, n, I]: any) => (
            <div className="admin-metric" key={label}>
              <I />
              <span>{label}</span>
              <strong>{loading ? '—' : n}</strong>
            </div>
          ))}
        </section>
        <section className="admin-table-card" id="appointments">
          <div className="admin-table-head">
            <div>
              <h2>Upcoming appointments</h2>
              <p>Patient information is visible only to authorised staff.</p>
            </div>
            <div className="input-icon">
              <Search />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search appointments"
              />
            </div>
          </div>
          {error && (
            <div className="form-error">
              {error} <button onClick={load}>Try again</button>
            </div>
          )}
          {loading ? (
            <div className="dashboard-skeleton">
              <span />
              <span />
              <span />
              <span />
            </div>
          ) : filtered.length ? (
            <div className="responsive-table">
              <table>
                <thead>
                  <tr>
                    <th>Appointment</th>
                    <th>Patient</th>
                    <th>Doctor / hospital</th>
                    <th>Date &amp; time</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((a) => (
                    <tr key={a.id}>
                      <td>
                        <strong>{a.appointment_number}</strong>
                      </td>
                      <td>{a.patient_name}</td>
                      <td>
                        {a.doctors?.name || 'Not assigned'}
                        <small>{a.hospitals?.name || 'Hospital pending'}</small>
                      </td>
                      <td>
                        <div className="admin-reschedule">
                          <input
                            aria-label={`Date for ${a.appointment_number}`}
                            type="date"
                            value={a.appointment_date}
                            onChange={(e) =>
                              setList((x) =>
                                x.map((r) =>
                                  r.id === a.id ? { ...r, appointment_date: e.target.value } : r
                                )
                              )
                            }
                          />
                          <input
                            aria-label={`Time for ${a.appointment_number}`}
                            type="time"
                            value={String(a.appointment_time).slice(0, 5)}
                            onChange={(e) =>
                              setList((x) =>
                                x.map((r) =>
                                  r.id === a.id ? { ...r, appointment_time: e.target.value } : r
                                )
                              )
                            }
                          />
                          <button onClick={() => saveSchedule(a)}>Save</button>
                        </div>
                      </td>
                      <td>
                        <span className={`status-pill ${a.status}`}>{a.status}</span>
                      </td>
                      <td>
                        <select
                          aria-label={`Update ${a.appointment_number} status`}
                          value={a.status}
                          onChange={(e) => update(a.id, e.target.value)}
                        >
                          <option value="pending">Pending</option>
                          <option value="confirmed">Confirm</option>
                          <option value="completed">Complete</option>
                          <option value="cancelled">Cancel</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty compact">
              <CalendarDays />
              <h3>No upcoming appointments</h3>
              <p>New appointments will appear here automatically.</p>
            </div>
          )}
        </section>
        <section className="admin-secondary-grid">
          <div className="admin-table-card">
            <div className="admin-table-head">
              <div>
                <h2>Content overview</h2>
                <p>Published and draft records.</p>
              </div>
            </div>
            <div className="content-counts">
              {Object.entries(counts).map(([label, value]) => (
                <div key={label}>
                  <strong>{value}</strong>
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="admin-table-card" id="admin-enquiries">
            <div className="admin-table-head">
              <div>
                <h2>Recent enquiries</h2>
                <p>Latest patient and service enquiries.</p>
              </div>
            </div>
            {enquiries.length ? (
              <ul className="enquiry-list">
                {enquiries.map((e) => (
                  <li key={e.id}>
                    <div>
                      <strong>{e.subject}</strong>
                      <small>
                        {e.reference_number || 'Awaiting reference'} · {e.name}
                      </small>
                    </div>
                    <span className="status-pill pending">{e.status}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="empty compact">No recent enquiries.</div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
