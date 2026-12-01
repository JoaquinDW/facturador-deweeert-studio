import { Document, Font, Link, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer'
import roboto400 from '@fontsource/roboto/files/roboto-latin-400-normal.woff?url'
import roboto500 from '@fontsource/roboto/files/roboto-latin-500-normal.woff?url'
import roboto700 from '@fontsource/roboto/files/roboto-latin-700-normal.woff?url'
import type { Invoice, Settings } from '../types'
import { fmtDate, invoiceFileName, lineTotal, money, periodLabel, subtotal } from '../utils'
import { billingUnits, isBillingUnit, quantityWithUnit } from '../billingUnits'

Font.register({
  family: 'Roboto',
  fonts: [
    { src: roboto400, fontWeight: 400 },
    { src: roboto500, fontWeight: 500 },
    { src: roboto700, fontWeight: 700 },
  ],
})
Font.registerHyphenationCallback((w) => [w])

const NAVY = '#25318f'
const MAGENTA = '#e5157a'
const GRAY = '#6b6b6b'
const LIGHT = '#f3f3f3'
const LINK = '#1155cc'

const s = StyleSheet.create({
  page: { fontFamily: 'Roboto', fontSize: 10, color: '#263044', paddingTop: 52, paddingBottom: 62, paddingHorizontal: 44 },
  bar: { position: 'absolute', top: 31, left: 44, right: 44, height: 4, backgroundColor: NAVY },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28 },
  studio: { fontSize: 18, fontWeight: 500, color: NAVY },
  location: { marginTop: 5, fontSize: 9, color: GRAY },
  invoiceHeading: { textAlign: 'right' },
  title: { fontSize: 27, lineHeight: 1.2, fontWeight: 700, color: NAVY },
  number: { marginTop: 5, fontSize: 11, color: GRAY },
  metaRow: { flexDirection: 'row', marginBottom: 24 },
  metaCol: { width: '50%', paddingRight: 16 },
  metaLabel: { fontSize: 9, color: GRAY, marginBottom: 4 },
  client: { fontSize: 14, fontWeight: 500, color: NAVY, marginBottom: 3 },
  metaValue: { fontSize: 10, color: '#263044', marginBottom: 6 },
  date: { fontSize: 10, color: '#263044' },
  sectionTitle: { fontSize: 12, fontWeight: 700, color: NAVY, marginBottom: 10 },
  thead: { flexDirection: 'row', backgroundColor: NAVY, paddingVertical: 9, paddingHorizontal: 10 },
  th: { fontSize: 9, fontWeight: 500, color: '#ffffff' },
  row: { flexDirection: 'row', alignItems: 'flex-start', fontSize: 10, paddingVertical: 11, paddingHorizontal: 10, borderBottomWidth: 0.5, borderBottomColor: '#dfe3ed' },
  cDesc: { flex: 1, paddingRight: 14 },
  cBilling: { width: 140, paddingRight: 10 },
  cTotal: { width: 98, textAlign: 'right' },
  rate: { marginTop: 3, fontSize: 8.5, color: GRAY },
  amount: { fontWeight: 500, color: '#263044' },
  currency: { marginTop: 9, fontSize: 8.5, color: GRAY },
  totals: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 16 },
  sumBox: { width: 230 },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  sumLabel: { color: GRAY },
  sumValue: { textAlign: 'right', fontWeight: 500 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: NAVY, paddingTop: 11, marginTop: 3 },
  totalLabel: { fontSize: 11, fontWeight: 700, color: NAVY },
  total: { fontSize: 19, fontWeight: 700, color: MAGENTA },
  noteSection: { marginTop: 25, paddingTop: 12, borderTopWidth: 0.5, borderTopColor: '#dfe3ed' },
  notesLabel: { fontSize: 10, fontWeight: 500, color: NAVY, marginBottom: 5 },
  notes: { fontSize: 9, color: GRAY },
})

function Description({ text, link }: { text: string; link?: string }) {
  if (!link || !text.includes(link)) return <Text>{text}</Text>
  const i = text.indexOf(link)
  const href = /^https?:\/\//.test(link) ? link : `https://${link}`
  return (
    <Text>
      {text.slice(0, i)}
      <Link src={href} style={{ color: LINK, textDecoration: 'underline' }}>{link}</Link>
      {text.slice(i + link.length)}
    </Text>
  )
}

export function InvoiceDocument({ invoice, settings }: { invoice: Invoice; settings: Settings }) {
  const sub = subtotal(invoice.items)
  const total = sub + (invoice.adjustments || 0)
  return (
    <Document title={invoiceFileName(invoice).replace(/\.pdf$/, '')} author={settings.payTo} creator={settings.studioName}>
      <Page size="A4" style={s.page}>
        <View style={s.bar} fixed />
        <View style={s.header} wrap={false}>
          <View>
            <Text style={s.studio}>{settings.studioName}</Text>
            <Text style={s.location}>{settings.studioLocation}</Text>
          </View>
          <View style={s.invoiceHeading}>
            <Text style={s.title}>Factura</Text>
            <Text style={s.number}>N.º {invoice.number}</Text>
          </View>
        </View>
        <View style={s.metaRow} wrap={false}>
          <View style={s.metaCol}>
            <Text style={s.metaLabel}>Cliente / proyecto</Text>
            <Text style={s.client}>{invoice.client.name}</Text>
            {invoice.client.contactName ? <Text style={s.metaValue}>A la atención de {invoice.client.contactName}</Text> : null}
            <Text style={[s.metaLabel, { marginTop: 8 }]}>Prestador / pagar a</Text>
            <Text style={s.metaValue}>{settings.payTo}</Text>
          </View>
          <View style={s.metaCol}>
            <Text style={s.metaLabel}>Fecha de emisión</Text>
            <Text style={s.metaValue}>{fmtDate(invoice.date)}</Text>
            <Text style={[s.metaLabel, { marginTop: 8 }]}>Período facturado</Text>
            <Text style={s.metaValue}>{periodLabel(invoice.period)}</Text>
          </View>
        </View>
        <Text style={s.sectionTitle} minPresenceAhead={65}>Detalle de los servicios</Text>
        <View style={s.thead} minPresenceAhead={35} wrap={false}>
          <Text style={[s.th, s.cDesc]}>Concepto</Text>
          <Text style={[s.th, s.cBilling]}>Detalle de cobro</Text>
          <Text style={[s.th, s.cTotal]}>Importe</Text>
        </View>

        {invoice.items.map((it, i) => (
          <View key={i} style={[s.row, { backgroundColor: i % 2 === 0 ? LIGHT : '#ffffff' }]} wrap={false}>
            <View style={s.cDesc}><Description text={it.description} link={it.link} /></View>
            <View style={s.cBilling}>
              <Text>{quantityWithUnit(it.quantity, it.unit)}</Text>
              <Text style={s.rate}>{money(it.unitPrice)} / {isBillingUnit(it.unit) ? billingUnits[it.unit].singular : 'unidad sin definir'}</Text>
            </View>
            <Text style={[s.cTotal, s.amount]}>{money(lineTotal(it))}</Text>
          </View>
        ))}

        <Text style={s.currency}>Importes expresados en pesos argentinos (ARS).</Text>
        <View style={s.totals} wrap={false}>
          <View style={s.sumBox}>
            <View style={s.sumRow}>
              <Text style={s.sumLabel}>Subtotal</Text>
              <Text style={s.sumValue}>{money(sub)}</Text>
            </View>
            {invoice.adjustments ? <View style={s.sumRow}>
              <Text style={s.sumLabel}>{invoice.adjustments < 0 ? 'Descuento / ajuste' : 'Ajustes'}</Text>
              <Text style={s.sumValue}>{money(invoice.adjustments)}</Text>
            </View> : null}
            <View style={s.totalRow}>
              <Text style={s.totalLabel}>Total</Text>
              <Text style={s.total}>{money(total)}</Text>
            </View>
          </View>
        </View>
        {invoice.notes ? <View style={s.noteSection} wrap={false}>
          <Text style={s.notesLabel}>Notas</Text>
          <Text style={s.notes}>{invoice.notes}</Text>
        </View> : null}
        {settings.paymentInfo ? <View style={s.noteSection} wrap={false}>
          <Text style={s.notesLabel}>Datos para el pago</Text>
          <Text style={s.notes}>{settings.paymentInfo}</Text>
        </View> : null}
      </Page>
    </Document>
  )
}

export async function downloadInvoicePdf(invoice: Invoice, settings: Settings) {
  const blob = await pdf(<InvoiceDocument invoice={invoice} settings={settings} />).toBlob()
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = invoiceFileName(invoice)
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
