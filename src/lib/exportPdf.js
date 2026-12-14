import { formatDateFr, dateLocale } from './dates'
import { sommeMontants } from './montants'

// toLocaleString('fr-FR') insère des espaces fines insécables que les polices
// standard de jsPDF ne savent pas afficher : on formate avec un espace simple.
const formatMontant = (n) => {
  const [ent, dec] = Number(n).toFixed(2).split('.')
  const entier = ent.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return dec === '00' ? entier : `${entier},${dec}`
}

const libellePeriode = (dateDebut, dateFin) => {
  if (dateDebut && dateFin) return `Du ${formatDateFr(dateDebut)} au ${formatDateFr(dateFin)}`
  if (dateDebut)            return `Depuis le ${formatDateFr(dateDebut)}`
  if (dateFin)              return `Jusqu'au ${formatDateFr(dateFin)}`
  return 'Toutes les dépenses'
}

export async function exporterDepensesPdf({ depenses, dateDebut, dateFin, categorie, symboleDevise }) {
  // Chargé à la demande pour ne pas alourdir l'application
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ])

  const doc   = new jsPDF()
  const marge = 14
  const total = sommeMontants(depenses)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.text('Wari — Dépenses', marge, 20)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(11)
  doc.text(libellePeriode(dateDebut, dateFin), marge, 28)
  if (categorie) doc.text(`Catégorie : ${categorie}`, marge, 34)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  const yTotal = categorie ? 44 : 38
  doc.text(
    `Total : ${formatMontant(total)} ${symboleDevise}  ·  ${depenses.length} dépense${depenses.length !== 1 ? 's' : ''}`,
    marge, yTotal,
  )

  const parCategorie = Object.entries(
    depenses.reduce((acc, d) => {
      (acc[d.categorie] ??= []).push(d)
      return acc
    }, {}),
  )
    .map(([cat, lignes]) => [cat, sommeMontants(lignes)])
    .sort((a, b) => b[1] - a[1])

  const styles   = { font: 'helvetica', fontSize: 9 }
  const enTete   = { fillColor: [20, 17, 15], textColor: [242, 235, 221] }
  const montants = { halign: 'right' }
  const aDroite  = (content) => ({ content, styles: montants })

  if (!categorie && parCategorie.length > 0) {
    autoTable(doc, {
      startY: yTotal + 6,
      head: [['Catégorie', aDroite(`Montant (${symboleDevise})`), aDroite('%')]],
      body: parCategorie.map(([cat, m]) => [
        cat,
        formatMontant(m),
        total > 0 ? `${Math.round((m / total) * 100)} %` : '—',
      ]),
      styles,
      headStyles: enTete,
      columnStyles: { 1: montants, 2: montants },
      margin: { left: marge, right: marge },
    })
  }

  autoTable(doc, {
    startY: (doc.lastAutoTable?.finalY ?? yTotal) + 8,
    head: [['Date', 'Heure', 'Catégorie', 'Description', aDroite(`Montant (${symboleDevise})`)]],
    body: depenses.map(d => [
      formatDateFr(d.date),
      d.heure?.slice(0, 5) ?? '',
      d.categorie,
      d.description ?? '',
      formatMontant(d.montant),
    ]),
    foot: [['', '', '', 'Total', aDroite(formatMontant(total))]],
    showFoot: 'lastPage',
    styles,
    headStyles: enTete,
    footStyles: { ...enTete, fontStyle: 'bold' },
    columnStyles: { 4: montants },
    margin: { left: marge, right: marge },
  })

  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.text(
      `Généré le ${formatDateFr(dateLocale())} · page ${i}/${pages}`,
      marge, doc.internal.pageSize.getHeight() - 8,
    )
  }

  const suffixe = [dateDebut, dateFin].filter(Boolean).join('_au_') || 'tout'
  doc.save(`wari-depenses-${suffixe}.pdf`)
}
