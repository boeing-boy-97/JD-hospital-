'use client';

import { useEffect, useMemo, useState } from 'react';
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
} from 'lucide-react';
import { browserSupabase } from '@/lib/supabase-browser';
import { logOut } from '@/lib/firebase';
import { BrandMark } from '@/components/SiteShell';
import { doctors as demoDoctors, hospitals as demoHospitals, packages as demoPackages } from '@/lib/data';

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

function buildDemoAppointments(): A[] {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  return [
    {
      id: 'demo-apt-1',
      appointment_number: 'APT-2026-004821',
      patient_name: 'Aarav Deshmukh',
      appointment_date: today,
      appointment_time: '10:30',
      status: 'confirmed',
      doctors: { name: demoDoctors[0]?.name || 'Dr. Ananya Rao' },
      hospitals: { name: demoHospitals[0]?.name || 'JD Hospital Nagpur' },
    },
    {
      id: 'demo-apt-2',
      appointment_number: 'APT-2026-004822',
      patient_name: 'Meera Kulkarni',
      appointment_date: today,
      appointment_time: '11:30',
      status: 'pending',
      doctors: { name: demoDoctors[1]?.name || 'Dr. Vikram Sethi' },
      hospitals: { name: demoHospitals[1]?.name || 'JD Hospital Pune' },
    },
    {
      id: 'demo-apt-3',
      appointment_number: 'APT-2026-004823',
      patient_name: 'Rohan Joshi',
      appointment_date: today,
      appointment_time: '14:00',
      status: 'completed',
      doctors: { name: demoDoctors[2]?.name || 'Dr. Kavita Nair' },
      hospitals: { name: demoHospitals[2]?.name || 'JD Hospital Mumbai' },
    },
  ];
}

export default function AdminDashboard({
  email,
  demoMode = false,
}: {
  email: string;
  demoMode?: boolean;
}) {
  const [list, setList] = useState<A[]>(() => (demoMode ? buildDemoAppointments() : []));
  const [counts, setCounts] = useState(() =>
    demoMode
      ? {
          doctors: demoDoctors.length,
          hospitals: demoHospitals.length,
          articles: 3,
          packages: demoPackages.length,
        }
      : { doctors: 0, hospitals: 0, articles: 0, packages: 0 }
  );
  const [enquiries, setEnquiries] = useState<any[]>(() =>
    demoMode
      ? [
          {
            id: 'enq-1',
            reference_number: 'ENQ-2026-10421',
            name: 'Priya Sharma',
            subject: 'Preventive checkup scheduling',
            status: 'pending',
          },
          {
            id: 'enq-2',
            reference_number: 'ENQ-2026-10422',
            name: 'Nikhil Verma',
            subject: 'Cashless insurance desk query',
            status: 'pending',
          },
        ]
      : []
  );
  const [loading, setLoading] = useState(!demoMode);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const router = useRouter();

  async function load() {
    setLoading(true);
    setError('');
    if (demoMode) {
      setList(buildDemoAppointments());
      setCounts({
        doctors: demoDoctors.length,
        hospitals: demoHospitals.length,
        articles: 3,
        packages: demoPackages.length,
      });
      setEnquiries([
        {
          id: 'enq-1',
          reference_number: 'ENQ-2026-10421',
          name: 'Priya Sharma',
          subject: 'Preventive checkup scheduling',
          status: 'pending',
        },
        {
          id: 'enq-2',
          reference_number: 'ENQ-2026-10422',
          name: 'Nikhil Verma',
          subject: 'Cashless insurance desk query',
          status: 'pending',
        },
      ]);
      setLoading(false);
      return;
    }
    try {
      const r = await fetch('/api/admin/appointments');
      const j = await r.json();
      if (!r.ok) throw new Error(j.message);
      setList(j.appointments || []);
      setCounts(j.contentCounts || { doctors: 0, hospitals: 0, articles: 0, packages: 0 });
      setEnquiries(j.recentEnquiries || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (demoMode) return;
    let active = true;
    fetch('/api/admin/appointments')
      .then((r) => r.json().then((j) => ({ ok: r.ok, j })))
      .then(({ ok, j }) => {
        if (!active) return;
        if (!ok) throw new Error(j.message);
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
  }, [demoMode]);

  async function update(id: string, status: string) {
    const before = list;
    setList((x) => x.map((a) => (a.id === id ? { ...a, status } : a)));
    if (demoMode) return;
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
    if (demoMode) return;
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
    <div className="admin-layout">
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
            <a className={i === 1 ? 'active' : ''} href={href} key={x}>
              {x}
            </a>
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
            aria-label="Open admin menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <Menu />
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
            <strong>Firebase Auth active:</strong> Signed in as {email}. Displaying demonstration
            operational records while Supabase is not configured.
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
