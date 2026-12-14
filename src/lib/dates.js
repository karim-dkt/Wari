// Date du jour dans le fuseau de l'appareil (toISOString renverrait la date UTC)
export const dateLocale = () => {
  const d = new Date()
  const mois = String(d.getMonth() + 1).padStart(2, '0')
  const jour = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mois}-${jour}`
}

// Décale une date AAAA-MM-JJ de n jours (n négatif pour reculer)
export const decalerJours = (dateStr, n) => {
  const [a, m, j] = dateStr.split('-').map(Number)
  const d = new Date(a, m - 1, j + n)
  const mois = String(d.getMonth() + 1).padStart(2, '0')
  const jour = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mois}-${jour}`
}

// Trimestre civil contenant dateStr, décalé de `decalage` trimestres (-1 = précédent)
export const bornesTrimestre = (dateStr, decalage = 0) => {
  const [a, m] = dateStr.split('-').map(Number)
  const index  = a * 4 + Math.floor((m - 1) / 3) + decalage
  const annee  = Math.floor(index / 4)
  const t      = index - annee * 4
  const debut  = new Date(annee, t * 3, 1)
  const fin    = new Date(annee, t * 3 + 3, 0)
  const iso    = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  return { debut: iso(debut), fin: iso(fin), libelle: `T${t + 1} ${annee}` }
}

// AAAA-MM-JJ → JJ/MM/AAAA
export const formatDateFr = (dateStr) => dateStr.split('-').reverse().join('/')
