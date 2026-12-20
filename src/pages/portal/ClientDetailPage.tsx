import { Fragment, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Pencil, Phone, MessageCircle, CalendarPlus, BookPlus, CreditCard, Mail, UserX, ArrowLeft } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import type { Client, Enquiry, Payment, Reservation, Viewing } from '../../lib/types';
import { useAuth } from '../../contexts/AuthContext';
import { can } from '../../lib/permissions';
import { fmtKES, fmtDate, initials } from '../../lib/format';
import { waLink } from '../../lib/links';
import { Button, Card, ErrorState, PageHeader, Spinner, StatusPill, Th, Td } from '../../components/ui';
import { ClientForm, DataTable, InstalmentSchedule, InstalmentStatusLine, PaymentForm, ReservationForm, ViewingForm } from '../../components/portal/shared';

export default function ClientDetailPage() {
  const { id } = useParams();
  const { role } = useAuth();
  const navigate = useNavigate();
  const { data: clients, loading, error, reload: reloadClients } = useFetch<Client[]>('/clients');
  const { data: viewings, reload: reloadViewings } = useFetch<Viewing[]>(can(role, 'viewViewings') ? '/viewings' : null);
  const { data: reservations, reload: reloadReservations } = useFetch<Reservation[]>('/reservations');
  const { data: payments, reload: reloadPayments } = useFetch<Payment[]>('/payments');
  const { data: enquiries } = useFetch<Enquiry[]>(can(role, 'viewEnquiries') ? '/enquiries' : null);

  const [editOpen, setEditOpen] = useState(false);
  const [viewingOpen, setViewingOpen] = useState(false);
  const [reservationOpen, setReservationOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [selectedReservationId, setSelectedReservationId] = useState<number | undefined>(undefined);
  const [scheduleFor, setScheduleFor] = useState<number | null>(null);

  if (loading) return <Spinner label="Loading client…" />;
  if (error) return <ErrorState message={error} />;
  const client = (clients || []).find((c) => c.id === Number(id));
  if (!client) return <ErrorState message="That client does not exist, or belongs to another agent." onRetry={() => navigate('/portal/clients')} />;

  const myViewings = (viewings || []).filter((v) => v.client_id === client.id);
  const myReservations = (reservations || []).filter((r) => r.client_id === client.id);
  const myPayments = (payments || []).filter((p) => myReservations.some((r) => r.id === p.reservation_id));
  const myEnquiries = (enquiries || []).filter((e) => e.converted_client_id === client.id);
  const activeRes = myReservations.filter((r) => r.status !== 'cancelled');
  const total = activeRes.reduce((s, r) => s + Number(r.total || 0), 0);
  const paid = activeRes.reduce((s, r) => s + Number(r.paid || 0), 0);
  const balance = Math.max(0, total - paid);
  const arrears = activeRes.reduce((s, r) => s + Number(r.arrears || 0), 0);
  const pendingTotal = activeRes.reduce((s, r) => s + Number(r.pending_paid || 0), 0);
  const collectionPct = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;

  return (
    <>
      <Button variant="ghost" size="sm" to="/portal/clients" icon={<ArrowLeft className="h-4 w-4" />} className="mb-2">All clients</Button>
      <PageHeader
        title={client.name}
        description={`${client.source ? `Source: ${client.source}` : 'Client record'} · Added ${fmtDate(client.created_at?.slice(0, 10))}${client.agent_name ? ` · Agent: ${client.agent_name}` : ''}`}
        actions={
          <>
            {can(role, 'write') && <Button variant="secondary" icon={<Pencil className="h-4 w-4" />} onClick={() => setEditOpen(true)}>Edit</Button>}
            {can(role, 'write') && <Button variant="secondary" icon={<CalendarPlus className="h-4 w-4" />} onClick={() => setViewingOpen(true)}>Viewing</Button>}
            {can(role, 'write') && <Button icon={<BookPlus className="h-4 w-4" />} onClick={() => setReservationOpen(true)}>Reservation</Button>}
            {can(role, 'recordPayments') && <Button variant="whatsapp" icon={<CreditCard className="h-4 w-4" />} onClick={() => { setSelectedReservationId(myReservations.find((r) => r.status !== 'cancelled' && Number(r.balance || 0) > 0)?.id); setPaymentOpen(true); }}>Payment</Button>}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-navy/10 font-display text-xl font-bold text-navy">{initials(client.name)}</span>
            <div>
              <p className="text-lg font-bold text-ink">{client.name}</p>
              {client.id_number && <p className="text-xs text-ink-muted">ID: {client.id_number}</p>}
            </div>
          </div>
          <dl className="mt-5 space-y-2 text-sm">
            <div className="flex items-center justify-between gap-2"><dt className="text-ink-muted">Phone</dt><dd className="tabular font-semibold text-ink">{client.phone ?? '—'}</dd></div>
            <div className="flex items-start justify-between gap-2"><dt className="text-ink-muted">Email</dt><dd className="break-all text-right font-semibold text-ink">{client.email ?? '—'}</dd></div>
            <div className="flex items-center justify-between gap-2"><dt className="text-ink-muted">Agent</dt><dd className="font-semibold text-ink">{client.agent_name ?? '—'}</dd></div>
            <div className="flex items-center justify-between gap-2"><dt className="text-ink-muted">Total agreed</dt><dd className="tabular font-semibold text-ink">{fmtKES(total)}</dd></div>
            <div className="flex items-center justify-between gap-2"><dt className="text-ink-muted">Paid ({collectionPct}%)</dt><dd className="tabular font-semibold text-brand-green">{fmtKES(paid)}</dd></div>
            <div className="flex items-center justify-between gap-2"><dt className="text-ink-muted">Balance</dt><dd className="tabular font-semibold text-navy">{fmtKES(balance)}</dd></div>
            {pendingTotal > 0 && <div className="flex items-center justify-between gap-2"><dt className="text-ink-muted">Pending confirmation</dt><dd className="tabular font-semibold text-amber-700">{fmtKES(pendingTotal)}</dd></div>}
            {arrears > 0 && <div className="flex items-center justify-between gap-2"><dt className="text-ink-muted">Instalment arrears</dt><dd className="tabular font-semibold text-rose-700">{fmtKES(arrears)}</dd></div>}
          </dl>
          {total > 0 && (
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-mist">
              <div className="h-2 rounded-full bg-brand-green transition-all" style={{ width: `${collectionPct}%` }} />
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {client.phone && <Button size="sm" variant="secondary" href={`tel:${client.phone.replace(/\D/g, '')}`} icon={<Phone className="h-3.5 w-3.5" />}>Call</Button>}
            <Button size="sm" variant="whatsapp" href={waLink(client.phone, `Hello ${client.name.split(' ')[0]}, this is Rence Homes following up on your interest.`)} icon={<MessageCircle className="h-3.5 w-3.5" />}>WhatsApp</Button>
            {client.email && <Button size="sm" variant="ghost" href={`mailto:${client.email}`} icon={<Mail className="h-3.5 w-3.5" />}>Email</Button>}
          </div>
          {client.notes && <p className="mt-4 rounded-lg bg-mist p-3 text-sm text-ink-muted">{client.notes}</p>}
        </Card>

        <div className="space-y-6 lg:col-span-2">
          <Card padded={false}>
            <div className="flex items-center justify-between px-5 py-4">
              <h2 className="text-base font-bold text-ink">Reservations & payments</h2>
              {can(role, 'write') && <Button size="sm" variant="secondary" onClick={() => setReservationOpen(true)} icon={<BookPlus className="h-3.5 w-3.5" />}>Add</Button>}
            </div>
            {myReservations.length === 0 ? (
              <p className="px-5 pb-5 text-sm text-ink-muted">No reservations yet. Create one to track the agreed total, payment plan and deposits.</p>
            ) : (
              <div className="table-scroll border-t border-line">
                <table className="w-full">
                  <thead><tr><Th>Ref</Th><Th>Listing</Th><Th>Dates</Th><Th>Total</Th><Th>Paid</Th><Th>Balance</Th><Th>Status</Th><Th></Th></tr></thead>
                  <tbody>
                    {myReservations.map((r) => (
                      <Fragment key={r.id}>
                      <tr className="border-t border-line">
                        <Td className="tabular font-semibold text-ink">{r.ref}</Td>
                        <Td className="max-w-[200px] truncate">{r.listing_title}</Td>
                        <Td className="text-xs text-ink-muted">
                          {r.end_date ? `${fmtDate(r.start_date)} → ${fmtDate(r.end_date)}` : r.instalment_months ? `${r.instalment_months}-month plan` : 'One-off sale'}
                          <InstalmentStatusLine reservation={r} />
                          {(r.instalment_schedule?.length ?? 0) > 0 && (
                            <button type="button" className="mt-0.5 text-[11px] font-semibold text-navy hover:underline" onClick={() => setScheduleFor(scheduleFor === r.id ? null : r.id)}>
                              {scheduleFor === r.id ? 'Hide schedule' : 'View schedule'}
                            </button>
                          )}
                        </Td>
                        <Td className="tabular">{fmtKES(r.total)}</Td>
                        <Td className="tabular text-brand-green">{fmtKES(r.paid)} <span className="text-[11px] text-ink-muted">({r.collection_pct ?? 0}%)</span></Td>
                        <Td className="tabular font-semibold">{fmtKES(r.balance)}</Td>
                        <Td><StatusPill status={r.status} /></Td>
                        <Td>{can(role, 'recordPayments') && r.status !== 'cancelled' && Number(r.balance || 0) > 0 && <Button size="sm" variant="ghost" onClick={() => { setSelectedReservationId(r.id); setPaymentOpen(true); }} icon={<CreditCard className="h-3.5 w-3.5" />} aria-label="Record payment">Pay</Button>}</Td>
                      </tr>
                      {scheduleFor === r.id && (
                        <tr className="border-t border-line bg-mist/30">
                          <td colSpan={8} className="px-4 py-3"><InstalmentSchedule reservation={r} /></td>
                        </tr>
                      )}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card padded={false}>
            <div className="flex items-center justify-between px-5 py-4">
              <h2 className="text-base font-bold text-ink">Payments</h2>
            </div>
            {myPayments.length === 0 ? <p className="px-5 pb-5 text-sm text-ink-muted">No payments recorded.</p> : (
              <DataTable className="rounded-none shadow-none ring-0">
                <thead><tr><Th>Date</Th><Th>Amount</Th><Th>Status</Th><Th>Method</Th><Th>Reference</Th><Th>Reservation</Th></tr></thead>
                <tbody>{myPayments.map((p) => <tr key={p.id} className={`border-t border-line ${p.status === 'voided' ? 'opacity-60' : ''}`}><Td className="text-xs">{fmtDate(p.paid_date)}</Td><Td className={`tabular font-semibold ${p.status === 'received' ? 'text-brand-green' : p.status === 'voided' ? 'line-through text-ink-muted' : 'text-amber-700'}`}>{fmtKES(p.amount)}</Td><Td><StatusPill status={p.status} /></Td><Td>{p.method}</Td><Td className="text-xs">{p.reference ?? '—'}</Td><Td className="tabular text-xs">{p.reservation_ref ?? myReservations.find((r) => r.id === p.reservation_id)?.ref}</Td></tr>)}</tbody>
              </DataTable>
            )}
          </Card>

          {can(role, 'viewViewings') && (
            <Card padded={false}>
              <div className="flex items-center justify-between px-5 py-4">
                <h2 className="text-base font-bold text-ink">Viewings</h2>
                {can(role, 'write') && <Button size="sm" variant="secondary" onClick={() => setViewingOpen(true)} icon={<CalendarPlus className="h-3.5 w-3.5" />}>Schedule</Button>}
              </div>
              {myViewings.length === 0 ? <p className="px-5 pb-5 text-sm text-ink-muted">No viewings scheduled.</p> : (
                <ul className="divide-y divide-line border-t border-line">
                  {myViewings.map((v) => (
                    <li key={v.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                      <span><span className="font-semibold text-ink">{fmtDate(v.date)}</span> · {v.time} · {v.listing_title}</span>
                      <StatusPill status={v.status} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          {can(role, 'viewEnquiries') && (
            <Card padded={false}>
              <div className="px-5 py-4"><h2 className="text-base font-bold text-ink">Original enquiry</h2></div>
              {myEnquiries.length === 0 ? <p className="px-5 pb-5 text-sm text-ink-muted">This client was not created from an enquiry.</p> : (
                <ul className="divide-y divide-line border-t border-line">
                  {myEnquiries.map((e) => <li key={e.id} className="px-5 py-3 text-sm"><StatusPill status={e.status} /><p className="mt-1.5 text-ink">“{e.message}”</p><p className="text-xs text-ink-muted">Received {fmtDate(e.created_at?.slice(0, 10))}</p></li>)}
                </ul>
              )}
            </Card>
          )}
        </div>
      </div>

      <ClientForm open={editOpen} onClose={() => setEditOpen(false)} onSaved={() => reloadClients()} initial={client} />
      <ViewingForm open={viewingOpen} onClose={() => setViewingOpen(false)} onSaved={() => reloadViewings()} defaultClientId={client.id} />
      <ReservationForm open={reservationOpen} onClose={() => setReservationOpen(false)} onSaved={() => { reloadReservations(); reloadPayments(); }} defaultClientId={client.id} />
      <PaymentForm open={paymentOpen} onClose={() => setPaymentOpen(false)} onSaved={() => { reloadPayments(); reloadReservations(); }} reservations={myReservations} defaultReservationId={selectedReservationId} />
      <div className="mt-8 text-xs text-ink-muted">
        Need to remove this client? Use the Clients list. Linked viewings, reservations or payments block deletion with a clear reason.{' '}
        <Link to="/portal/clients" className="font-semibold text-navy hover:underline">Back to clients</Link>
      </div>
      <UserX className="hidden" />
    </>
  );
}
