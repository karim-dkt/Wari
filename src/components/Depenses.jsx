import { useState } from 'react'
import { useApp } from '../contexts/AppContext'
import { sommeMontants } from '../lib/montants'
import { limiterAuxTrous, repartirGraines } from '../lib/semailles'
import { bornesTrimestre, dateLocale, decalerJours, formatDateFr } from '../lib/dates'
import { exporterDepensesPdf } from '../lib/exportPdf'
import Affiche from './Affiche'
import Plateau from './Plateau'

function DetailDrawer({ depense, onClose, onSupprimer, symboleDevise }) {
  return (
    <div className="drawer-overlay" onClick={onClose}>
      <div className="drawer" onClick={e => e.stopPropagation()}>
        <div className="drawer-handle" />
        <div className="drawer-header">
          <span className="tag">{depense.categorie}</span>
          <button className="btn-icon" onClick={onClose} aria-label="Fermer">✕</button>
        </div>
        <div className="drawer-montant">
          {Number(depense.montant).toLocaleString('fr-FR')} {symboleDevise}
        </div>
        {depense.description && (
          <div className="drawer-detail">
            <span className="drawer-label">Description</span>
            <span className="drawer-value">{depense.description}</span>
          </div>
        )}
        <div className="drawer-detail">
          <span className="drawer-label">Date</span>
          <span className="drawer-value">{depense.date}</span>
        </div>
        <div className="drawer-detail">
          <span className="drawer-label">Heure</span>
          <span className="drawer-value">{depense.heure?.slice(0, 5)}</span>
        </div>
        <button
          className="btn-danger"
          style={{ marginTop: '1rem', width: '100%' }}
          onClick={() => { if (onSupprimer(depense.id)) onClose() }}
        >
          Supprimer cette dépense
        </button>
      </div>
    </div>
  )
}

export default function Depenses() {
  const {
    depenses, supprimerDepense, symboleDevise,
    periodeJours, periodeTrimestre, mettreAJourPeriode,
  } = useApp()
  // Dates choisies à la main : elles priment sur la période enregistrée
  const [datesPerso,      setDatesPerso]      = useState(null)
  // 0 = trimestre en cours, -1 = précédent… (non mémorisé : on revient au trimestre en cours)
  const [decalageTrim,    setDecalageTrim]    = useState(0)
  const [joursSaisis,     setJoursSaisis]     = useState('')
  const [categorieFiltre, setCategorieFiltre] = useState('')
  const [selectee,        setSelectee]        = useState(null)
  const [exportEnCours,   setExportEnCours]   = useState(false)

  const aujourdhui = dateLocale()
  const trimestre  = bornesTrimestre(aujourdhui, decalageTrim)
  const modeTrim   = !datesPerso && periodeTrimestre
  const modeJours  = !datesPerso && !periodeTrimestre && periodeJours
  const dateDebut  = datesPerso ? datesPerso.debut
    : modeTrim  ? trimestre.debut
    : modeJours ? decalerJours(aujourdhui, -(periodeJours - 1)) : ''
  const dateFin    = datesPerso ? datesPerso.fin
    : modeTrim  ? trimestre.fin
    : modeJours ? aujourdhui : ''

  const changerDate = (champ, valeur) =>
    setDatesPerso({ debut: dateDebut, fin: dateFin, [champ]: valeur })

  const choisirPeriode = (jours) => {
    setDatesPerso(null)
    if (periodeTrimestre || jours !== periodeJours) mettreAJourPeriode({ jours })
  }

  const choisirTrimestre = () => {
    setDatesPerso(null)
    setDecalageTrim(0)
    if (!periodeTrimestre) mettreAJourPeriode({ trimestre: true })
  }

  const validerJoursSaisis = (e) => {
    e.preventDefault()
    const n = Math.floor(Number(joursSaisis))
    if (!n || n < 1 || n > 3650) return
    choisirPeriode(n)
    setJoursSaisis('')
  }

  const libellePeriode = datesPerso
    ? 'Période choisie'
    : modeTrim ? `Trimestre ${trimestre.libelle}`
    : periodeJours === 1 ? "Aujourd'hui"
    : periodeJours ? `${periodeJours} derniers jours`
    : 'Cumul'

  const enregistrees = depenses.filter(d => !d.brouillon)

  const filtreesDate = enregistrees.filter(d => {
    if (dateDebut && d.date < dateDebut) return false
    if (dateFin   && d.date > dateFin)   return false
    return true
  })

  const filtrees = categorieFiltre
    ? filtreesDate.filter(d => d.categorie === categorieFiltre)
    : filtreesDate

  const total = sommeMontants(filtrees)

  const totauxParCategorie = filtreesDate.reduce((acc, d) => {
    acc[d.categorie] = (acc[d.categorie] || 0) + Number(d.montant)
    return acc
  }, {})

  const categoriesDispo = Object.keys(totauxParCategorie).sort()

  const trous = limiterAuxTrous(
    Object.entries(totauxParCategorie)
      .sort((a, b) => b[1] - a[1])
      .map(([cat, montant]) => ({ cat, montant }))
  )
  const graines = repartirGraines(trous.map(t => t.montant))

  const choisirTrou = (i) => {
    if (!trous[i].groupe) setCategorieFiltre(trous[i].cat)
  }

  const supprimer = (id) => {
    if (!confirm('Supprimer cette dépense ?')) return false
    supprimerDepense(id)
    return true
  }

  const effacerFiltres = () => { setDatesPerso(null); setCategorieFiltre('') }
  const aFiltres = datesPerso || categorieFiltre

  const telechargerPdf = async () => {
    setExportEnCours(true)
    try {
      await exporterDepensesPdf({
        depenses: [...filtrees].sort((a, b) =>
          a.date.localeCompare(b.date) || (a.heure ?? '').localeCompare(b.heure ?? '')),
        dateDebut, dateFin,
        categorie: categorieFiltre,
        symboleDevise,
      })
    } catch (err) {
      alert(`Export PDF impossible : ${err.message}`)
    } finally {
      setExportEnCours(false)
    }
  }

  const PRESETS = [1, 7, 30, 90]

  return (
    <div className="page">
      <Affiche
        label={`${libellePeriode}${categorieFiltre ? ` · ${categorieFiltre}` : ''}`}
        mention={symboleDevise}
        valeur={total.toLocaleString('fr-FR')}
      >
        {trous.length > 0 && !categorieFiltre && (
          <Plateau trous={graines} onChoisir={choisirTrou} />
        )}
      </Affiche>

      {trous.length > 0 && !categorieFiltre && (
        <section className="section">
          <h2 className="section-title">48 graines réparties par catégorie</h2>
          <ol className="legende">
            {trous.map((t, i) => (
              <li key={t.cat}>
                <button
                  className="legende-item"
                  onClick={() => choisirTrou(i)}
                  disabled={t.groupe}
                >
                  <span className="legende-graines">{graines[i]}</span>
                  <span className="legende-cat">{t.cat}</span>
                  <span className="legende-val">{t.montant.toLocaleString('fr-FR')}</span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="section">
        <div className="section-header">
          <h2 className="section-title">Période</h2>
          {aFiltres && (
            <button className="btn-ghost" onClick={effacerFiltres}>Effacer</button>
          )}
        </div>
        <div className="periode-choix">
          <button
            className={`periode-btn${modeTrim ? ' active' : ''}`}
            onClick={choisirTrimestre}
          >
            Trimestre
          </button>
          {PRESETS.map(n => (
            <button
              key={n}
              className={`periode-btn${modeJours && periodeJours === n ? ' active' : ''}`}
              onClick={() => choisirPeriode(n)}
            >
              {n === 1 ? "Aujourd'hui" : `${n} j`}
            </button>
          ))}
          {modeJours && !PRESETS.includes(periodeJours) && (
            <button className="periode-btn active">{periodeJours} j</button>
          )}
          <button
            className={`periode-btn${!datesPerso && !periodeTrimestre && !periodeJours ? ' active' : ''}`}
            onClick={() => choisirPeriode(null)}
          >
            Tout
          </button>
        </div>
        {modeTrim && (
          <div className="trimestre-nav">
            <button
              className="btn-icon"
              onClick={() => setDecalageTrim(d => d - 1)}
              aria-label="Trimestre précédent"
            >‹</button>
            <span className="trimestre-libelle">{trimestre.libelle}</span>
            <button
              className="btn-icon"
              onClick={() => setDecalageTrim(d => d + 1)}
              disabled={decalageTrim >= 0}
              aria-label="Trimestre suivant"
            >›</button>
          </div>
        )}
        <form onSubmit={validerJoursSaisis} className="form-row">
          <div className="field">
            <label>Nombre de jours</label>
            <input
              type="number"
              inputMode="numeric"
              min="1"
              max="3650"
              step="1"
              value={joursSaisis}
              onChange={e => setJoursSaisis(e.target.value)}
              placeholder="Ex. 14"
            />
          </div>
          <button type="submit" className="btn-ghost" disabled={!joursSaisis}>Appliquer</button>
        </form>
        <div className="form-row">
          <div className="field">
            <label>Du</label>
            <input type="date" value={dateDebut} max={dateFin || undefined}
              onChange={e => changerDate('debut', e.target.value)} />
          </div>
          <div className="field">
            <label>Au</label>
            <input type="date" value={dateFin} min={dateDebut || undefined}
              onChange={e => changerDate('fin', e.target.value)} />
          </div>
        </div>
        {(modeTrim || modeJours) && (
          <p className="note">
            Les dépenses du {formatDateFr(dateDebut)} au {formatDateFr(dateFin)}.
            Cette période est retenue pour vos prochaines visites.
          </p>
        )}
        {categoriesDispo.length > 1 && (
          <div className="field">
            <label>Catégorie</label>
            <select value={categorieFiltre} onChange={e => setCategorieFiltre(e.target.value)}>
              <option value="">Toutes les catégories</option>
              {categoriesDispo.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-header">
          <h2 className="section-title">
            {filtrees.length} dépense{filtrees.length !== 1 ? 's' : ''}
          </h2>
          {filtrees.length > 0 && (
            <button className="btn-ghost" onClick={telechargerPdf} disabled={exportEnCours}>
              {exportEnCours ? 'Export…' : 'Télécharger en PDF'}
            </button>
          )}
        </div>

        {filtrees.length === 0 ? (
          <p className="vide">
            {enregistrees.length === 0
              ? 'Aucune dépense enregistrée.'
              : 'Aucune dépense sur cette période.'}
          </p>
        ) : (
          <ul className="liste-depenses">
            {filtrees.map(d => (
              <li
                key={d.id}
                className="item-depense item-depense-cliquable"
                onClick={() => setSelectee(d)}
              >
                <div className="item-info">
                  <span className="tag">{d.categorie}</span>
                  {d.description && (
                    <span className="item-description">{d.description}</span>
                  )}
                  <span className="item-date">{d.date} · {d.heure?.slice(0, 5)}</span>
                </div>
                <div className="item-right">
                  <span className="item-montant">
                    {Number(d.montant).toLocaleString('fr-FR')} {symboleDevise}
                  </span>
                  <button
                    className="btn-icon"
                    onClick={e => { e.stopPropagation(); supprimer(d.id) }}
                    title="Supprimer"
                  >✕</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {selectee && (
        <DetailDrawer
          depense={selectee}
          onClose={() => setSelectee(null)}
          onSupprimer={supprimer}
          symboleDevise={symboleDevise}
        />
      )}
    </div>
  )
}
