import { useEffect, useMemo, useState } from 'react';
import { foodImg } from '../assets';
import Card from '../components/Card';
import Field, { Row2 } from '../components/Field';
import { Kpi, KpiGrid } from '../components/Kpi';
import KotSummary from '../components/KotSummary';
import ListRow from '../components/ListRow';
import Pill from '../components/Pill';
import Stepper from '../components/Stepper';
import { fmtClock, money, now } from '../lib/format';
import { kotStream, kotWho } from '../lib/kot';
import { printKot } from '../lib/print';
import { useHotel } from '../store/HotelContext';

export default function FoodScreen() {
  const { db, openSheet, actions, setTab } = useHotel();

  const [cart, setCart] = useState([]);
  const [menuCat, setMenuCat] = useState('All');
  const [table, setTable] = useState('');
  const [mode, setMode] = useState('Cash');

  const MENU = db.menu;
  const cats = useMemo(() => ['All', ...new Set(MENU.map((m) => m.c))], [MENU]);
  // If the last item of the picked category was edited or deleted, show everything again.
  const shownCat = cats.includes(menuCat) ? menuCat : 'All';
  const list = MENU.filter((m) => shownCat === 'All' || m.c === shownCat);

  const sub = cart.reduce((s, c) => s + c.p * c.q, 0);

  const addToCart = (item) =>
    setCart((prev) => {
      const found = prev.find((c) => c.n === item.n);
      return found
        ? prev.map((c) => (c.n === item.n ? { ...c, q: c.q + 1 } : c))
        : [...prev, { id: item.id, n: item.n, p: item.p, q: 1 }];
    });

  const changeQty = (index, delta) =>
    setCart((prev) =>
      prev
        .map((c, i) => (i === index ? { ...c, q: c.q + delta } : c))
        .filter((c) => c.q > 0)
    );

  // The open bill follows menu edits: new name and price, and deleted items drop out.
  useEffect(() => {
    setCart((prev) => prev.flatMap((c) => {
      const m = MENU.find((x) => x.id === c.id);
      return m ? [{ ...c, n: m.n, p: m.p }] : [];
    }));
  }, [MENU]);

  /** Prints only. Nothing is sent to the server. */
  const printOnly = () => {
    if (!cart.length) return;
    printKot({ stream: 'Restaurant (dine-in / counter)', who: table || 'Walk-in', items: cart, menu: MENU, mode, time: now() });
  };

  /** Saves and settles only. Nothing is printed. */
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (!cart.length || saving) return;
    setSaving(true);
    const ok = await actions.settleBill(cart, table || 'Walk-in', mode);
    setSaving(false);
    if (ok === false) return;
    setCart([]);
    setTable('');
  };

  const removeItem = (m) => {
    if (window.confirm(`Delete "${m.n}" from the menu? Past orders keep it.`)) actions.deleteMenuItem(m.id);
  };

  const live = db.online.filter((o) => o.status !== 'Cancelled');
  const onlineSale = live.reduce((s, o) => s + o.amount, 0);
  const running = live.filter((o) => o.status !== 'Delivered').length;
  const tone = { Delivered: 'g', Preparing: 'o', Cancelled: 'r' };

  const changeKotStatus = (k, status) => {
    if (status === k.status) return;
    if (status === 'Cancelled' && !window.confirm('Cancel this kitchen order?')) return;
    actions.updateKotStatus(k.id, status);
  };

  const changeStatus = (o, status) => {
    if (status === o.status) return;
    if (status === 'Cancelled' && !window.confirm(`Cancel ${o.plat} order ${o.oid}? It will no longer count as sales.`)) return;
    actions.updateOnlineStatus(o.id, status);
  };

  return (
    <>
      <button type="button" className="btn p" style={{ width: '100%', marginBottom: 12 }} onClick={() => setTab('kotorders')}>
        Order details &amp; past orders →
      </button>
      <KpiGrid>
        <Kpi value={money(onlineSale)} label="Online food sale" />
        <Kpi value={running} label="Orders running" />
      </KpiGrid>

      {/* Two independent columns on desktop; on a phone the blocks stack in the order set in index.css. */}
      <div className="food-col food-main">
      <Card title="Online orders">
        {db.online.map((o) => {
          const closed = o.status === 'Delivered' || o.status === 'Cancelled';
          const cancelled = o.status === 'Cancelled';
          return (
            <ListRow key={o.id} title={`${o.plat} · ${o.oid}`}
              sub={o.items}
              right={
                <div style={{ textAlign: 'right' }}>
                  <div className="num" style={{ color: cancelled ? 'var(--muted)' : 'var(--ink)', textDecoration: cancelled ? 'line-through' : 'none' }}>{money(o.amount)}</div>
                  {closed ? (
                    <Pill tone={tone[o.status] || 'b'}>{o.status}</Pill>
                  ) : (
                    <select className="stsel" aria-label={`Status of order ${o.oid}`} value={o.status}
                      onChange={(e) => changeStatus(o, e.target.value)}>
                      {['Preparing', 'Picked up', 'Delivered', 'Cancelled'].map((x) => <option key={x}>{x}</option>)}
                    </select>
                  )}
                  {!cancelled && (
                    <div style={{ marginTop: 6, display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                      <button className="btn sm" onClick={() => openSheet('editOnlineOrder', { id: o.id })}>Edit</button>
                      <button className="btn sm" onClick={() => openSheet('bill', { kind: 'online', id: o.id })}>Print slip</button>
                    </div>
                  )}
                </div>
              }
            />
          );
        })}
        <ListRow>
          <button className="btn sm" onClick={() => openSheet('onlineOrder')}>Add online order</button>
        </ListRow>
      </Card>

      <div className="food-bill">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '4px 0 10px' }}>
        <h3 style={{ margin: 0 }}>Restaurant billing</h3>
        <button className="btn sm" onClick={() => openSheet('addMenuItem')}>+ Add food item</button>
      </div>

      <div className="chips">
        {cats.map((c) => (
          <button key={c} className={shownCat === c ? 'on' : ''} onClick={() => setMenuCat(c)}>{c}</button>
        ))}
      </div>

      <div className="menu">
        {list.map((m) => (
          <div key={m.id ?? m.n} className="mwrap">
            <button className="mcard" onClick={() => addToCart(m)}>
              <img src={m.img || foodImg(m.n)} alt={m.n} />
              <div className="mb">
                <div className="mn">{m.n}</div>
                <div className="mp">{money(m.p)}</div>
              </div>
            </button>
            <div className="mactions">
              <button type="button" className="btn sm" aria-label={`Edit ${m.n}`} onClick={() => openSheet('editMenuItem', { id: m.id })}>Edit</button>
              <button type="button" className="btn sm dg" aria-label={`Delete ${m.n}`} onClick={() => removeItem(m)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
      </div>
      </div>

      <div className="food-col food-side">
      <Card title="Kitchen orders (KOT)">
        {db.kots.length ? db.kots.map((k) => {
          const done = k.status === 'Served' || k.status === 'Cancelled';
          return (
            <ListRow
              key={k.id}
              title={`${kotWho(k)}${k.no ? ` · KOT ${k.no}` : ''}`}
              sub={
                <>
                  <span style={{ display: 'block' }}>{[kotStream(k), k.time && fmtClock(k.time), k.waiter].filter(Boolean).join(' · ')}</span>
                  {k.items.map((i, n) => (
                    <span key={n} style={{ display: 'block' }}>{i.q} × {i.n} @ {money(i.p)} = {money(i.q * i.p)}</span>
                  ))}
                </>
              }
              right={
                <div style={{ textAlign: 'right' }}>
                  <div className="num" style={{ color: k.status === 'Cancelled' ? 'var(--muted)' : 'var(--ink)', textDecoration: k.status === 'Cancelled' ? 'line-through' : 'none' }}>{money(k.amount)}</div>
                  {done ? (
                    <Pill tone={k.status === 'Served' ? 'g' : 'r'}>{k.status}</Pill>
                  ) : (
                    <select className="stsel" aria-label={`Status of KOT ${k.no || k.id}`} value={k.status}
                      onChange={(e) => changeKotStatus(k, e.target.value)}>
                      {['Preparing', 'Ready', 'Served', 'Cancelled'].map((x) => <option key={x}>{x}</option>)}
                    </select>
                  )}
                  {k.status !== 'Cancelled' && (
                    <div style={{ marginTop: 6 }}>
                      <button className="btn sm" onClick={() => openSheet('bill', { kind: 'kot', id: k.id })}>Print KOT</button>
                    </div>
                  )}
                </div>
              }
            />
          );
        }) : (
          <ListRow><span style={{ color: 'var(--muted)' }}>No kitchen orders yet.</span></ListRow>
        )}
      </Card>

      {cart.length > 0 && (
        <div className="food-cart">
        <Card
          title="Current bill"
          action={<button className="btn sm" onClick={() => setCart([])}>Clear</button>}
          body
        >
          {cart.map((c, i) => (
            <div key={c.n} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <div style={{ flex: 1 }}>
                <b style={{ color: 'var(--ink)', fontSize: 13.5 }}>{c.n}</b>
                <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{money(c.p)} each</div>
              </div>
              <Stepper
                value={c.q}
                onDecrease={() => changeQty(i, -1)}
                onIncrease={() => changeQty(i, 1)}
              />
              <span className="num" style={{ width: 62, textAlign: 'right', color: 'var(--ink)' }}>
                {money(c.p * c.q)}
              </span>
            </div>
          ))}

          <table>
            <tbody>
              <tr>
                <td><b>Total</b></td>
                <td className="rt num" style={{ fontSize: 16, color: 'var(--ink)' }}>{money(sub)}</td>
              </tr>
            </tbody>
          </table>

          <div style={{ marginTop: 12 }}>
            <Row2>
              <Field
                label="Table / room" placeholder="Table 4"
                value={table} onChange={(e) => setTable(e.target.value)}
              />
              <Field as="select" label="Mode" value={mode} onChange={(e) => setMode(e.target.value)}>
                {['Cash', 'UPI', 'Card', 'Room charge'].map((m) => <option key={m}>{m}</option>)}
              </Field>
            </Row2>
          </div>

          <Row2>
            <button type="button" className="btn" onClick={printOnly}>Print KOT</button>
            <button type="button" className="btn p" disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save & settle bill'}</button>
          </Row2>
          <p style={{ fontSize: 11.5, color: 'var(--muted)', margin: '8px 0 0' }}>
            Print KOT does not save. Save &amp; settle bill records the order and payment without printing.
          </p>
        </Card>
        </div>
      )}
      </div>

      <div className="food-sum">
        <KotSummary kots={db.kots} date={db.date} menu={MENU} />
      </div>
    </>
  );
}
