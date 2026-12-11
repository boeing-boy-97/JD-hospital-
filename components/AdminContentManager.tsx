'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Plus, RefreshCw, Trash2, X, Save } from 'lucide-react';
import { doctors as demoDoctors, hospitals as demoHospitals, specialties as demoSpecialties } from '@/lib/data';

const entities = ['doctors', 'hospitals', 'specialties', 'articles', 'videos', 'jobs', 'faqs'] as const;
type Entity = (typeof entities)[number];
type RecordRow = {
  id: string;
  name?: string;
  title?: string;
  question?: string;
  slug?: string;
  status: string;
  designation?: string;
  city?: string;
  category?: string;
  department?: string;
  author?: string;
};

const DEMO_ARTICLES: RecordRow[] = [
  { id: 'art-1', title: 'Understanding preventive health checks', slug: 'understanding-preventive-health-checks', author: 'Dr Ananya Rao', status: 'published' },
  { id: 'art-2', title: 'Preparing for a specialist visit', slug: 'preparing-for-a-specialist-visit', author: 'Dr Vikram Mehta', status: 'published' },
  { id: 'art-3', title: 'Supporting recovery at home', slug: 'supporting-recovery-at-home', author: 'Dr Meera Kulkarni', status: 'published' },
  { id: 'art-4', title: 'Recognising early stroke symptoms (BE FAST)', slug: 'recognising-early-stroke-symptoms', author: 'Dr Harshvardhan Joshi', status: 'published' },
  { id: 'art-5', title: 'Protecting kidney health when managing diabetes', slug: 'protecting-kidney-health-with-diabetes', author: 'Dr Rohan Iyer', status: 'published' },
  { id: 'art-6', title: 'When persistent joint stiffness needs orthopaedic evaluation', slug: 'when-joint-stiffness-needs-orthopaedic-review', author: 'Dr Siddharth Verma', status: 'published' },
];

const DEMO_VIDEOS: RecordRow[] = [
  { id: 'vid-1', title: 'Preparing for a cardiology consultation & ECG review', slug: 'preparing-for-a-heart-consultation', category: 'Cardiac Sciences', status: 'published' },
  { id: 'vid-2', title: 'When knee or hip stiffness needs orthopaedic attention', slug: 'understanding-joint-pain', category: 'Orthopaedics', status: 'published' },
  { id: 'vid-3', title: 'Making annual preventive blood panels meaningful', slug: 'preventive-health-conversations', category: 'Preventive Care', status: 'published' },
  { id: 'vid-4', title: 'BE FAST: Recognising early stroke symptoms at home', slug: 'recognising-stroke-signs', category: 'Neurosciences', status: 'published' },
  { id: 'vid-5', title: 'What to expect before a diagnostic GI endoscopy', slug: 'digestive-health-and-endoscopy', category: 'Gastroenterology', status: 'published' },
  { id: 'vid-6', title: 'Evaluating persistent breathlessness and sleep fatigue', slug: 'sleep-apnoea-and-lung-health', category: 'Pulmonology', status: 'published' },
];

const DEMO_JOBS: RecordRow[] = [
  { id: 'job-1', title: 'Staff Nurse — Critical Care ICU', slug: 'staff-nurse-critical-care', department: 'Nursing', status: 'published' },
  { id: 'job-2', title: 'Patient Experience Coordinator', slug: 'patient-experience-executive', department: 'Patient Services', status: 'published' },
  { id: 'job-3', title: 'Senior MRI & CT Technologist', slug: 'radiology-mri-technologist', department: 'Radiology & Imaging', status: 'published' },
];

const DEMO_FAQS: RecordRow[] = [
  { id: 'faq-1', question: 'Do I need to sign in before booking an appointment?', category: 'Appointments', status: 'published' },
  { id: 'faq-2', question: 'How do I check my appointment confirmation status?', category: 'Appointments', status: 'published' },
  { id: 'faq-3', question: 'Which campuses have 24/7 emergency trauma care?', category: 'Emergency', status: 'published' },
];

function getDemoRecords(entity: Entity): RecordRow[] {
  if (entity === 'doctors') {
    return demoDoctors.map((d, i) => ({
      id: `doc-${i + 1}`,
      name: d.name,
      slug: d.slug,
      designation: d.designation,
      status: 'published',
    }));
  }
  if (entity === 'hospitals') {
    return demoHospitals.map((h, i) => ({
      id: `hosp-${i + 1}`,
      name: h.name,
      slug: h.slug,
      city: h.city,
      status: 'published',
    }));
  }
  if (entity === 'specialties') {
    return demoSpecialties.map((s, i) => ({
      id: `spec-${i + 1}`,
      name: s.name,
      slug: s.slug,
      status: 'published',
    }));
  }
  if (entity === 'articles') return DEMO_ARTICLES;
  if (entity === 'videos') return DEMO_VIDEOS;
  if (entity === 'jobs') return DEMO_JOBS;
  if (entity === 'faqs') return DEMO_FAQS;
  return [];
}

export default function AdminContentManager({ demoMode = false }: { demoMode?: boolean }) {
  const [entity, setEntity] = useState<Entity>('doctors');
  const [records, setRecords] = useState<RecordRow[]>(() =>
    demoMode ? getDemoRecords('doctors') : []
  );
  const [loading, setLoading] = useState(!demoMode);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<Partial<RecordRow> | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  async function load(type = entity) {
    setLoading(true);
    setError('');
    setConfirmDeleteId(null);
    if (demoMode) {
      setRecords(getDemoRecords(type));
      setLoading(false);
      return;
    }
    try {
      const r = await fetch(`/api/admin/content?entity=${type}`);
      const j = (await r.json().catch(() => ({}))) as { records?: RecordRow[]; message?: string };
      if (!r.ok) throw new Error(j.message || 'Unable to load content.');
      setRecords(j.records || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load content.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (demoMode) return;
    let active = true;
    fetch(`/api/admin/content?entity=${entity}`)
      .then((r) => r.json().catch(() => ({})).then((j) => ({ r, j })))
      .then(({ r, j }) => {
        if (!active) return;
        if (!r.ok) throw new Error(j.message || 'Unable to load content.');
        setRecords(j.records || []);
      })
      .catch((e) => active && setError(e instanceof Error ? e.message : 'Unable to load content.'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [entity, demoMode]);

  const label = (r: Partial<RecordRow>) => r.name || r.title || r.question || 'Untitled';

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setError('');
    if (demoMode) {
      if (editing.id) {
        setRecords((prev) => prev.map((r) => (r.id === editing.id ? { ...r, ...editing } as RecordRow : r)));
      } else {
        setRecords((prev) => [
          { ...editing, id: `local-${Date.now()}`, status: editing.status || 'draft' } as RecordRow,
          ...prev,
        ]);
      }
      setEditing(null);
      return;
    }
    const method = editing.id ? 'PATCH' : 'POST';
    const r = await fetch('/api/admin/content', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...editing, entity }),
    });
    const j = (await r.json().catch(() => ({}))) as { message?: string };
    if (!r.ok) {
      setError(j.message || 'Could not save record.');
      return;
    }
    setEditing(null);
    await load();
  }

  async function remove(id: string) {
    setConfirmDeleteId(null);
    if (demoMode) {
      setRecords((x) => x.filter((r) => r.id !== id));
      return;
    }
    const r = await fetch('/api/admin/content', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entity, id }),
    });
    const j = (await r.json().catch(() => ({}))) as { message?: string };
    if (!r.ok) {
      setError(j.message || 'Could not delete record.');
      return;
    }
    setRecords((x) => x.filter((r) => r.id !== id));
  }

  async function status(row: RecordRow, value: string) {
    const before = records;
    setRecords((x) => x.map((r) => (r.id === row.id ? { ...r, status: value } : r)));
    if (demoMode) return;
    const r = await fetch('/api/admin/content', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entity, id: row.id, status: value }),
    });
    if (!r.ok) {
      setRecords(before);
      setError('Could not update publication status.');
    }
  }

  const nameField =
    entity === 'faqs' ? 'question' : ['articles', 'videos', 'jobs'].includes(entity) ? 'title' : 'name';

  return (
    <div className="admin-content-page">
      <header>
        <div>
          <Link href="/admin" className="quick-link">
            <ArrowLeft /> Dashboard
          </Link>
          <span className="eyebrow">Content operations</span>
          <h1>Manage clinical content</h1>
          <p>
            {demoMode
              ? 'Firebase Admin Workspace · Review and edit active clinical directory catalogues.'
              : 'Changes are stored in Supabase and published records appear on the public website.'}
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setEditing({ status: 'draft' })}>
          <Plus /> New record
        </button>
      </header>
      <nav className="admin-tabs" aria-label="Content types">
        {entities.map((x) => (
          <button
            className={entity === x ? 'active' : ''}
            onClick={() => {
              setEntity(x);
              setError('');
              setConfirmDeleteId(null);
              if (demoMode) {
                setRecords(getDemoRecords(x));
                setLoading(false);
              } else {
                setLoading(true);
              }
            }}
            key={x}
          >
            {x}
          </button>
        ))}
      </nav>
      <section className="admin-table-card">
        <div className="admin-table-head">
          <div>
            <h2>{entity[0].toUpperCase() + entity.slice(1)}</h2>
            <p>{records.length} records</p>
          </div>
          <button className="btn btn-secondary" onClick={() => load()}>
            <RefreshCw /> Refresh
          </button>
        </div>
        {error && <div className="form-error">{error}</div>}
        {loading ? (
          <div className="dashboard-skeleton">
            <span />
            <span />
            <span />
          </div>
        ) : records.length ? (
          <div className="responsive-table">
            <table>
              <thead>
                <tr>
                  <th>Record</th>
                  <th>Slug / details</th>
                  <th>Publication</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {records.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <strong>{label(row)}</strong>
                    </td>
                    <td>{row.slug || row.category || row.city || row.department || row.author || '—'}</td>
                    <td>
                      <select
                        aria-label={`Publication status for ${label(row)}`}
                        value={row.status}
                        onChange={(e) => status(row, e.target.value)}
                      >
                        <option value="draft">Draft</option>
                        <option value="published">Published</option>
                        <option value="archived">Archived</option>
                      </select>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button type="button" onClick={() => setEditing(row)}>Edit</button>
                        {confirmDeleteId === row.id ? (
                          <>
                            <button type="button" className="danger" onClick={() => remove(row.id)}>
                              Confirm
                            </button>
                            <button type="button" onClick={() => setConfirmDeleteId(null)}>
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button type="button" className="danger" onClick={() => setConfirmDeleteId(row.id)}>
                            <Trash2 /> Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty compact">
            <h3>No {entity} yet</h3>
            <button className="btn btn-primary" onClick={() => setEditing({ status: 'draft' })}>
              Create first record
            </button>
          </div>
        )}
      </section>
      {editing && (
        <div className="admin-modal" role="dialog" aria-modal="true" aria-label={`Edit ${entity}`}>
          <form onSubmit={save}>
            <div className="modal-head">
              <h2>
                {editing.id ? 'Edit' : 'Create'} {entity.slice(0, -1)}
              </h2>
              <button
                type="button"
                className="icon-button"
                onClick={() => setEditing(null)}
                aria-label="Close"
              >
                <X />
              </button>
            </div>
            <div className="field">
              <label>
                {nameField === 'question' ? 'Question' : nameField === 'title' ? 'Title' : 'Name'}
              </label>
              <input
                aria-label={
                  nameField === 'question' ? 'Question' : nameField === 'title' ? 'Title' : 'Name'
                }
                value={String(editing[nameField as keyof RecordRow] || '')}
                onChange={(e) => setEditing({ ...editing, [nameField]: e.target.value })}
                required
              />
            </div>
            {entity !== 'faqs' && (
              <div className="field">
                <label>Slug</label>
                <input
                  aria-label="Slug"
                  value={editing.slug || ''}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      slug: e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '-')
                        .replace(/(^-|-$)/g, ''),
                    })
                  }
                  required
                />
              </div>
            )}
            {entity === 'doctors' && (
              <div className="field">
                <label>Designation</label>
                <input
                  aria-label="Designation"
                  value={editing.designation || ''}
                  onChange={(e) => setEditing({ ...editing, designation: e.target.value })}
                />
              </div>
            )}
            {entity === 'hospitals' && (
              <div className="field">
                <label>City</label>
                <input
                  aria-label="City"
                  value={editing.city || ''}
                  onChange={(e) => setEditing({ ...editing, city: e.target.value })}
                  required
                />
              </div>
            )}
            {['videos', 'faqs'].includes(entity) && (
              <div className="field">
                <label>Category</label>
                <input
                  aria-label="Category"
                  value={editing.category || ''}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                />
              </div>
            )}
            {entity === 'jobs' && (
              <div className="field">
                <label>Department</label>
                <input
                  aria-label="Department"
                  value={editing.department || ''}
                  onChange={(e) => setEditing({ ...editing, department: e.target.value })}
                />
              </div>
            )}
            {entity === 'articles' && (
              <div className="field">
                <label>Author</label>
                <input
                  aria-label="Author"
                  value={editing.author || ''}
                  onChange={(e) => setEditing({ ...editing, author: e.target.value })}
                />
              </div>
            )}
            <div className="field">
              <label>Status</label>
              <select
                aria-label="Publication status"
                value={editing.status || 'draft'}
                onChange={(e) => setEditing({ ...editing, status: e.target.value })}
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button className="btn btn-primary">
                <Save /> Save record
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
