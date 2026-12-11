import { useTranslation } from 'react-i18next'

// « Fournit : Date, Heure… » : les données qu'une action publie pour les étapes suivantes.
export default function Provides({ label, outputs }: { label: string; outputs: string[] }) {
  const { t } = useTranslation()
  if (outputs.length === 0) return null

  return (
    <p className="provides">
      <span className="provides-label">{label}</span>
      {outputs.map((output) => (
        <span key={output} className="chip">
          {t(`services.output.${output}`, { defaultValue: output })}
        </span>
      ))}
    </p>
  )
}
